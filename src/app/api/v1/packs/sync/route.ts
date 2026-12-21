import { type NextRequest } from "next/server";
import { apiError, apiOk, getRequestId } from "@/lib/http/response";
import { requireApiAuth } from "@/modules/auth/application/guards";
import { getWalletSnapshotService } from "@/modules/economy/application/economy.service";
import { getUserFreePackAndVouchersService } from "@/modules/packs/application/packs.service";

/**
 * Lightweight live sync endpoint for /packs so Twitch !pack openings,
 * shared 10-minute cooldown, watch-time GutoCredits, and Twitch sub/bits vouchers
 * stay synchronized in real time with the web UI without requiring a full page reload.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth();
    const [wallet, perks] = await Promise.all([
      getWalletSnapshotService(auth.user.id),
      getUserFreePackAndVouchersService(auth.user.id),
    ]);

    return apiOk(
      {
        wallet,
        freePack: perks.freePack,
        vouchers: perks.vouchers,
        pity: perks.pity,
        watchTime: perks.watchTime,
      },
      {
        requestId: getRequestId(request),
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    return apiError(error, request);
  }
}
