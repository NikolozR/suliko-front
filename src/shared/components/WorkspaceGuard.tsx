"use client";

import { useEffect, useState } from "react";

import { isOfficeScreen, isWorkspacePath } from "@/shared/nav/workspace-path";

/**
 * Keeps the workspace's documents apart from the rest of the site.
 *
 * What a page load brings with it stays until the next one: the security policy
 * and the scripts on the page. A document loaded on an Office screen has the
 * strict policy and no session recorders (they would film clients' names and
 * money); every other one, Translate's screens included, is tracked. So:
 *
 * - from any other document, going to an Office screen is a full page load;
 * - from an Office document, leaving the workspace is a full page load.
 *
 * Everything else, Translate to Office and back included, stays in the page. It
 * works on Next's page-data requests, so it covers <Link>, router.push and
 * prefetching alike.
 */
export default function WorkspaceGuard({ workspace }: { workspace: boolean }) {
  // How this document was loaded. A later refresh of the layout may say
  // otherwise (someone signed in to Office since), but the document is the same.
  const [document] = useState(workspace);

  useEffect(() => {
    const original = window.fetch;
    const guarded: typeof window.fetch = (input, init) => {
      const request = input instanceof Request ? input : null;
      const headers = new Headers(init?.headers ?? request?.headers);
      if (headers.get("rsc") !== "1") return original(input, init);
      const url = new URL(request ? request.url : String(input), window.location.href);
      const stays = document ? isWorkspacePath(url.pathname) : !isOfficeScreen(url.pathname);
      if (url.origin !== window.location.origin || stays) return original(input, init);
      // Next's own query, so the address bar shows the real one.
      url.searchParams.delete("_rsc");
      // A prefetch: an answer that is not page data tells Next that a click on
      // this link is a page load. It reads the address off the response.
      if (headers.get("next-router-prefetch") === "1") {
        const notPageData = new Response(null, { status: 204 });
        Object.defineProperty(notPageData, "url", { value: url.toString() });
        return Promise.resolve(notPageData);
      }
      window.location.assign(url.toString());
      return new Promise<Response>(() => {});
    };
    window.fetch = guarded;
    return () => {
      if (window.fetch === guarded) window.fetch = original;
    };
  }, [document]);

  return null;
}
