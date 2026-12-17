import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import { Navbar, type NavbarUser } from "./navbar";

export async function SiteHeader() {
  const auth = await getCurrentAuthContext();

  const user: NavbarUser | null = auth
    ? {
        username: auth.user.username,
        displayName: auth.user.displayName,
        avatarUrl: auth.user.avatarUrl,
        level: auth.user.level,
        walletBalance: auth.walletBalance,
        isAdmin: isAdmin(auth.user),
      }
    : null;

  return <Navbar user={user} />;
}
