import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCrop, cropLayout, customAttributes, customiserFor, customiserTags, customLabel, NO_CROP, readCustomAttributes,
} from '../src/lib/customiser.js';
import { PATTERNS, sizeHint, sizeRatio, slotsFor } from '../src/lib/collage.js';

test('the collage builder is turned on by a product tag', () => {
  assert.equal(customiserFor({ tags: ['frame'] }), null);
  assert.deepEqual(customiserFor({ tags: ['Collage-Builder'] }), { collage: true });
  assert.deepEqual(customiserTags(['frame'], true), ['frame', 'collage-builder']);
  assert.deepEqual(customiserFor({ tags: ['collage-builder', 'collage-design-halo'] }), { collage: true, design: 'halo' });
  assert.equal(customiserFor({ tags: ['collage-design-halo'] }), null);
  assert.deepEqual(customiserTags(['frame', 'collage-builder'], false), ['frame']);
});

test('print sizes give the artwork shape', () => {
  assert.equal(sizeRatio('8x10'), 0.8);
  assert.equal(sizeRatio('12 × 18 in'), 12 / 18);
  assert.equal(sizeRatio('14X10'), 10 / 14);
  assert.equal(sizeRatio('Large'), 0.8);
  assert.equal(sizeRatio('5x5'), 1);
  assert.equal(sizeRatio('5*5'), 1);
  assert.ok(Math.abs(sizeRatio('A4') - 1 / Math.SQRT2) < 0.001);
  assert.ok(Math.abs(sizeRatio('A3') - sizeRatio('A5')) < 0.01);
  assert.equal(sizeHint('A4'), '21 × 29.7 cm');
  assert.equal(sizeHint('5x5'), '5 × 5 in');
});

test('there are 50 designs with their own ids and names', () => {
  assert.equal(PATTERNS.length, 50);
  assert.equal(new Set(PATTERNS.map((p) => p.id)).size, 50);
  assert.equal(new Set(PATTERNS.map((p) => p.name)).size, 50);
});

test('photos in a design never overlap', () => {
  for (const ratio of [1, 1 / Math.SQRT2]) {
    for (const p of PATTERNS) {
      const slots = slotsFor(p, ratio).filter((s) => s.shape !== 'polaroid' && s.shape !== 'hex');
      for (let i = 0; i < slots.length; i += 1) {
        for (let j = i + 1; j < slots.length; j += 1) {
          const a = slots[i];
          const b = slots[j];
          let apart = a.x + a.w <= b.x + 1e-9 || b.x + b.w <= a.x + 1e-9 || a.y + a.h <= b.y + 1e-9 || b.y + b.h <= a.y + 1e-9;
          if (!apart && a.shape === 'circle' && b.shape === 'circle') {
            apart = Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2) >= (a.w + b.w) / 2 - 1e-9;
          }
          assert.ok(apart, `${p.id}: slots ${i} and ${j} overlap at ${ratio}`);
        }
      }
    }
  }
});

test('every design keeps its photos inside the artwork at every size', () => {
  for (const ratio of [1, 0.8, 1 / Math.SQRT2, 12 / 18]) {
    const H = 1 / ratio;
    for (const p of PATTERNS) {
      const slots = slotsFor(p, ratio);
      assert.ok(slots.length >= 1 && slots.length <= 16, p.id);
      for (const s of slots) {
        assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= 1.0001 && s.y + s.h <= H, `${p.id} at ${ratio}`);
        assert.ok(s.aspect > 0.3 && s.aspect < 3, `${p.id} slot shape`);
      }
    }
  }
  const honey = slotsFor(PATTERNS.find((p) => p.id === 'honey7'), 0.8);
  assert.equal(honey.length, 7);
  assert.ok(Math.abs(honey[0].aspect - Math.sqrt(3) / 2) < 0.03); // hexagons stay hexagons
  const circles = slotsFor(PATTERNS.find((p) => p.id === 'circle5'), 12 / 18).filter((s) => s.shape === 'circle');
  assert.ok(circles.every((s) => Math.abs(s.aspect - 1) < 1e-9)); // circles stay round
});

test('crop keeps the photo covering its slot', () => {
  const img = { width: 2000, height: 1000 }; // wide photo in a square slot
  const base = cropLayout(img, 1, NO_CROP, 100);
  assert.equal(base.shownH, 100);
  assert.equal(base.shownW, 200);
  assert.deepEqual(clampCrop(img, 1, { x: 5, y: 5, zoom: 1, rotate: 0 }), { x: 0.5, y: 0, zoom: 1, rotate: 0 });
  assert.deepEqual(clampCrop(img, 1, { x: 5, y: 5, zoom: 1, rotate: 450 }), { x: 0, y: 0.5, zoom: 1, rotate: 90 });
  assert.equal(clampCrop(img, 1, { ...NO_CROP, zoom: 99 }).zoom, 4);
  assert.equal(clampCrop(img, 1, { ...NO_CROP, zoom: 0.2 }).zoom, 1);
});

test('cart line notes: visible details, hidden photo addresses', () => {
  const notes = customAttributes({
    photos: ['a.jpg', 'b.jpg'],
    details: [{ key: 'Frame', value: 'Black' }, { key: 'Design', value: 'Two of Us' }, { key: 'Names', value: ' Riya ♥ Aman ' }, { key: 'Date', value: '' }],
    preview: 'p.jpg',
  });
  assert.deepEqual(notes, [
    { key: 'Frame', value: 'Black' }, { key: 'Design', value: 'Two of Us' }, { key: 'Names', value: 'Riya ♥ Aman' },
    { key: 'Photos', value: '2 added' }, { key: '_Photo 1', value: 'a.jpg' }, { key: '_Photo 2', value: 'b.jpg' }, { key: '_Preview', value: 'p.jpg' },
  ]);
  assert.deepEqual(readCustomAttributes(notes).photos, ['a.jpg', 'b.jpg']);
  assert.equal(readCustomAttributes(notes).preview, 'p.jpg');
  assert.equal(customLabel(notes), '📸 2 photos · Two of Us · Black frame');
  assert.equal(customLabel([{ key: 'Hamper', value: 'Box 1' }]), '');
});
