import { type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { AppError, ValidationError } from "@/lib/http/errors";
import { apiError, apiOk } from "@/lib/http/response";
import { validateImageUploadBuffer } from "@/lib/security/file-upload";
import { getSupabaseStorageClient } from "@/lib/supabase/storage";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { recordAuditLog } from "@/modules/admin/infrastructure/audit.repository";

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") ?? "cards");
    const folder = folderRaw === "packs" || folderRaw === "events" ? folderRaw : "cards";

    if (!(file instanceof File)) {
      throw new ValidationError("Debes adjuntar un archivo en el campo 'file'.");
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const validated = validateImageUploadBuffer({
      bytes,
      declaredMime: file.type || null,
      folder,
    });

    const env = getServerEnv();
    const bucket =
      folder === "packs" ? env.SUPABASE_STORAGE_BUCKET_PACKS : env.SUPABASE_STORAGE_BUCKET_CARDS;

    const supabase = getSupabaseStorageClient();
    const uploadRes = await supabase.storage.from(bucket).upload(validated.storagePath, bytes, {
      contentType: validated.detectedMime,
      upsert: false,
      cacheControl: "31536000",
    });

    if (uploadRes.error) {
      throw new AppError(
        `Error al subir imagen a Supabase Storage: ${uploadRes.error.message}`,
        "INTERNAL_ERROR",
        502,
      );
    }

    const publicUrlRes = supabase.storage.from(bucket).getPublicUrl(validated.storagePath);

    await recordAuditLog({
      actorUserId: audit.actorUserId,
      action: "ASSET_IMAGE_UPLOADED",
      entityType: "storage_asset",
      entityId: `${bucket}/${validated.storagePath}`,
      afterState: {
        bucket,
        path: validated.storagePath,
        mime: validated.detectedMime,
        sizeBytes: validated.sizeBytes,
      },
      ipHash: audit.ipHash,
      requestId,
    });

    return apiOk(
      {
        bucket,
        path: validated.storagePath,
        mime: validated.detectedMime,
        sizeBytes: validated.sizeBytes,
        publicUrl: publicUrlRes.data.publicUrl,
      },
      { status: 201, requestId },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
