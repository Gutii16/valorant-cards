import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const buildId =
    process.env.VERCEL_GIT_COMMIT_SHA ??
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ??
    "local";

  let isDeploying = false;

  const vercelToken = process.env.VERCEL_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  const teamId = process.env.VERCEL_TEAM_ID;

  if (vercelToken && projectId) {
    try {
      const params = new URLSearchParams({
        projectId,
        target: "production",
        state: "BUILDING,INITIALIZING,QUEUED",
        limit: "1",
      });
      if (teamId) params.set("teamId", teamId);

      const res = await fetch(`https://api.vercel.com/v6/deployments?${params.toString()}`, {
        headers: { Authorization: `Bearer ${vercelToken}` },
        cache: "no-store",
        signal: AbortSignal.timeout(3500),
      });

      if (res.ok) {
        const json = (await res.json()) as { deployments?: Array<{ uid?: string }> };
        isDeploying = Array.isArray(json.deployments) && json.deployments.length > 0;
      }
    } catch {
      isDeploying = false;
    }
  }

  return NextResponse.json(
    {
      data: {
        buildId,
        isDeploying,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
