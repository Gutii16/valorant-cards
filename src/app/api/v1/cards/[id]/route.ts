import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { getCardDetailService } from "@/modules/cards/application/cards.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const card = await getCardDetailService(id);
    return apiOk({ card }, { requestId: getRequestId(request) });
  } catch (error) {
    return apiError(error, request);
  }
}
