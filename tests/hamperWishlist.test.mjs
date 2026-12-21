import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHOCOLATE_RANGES, WISH_IDEAS, WISH_ITEMS, wishMessage, wishWhatsappLink } from '../src/data/hamperWishlist.js';

test('the gift list has every item once and ideas only use real items', () => {
  const ids = WISH_ITEMS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 32);
  WISH_IDEAS.forEach((idea) => idea.items.forEach((id) => assert.ok(ids.includes(id), `${idea.slug}: ${id}`)));
  assert.equal(CHOCOLATE_RANGES[0], 100);
  assert.equal(CHOCOLATE_RANGES.at(-1), 1500);
});

test('the WhatsApp message lists the picks, chocolate size and budget', () => {
  const text = wishMessage({ picked: ['chocolate', 'mug', 'socks'], chocolate: 750, budget: 1500, forWho: 'Her', occasion: 'Birthday', note: 'Loves pink' });
  assert.match(text, /budget: ₹1,500/);
  assert.match(text, /Chocolate Box \(around ₹750\)/);
  assert.match(text, /• Customised Mug/);
  assert.match(text, /• Cute Socks/);
  assert.match(text, /For: Her/);
  assert.match(text, /Occasion: Birthday/);
  assert.match(text, /Loves pink/);
  assert.match(text, /photo\/name/);
  assert.ok(wishWhatsappLink({ picked: ['tea'], budget: 500 }).startsWith('https://wa.me/917303757736?text='));
});
