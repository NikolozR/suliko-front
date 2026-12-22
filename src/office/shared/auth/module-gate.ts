import "server-only";

import { getSession } from "@office/shared/auth/session";

/**
 * For the downloads of orders, clients and finances, which are no pages and
 * so have no guard: a refusal for a personal workspace without a plan
 * (`Session.modulesLocked`), else null and the API decides as before.
 */
export async function modulesRefused(): Promise<Response | null> {
  const session = await getSession().catch(() => null);
  if (!session?.modulesLocked) return null;
  return new Response("This is not included in your plan.", {
    status: 403,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
