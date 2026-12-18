import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { packsRepository } from "@/modules/packs/infrastructure/packs.repository";
import { Navbar, type NavbarUser } from "./navbar";

export async function SiteHeader() {
  const auth = await getCurrentAuthContext();
  let nextFreePackAt: string | null = null;
  if (auth) {
    try {
      const cooldown = await packsRepository.getFreePackCooldownStatus(auth.user.id);
      nextFreePackAt = cooldown.nextClaimAt;
    } catch {
      nextFreePackAt = null;
    }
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
      }
    : null;

  return <Navbar user={user} />;
}
