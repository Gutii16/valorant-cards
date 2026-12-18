import { getCreatorCommunityConfig } from "@/lib/site-config";
import { FooterClient } from "./footer-client";

export async function Footer() {
  const creatorConfig = await getCreatorCommunityConfig();
  return <FooterClient creatorConfig={creatorConfig} />;
}
