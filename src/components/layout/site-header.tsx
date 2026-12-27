import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { packsRepository } from "@/modules/packs/infrastructure/packs.repository";
import { tradesRepository } from "@/modules/trades/infrastructure/trades.repository";
import { Navbar, type NavbarUser } from "./navbar";

export async function SiteHeader() {
  const auth = await getCurrentAuthContext();
  let nextFreePackAt: string | null = null;
  let pendingIncomingTrades = 0;
  if (auth) {
    const [cooldownRes, tradesRes] = await Promise.all([
      packsRepository.getFreePackCooldownStatus(auth.user.id).catch(() => null),
      tradesRepository.listTradesForUser(auth.user.id, "PENDING").catch(() => []),
    ]);
    nextFreePackAt = cooldownRes?.nextClaimAt ?? null;
    pendingIncomingTrades = tradesRes.filter(
      (t) => t.direction === "INCOMING" && t.status === "PENDING",
    ).length;
  }

  const user: NavbarUser | null = auth
    ? {
        username: auth.user.username,
        displayName: auth.user.displayName,
        avatarUrl: auth.user.avatarUrl,
        level: auth.user.level,
        walletBalance: auth.walletBalance,
        isAdmin: isAdmin(auth.user),
        nextFreePackAt,
        pendingIncomingTrades,
      }
    : null;

  return <Navbar user={user} />;
}
