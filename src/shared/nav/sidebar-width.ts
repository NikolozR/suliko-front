/**
 * The sidebar's one collapse setting, for every screen of the workspace.
 *
 * Kept in localStorage as "1" or "0", and only once the person has folded or
 * unfolded it. Until then the window decides: under 1280px it starts on the
 * icon rail, because the full panel pushes Office's tables off the screen.
 */
export const COLLAPSE_KEY = "sidebarCollapsed";
/** Where Translate's sidebar kept its own setting before there was one. */
const OLD_TRANSLATE_KEY = "sidebar-storage";
const NARROW = 1280;

export function readCollapsed(): boolean {
  try {
    const stored = window.localStorage.getItem(COLLAPSE_KEY);
    if (stored !== null) return stored === "1";
    // Only a folded one: "not folded" was also written when nobody had chosen.
    if (JSON.parse(window.localStorage.getItem(OLD_TRANSLATE_KEY) ?? "{}")?.state?.isCollapsed === true) return true;
  } catch {
    // Storage is blocked or unreadable: the width decides.
  }
  return window.innerWidth < NARROW;
}

export function saveCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    window.localStorage.removeItem(OLD_TRANSLATE_KEY);
  } catch {
    // Not kept: the width decides next time.
  }
}

/**
 * The widths as CSS variables, which the panel and the page beside it both
 * read. On a phone the panel is a drawer over the page, so the base one is 0.
 */
export function applySidebarWidth(collapsed: boolean, hidden: boolean): void {
  const style = document.documentElement.style;
  style.setProperty("--sidebar-width", "0");
  style.setProperty("--sidebar-width-md", hidden ? "0" : collapsed ? "4rem" : "14rem");
  style.setProperty("--sidebar-width-lg", hidden ? "0" : collapsed ? "4rem" : "16rem");
}

/**
 * The same two functions as an inline script, run before the page is drawn:
 * otherwise the content is drawn under the sidebar and slides right on every
 * page load. Keep it in step with them and with ADMIN_PATH (admin-path.ts).
 */
export const SIDEBAR_WIDTH_SCRIPT = `(function(){try{var c=null;try{var v=localStorage.getItem('${COLLAPSE_KEY}');if(v!==null)c=v==='1';else if((JSON.parse(localStorage.getItem('${OLD_TRANSLATE_KEY}')||'{}').state||{}).isCollapsed===true)c=true}catch(e){}if(c===null)c=innerWidth<${NARROW};var h=/^(\\/app)?\\/[a-z]{2}\\/admin(\\/|$)/.test(location.pathname);var s=document.documentElement.style;s.setProperty('--sidebar-width','0');s.setProperty('--sidebar-width-md',h?'0':c?'4rem':'14rem');s.setProperty('--sidebar-width-lg',h?'0':c?'4rem':'16rem')}catch(e){}})()`;
