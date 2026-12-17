import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { authorizeAdminMutation } from "@/modules/admin/application/admin-context";
import { requireApiAdmin } from "@/modules/auth/application/guards";
import {
  adminCreateTwitchRuleSchema,
  adminToggleTwitchRuleSchema,
} from "@/modules/twitch/domain/eventsub";
import {
  createTwitchRuleAdmin,
  listTwitchEventSubAdminData,
  toggleTwitchRuleAdmin,
} from "@/modules/twitch/infrastructure/eventsub.repository";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin();
    const data = await listTwitchEventSubAdminData();
    return apiOk(data, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminCreateTwitchRuleSchema.parse(await request.json());
    const rule = await createTwitchRuleAdmin(body, audit);
    return apiOk({ rule }, { status: 201, requestId });
  } catch (error) {
    return apiError(error, request);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { audit, requestId } = await authorizeAdminMutation(request);
    const body = adminToggleTwitchRuleSchema.parse(await request.json());
    const result = await toggleTwitchRuleAdmin(body.ruleId, body.isEnabled, audit);
    return apiOk(result, { requestId });
  } catch (error) {
    return apiError(error, request);
  }
}
