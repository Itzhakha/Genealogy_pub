export type LabelRequest = { key: string; x: number; y: number; radius: number; width: number };
export type LabelPosition = { x: number; y: number };

const HEIGHT = 20;
type Box = { left: number; right: number; top: number; bottom: number };
const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Finds a free spot beside each dot, in the order given. A label with no free spot is left out;
 * zooming in makes room for it. Positions are label centres. Give `mapWidth` to keep labels
 * from being cut off at the sides.
 */
export function placeLabels(requests: LabelRequest[], mapWidth = Infinity): Map<string, LabelPosition> {
  const taken: Box[] = requests.map(({ x, y, radius }) => ({
    left: x - radius,
    right: x + radius,
    top: y - radius,
    bottom: y + radius,
  }));
  const placed = new Map<string, LabelPosition>();
  for (const { key, x, y, radius, width } of requests) {
    const aside = radius + 5 + width / 2;
    const above = radius + 3 + HEIGHT / 2;
    const spots = [
      { x: x + aside, y },
      { x: x - aside, y },
      { x, y: y - above },
      { x, y: y + above },
    ];
    for (const spot of spots) {
      const box = {
        left: spot.x - width / 2,
        right: spot.x + width / 2,
        top: spot.y - HEIGHT / 2,
        bottom: spot.y + HEIGHT / 2,
      };
      const cutOff = box.right > mapWidth || (mapWidth < Infinity && box.left < 0);
      if (cutOff || taken.some((other) => overlap(box, other))) continue;
      taken.push(box);
      placed.set(key, spot);
      break;
    }
  }
  return placed;
}
