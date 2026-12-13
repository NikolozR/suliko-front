import { NextResponse, type NextRequest } from "next/server";

import { listTenants } from "@office/features/platform/api";
import { getSession } from "@office/shared/auth/session";

/**
 * The admin console's bureau search (Ctrl K): Office accounts whose name
 * matches, for a superuser only. Office's API does the searching.
 */
export async function GET(request: NextRequest) {
  const session = await getSession().catch(() => null);
  if (!session?.permissions.includes("platform.tenants")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ items: [] });
  try {
    const result = await listTenants({ search: q, limit: 6 });
    return NextResponse.json({
      items: result.items.map((t) => ({ id: t.id, display_name: t.display_name, status: t.status, orders: t.orders })),
    });
  } catch {
    return NextResponse.json({ items: [] }, { status: 502 });
  }
}
