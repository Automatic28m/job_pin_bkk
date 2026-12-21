const GAP = 8; // between the button and its tip
const EDGE = 8; // kept clear at the window's edge
const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

function at(anchor, tip, side) {
  const centreX = anchor.left + (anchor.width - tip.width) / 2;
  const centreY = anchor.top + (anchor.height - tip.height) / 2;
  if (side === 'top') return { left: centreX, top: anchor.top - GAP - tip.height };
  if (side === 'left') return { left: anchor.left - GAP - tip.width, top: centreY };
  if (side === 'right') return { left: anchor.left + anchor.width + GAP, top: centreY };
  return { left: centreX, top: anchor.top + anchor.height + GAP };
}

const fits = ({ left, top }, tip, viewport) =>
  left >= EDGE && top >= EDGE && left + tip.width <= viewport.width - EDGE && top + tip.height <= viewport.height - EDGE;

/** Where a tip goes beside its button: on the side asked for, else the opposite side, and always inside the window. */
export function placeTooltip(anchor, tip, side, viewport) {
  let chosen = side;
  let point = at(anchor, tip, side);
  const vertical = side === 'top' || side === 'bottom';
  const outOfRoom = vertical ? !fits({ left: EDGE, top: point.top }, tip, viewport) : !fits({ left: point.left, top: EDGE }, tip, viewport);
  if (outOfRoom) {
    chosen = OPPOSITE[side];
    point = at(anchor, tip, chosen);
  }
  return {
    left: Math.round(clamp(point.left, EDGE, viewport.width - EDGE - tip.width)),
    top: Math.round(clamp(point.top, EDGE, viewport.height - EDGE - tip.height)),
    side: chosen,
  };
}
