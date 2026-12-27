// Where the card that follows the mouse goes (src/lib/pointer-card.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeByPointer } from '../src/lib/pointer-card.ts';

const view = { width: 1000, height: 800 };
const card = { width: 300, height: 100 };
const isInside = ({ x, y }) =>
  x >= 0 &&
  y >= 0 &&
  x + card.width <= view.width &&
  y + card.height <= view.height;
const covers = ({ x, y }, pointer) =>
  pointer.x >= x &&
  pointer.x <= x + card.width &&
  pointer.y >= y &&
  pointer.y <= y + card.height;

test('the card is under the pointer, on its right', () => {
  const { x, y } = placeByPointer({ x: 200, y: 200 }, card, view);
  assert.ok(x > 200 && x < 230);
  assert.ok(y > 200 && y < 230);
});

test('wherever the pointer is, the card is in the window and not under it', () => {
  for (let x = 0; x <= view.width; x += 20) {
    for (let y = 0; y <= view.height; y += 20) {
      const pointer = { x, y };
      const place = placeByPointer(pointer, card, view);
      assert.ok(isInside(place), `out of the window at ${x}, ${y}`);
      assert.ok(!covers(place, pointer), `under the pointer at ${x}, ${y}`);
    }
  }
});

test('a move of the pointer sideways never moves the card more than itself', () => {
  let last = placeByPointer({ x: 0, y: 300 }, card, view).x;
  for (let x = 1; x <= view.width; x++) {
    const next = placeByPointer({ x, y: 300 }, card, view).x;
    assert.ok(Math.abs(next - last) <= 1);
    last = next;
  }
});
