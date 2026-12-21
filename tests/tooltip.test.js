import { describe, expect, it } from 'vitest';
import { placeTooltip } from '../lib/tooltip.js';

const viewport = { width: 1000, height: 800 };
const tip = { width: 100, height: 30 };
const button = (left, top) => ({ left, top, width: 44, height: 44, right: left + 44, bottom: top + 44 });

describe('placeTooltip', () => {
  it('centres the tip on the side asked for', () => {
    expect(placeTooltip(button(400, 400), tip, 'bottom', viewport)).toEqual({ left: 372, top: 452, side: 'bottom' });
    expect(placeTooltip(button(400, 400), tip, 'top', viewport)).toEqual({ left: 372, top: 362, side: 'top' });
    expect(placeTooltip(button(400, 400), tip, 'left', viewport)).toEqual({ left: 292, top: 407, side: 'left' });
    expect(placeTooltip(button(400, 400), tip, 'right', viewport)).toEqual({ left: 452, top: 407, side: 'right' });
  });
  it('turns to the other side when there is no room', () => {
    expect(placeTooltip(button(400, 760), tip, 'bottom', viewport).side).toBe('top');
    expect(placeTooltip(button(10, 400), tip, 'left', viewport).side).toBe('right');
  });
  it('keeps the tip inside the window', () => {
    expect(placeTooltip(button(980, 400), tip, 'bottom', viewport).left).toBe(892);
    expect(placeTooltip(button(0, 400), tip, 'bottom', viewport).left).toBe(8);
  });
});
