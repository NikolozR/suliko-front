import type { CloneUnitText } from "../types/types.Chat";

/**
 * The pieces as a person reads them: page by page, and on each page in the order the layout engine
 * read it (a title before the columns under it, one column after the other). A file keeps its text in
 * whatever order it was written in, which can put a page's title last. Pieces without an order (a
 * translation the engine has not read again) keep the order they came in.
 */
export function readingOrder(units: CloneUnitText[]): CloneUnitText[] {
  return units
    .map((unit, index) => ({ unit, index }))
    .sort(
      (a, b) =>
        a.unit.page - b.unit.page ||
        (a.unit.order ?? a.index) - (b.unit.order ?? b.index) ||
        a.index - b.index,
    )
    .map(({ unit }) => unit);
}

/** How far outside a piece a click still finds it, as a share of the page. */
const NEAR = 0.02;

/**
 * The piece at a point of a page (shares of its width and height from the top left): the smallest
 * one the point is in, so a word in a box is found and not the box, or else the nearest one close by.
 */
export function pieceAt(units: CloneUnitText[], page: number, x: number, y: number): CloneUnitText | null {
  let best: { unit: CloneUnitText; distance: number; area: number } | null = null;
  for (const unit of units) {
    const box = unit.box;
    if (unit.page !== page || !box || box.length !== 4) continue;
    const [left, top, right, bottom] = box;
    const dx = Math.max(left - x, 0, x - right);
    const dy = Math.max(top - y, 0, y - bottom);
    const distance = Math.hypot(dx, dy);
    if (distance > NEAR) continue;
    const area = (right - left) * (bottom - top);
    if (!best || distance < best.distance || (distance === best.distance && area < best.area)) {
      best = { unit, distance, area };
    }
  }
  return best?.unit ?? null;
}
