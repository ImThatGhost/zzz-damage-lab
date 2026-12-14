import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Identifies the deployed build. Vercel sets these system variables for every deployment, so the value
// changes whenever the site is updated. Locally it stays "dev", which keeps the update popup quiet.
export function GET() {
  const version = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "dev";
  return NextResponse.json({ version }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
