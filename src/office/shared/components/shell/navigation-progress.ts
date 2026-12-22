import { startRouteProgress } from "@/shared/components/RouteTransitionProgress";

/**
 * For code that navigates without a link (a clickable table row, a filter):
 * starts the site's one progress bar, which the root layout draws.
 */
export function startNavigationProgress() {
  startRouteProgress();
}
