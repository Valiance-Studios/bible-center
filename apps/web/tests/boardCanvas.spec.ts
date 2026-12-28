import {describe, expect, it} from 'vite-plus/test';
import {centerOn, fitView, itemSize, placeInView, zoomAround} from '@/components/boards/canvasView';

const VIEWPORT = {w: 1000, h: 800};

describe('the board view', () => {
  it('zooms around a point, keeping what is under it in place', () => {
    const view = zoomAround({pan: {x: 100, y: 50}, zoom: 1}, 2, 300, 250);

    expect(view).toEqual({zoom: 2, pan: {x: -100, y: -150}});
    // The board point under (300, 250) before is under it still.
    expect((300 - view.pan.x) / view.zoom).toBe(200);
  });

  it('keeps the zoom between 25% and 200%', () => {
    expect(zoomAround({pan: {x: 0, y: 0}, zoom: 1}, 5, 0, 0).zoom).toBe(2);
    expect(zoomAround({pan: {x: 0, y: 0}, zoom: 1}, 0.1, 0, 0).zoom).toBe(0.25);
  });

  it('centers an item at the same zoom', () => {
    expect(centerOn({pan: {x: 0, y: 0}, zoom: 0.5}, {x: 1000, y: 600, w: 200, h: 100}, VIEWPORT)).toEqual({
      zoom: 0.5,
      pan: {x: -50, y: 75},
    });
  });

  it('fits every item, no larger than 150%', () => {
    expect(fitView([], VIEWPORT)).toBeNull();

    const one = fitView([{x: 0, y: 0, w: 100, h: 100}], VIEWPORT);

    expect(one?.zoom).toBe(1.5);

    const spread = fitView(
      [
        {x: -500, y: 0, w: 200, h: 200},
        {x: 1500, y: 400, w: 400, h: 200},
      ],
      VIEWPORT,
    );

    // 2,400 wide into 936 of the viewport's 1,000.
    expect(spread?.zoom).toBeCloseTo(0.39);
    expect(spread?.pan.x).toBeCloseTo((1000 - 2400 * 0.39) / 2 + 500 * 0.39);

    // One tall item leaves room above it for its handle, which is 64 pixels at any zoom.
    expect(fitView([{x: 0, y: 0, w: 100, h: 2000}], VIEWPORT)?.pan.y).toBeCloseTo(68);
  });

  it('places a new item in the middle of the view, nudged', () => {
    expect(placeInView({pan: {x: 100, y: 0}, zoom: 2}, VIEWPORT, {w: 260, h: 170}, 24)).toEqual({
      x: 94,
      y: 139,
      w: 260,
      h: 170,
    });
  });

  it('keeps items within the sizes allowed', () => {
    expect(itemSize(100.4, 50)).toEqual({w: 180, h: 120});
    expect(itemSize(5000, 300.6)).toEqual({w: 4000, h: 301});
  });
});
