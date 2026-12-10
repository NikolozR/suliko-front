// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import { NextResponse } from "next/server";

import { getSession } from "@office/shared/auth/session";

/**
 * "Stay signed in": one authenticated call, which is what moves the API's
 * idle clock. 204 while the session lives, 401 once it is gone.
 */
export async function POST() {
  const session = await getSession();
  return new NextResponse(null, {
    status: session ? 204 : 401,
    headers: { "Cache-Control": "no-store" },
  });
}
