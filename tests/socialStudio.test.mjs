import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCaption, buildHashtags, formatPrice, sizedImageUrl, slugify, splitScript, timeScenes, wrapLines, fitText,
} from '../src/lib/socialStudio.js';

const SCRIPT = `Preeti and You – Wedding Special Gifts 💍❤️

Are you planning a wedding?

Looking for unique and beautiful gifts for your special celebrations?

At Preeti and You, we turn your gifting ideas into something truly special!

From personalised wedding hampers and welcome gifts to bridesmaid proposals, bridesmaid gifts, groomsmen boxes and wedding favours...

We customise everything according to your choice!

Your names, your wedding theme, your favourite colours and your ideas – every little detail is designed with love.

Because wedding gifts are not just gifts, they are memories that last forever!

Make your wedding celebrations extra special with Preeti and You.

DM us today to create your customised wedding gifts! ❤️`;

test('splitScript keeps every word and makes short scenes', () => {
  const scenes = splitScript(SCRIPT);
  assert.ok(scenes.length >= 10 && scenes.length <= 16, `got ${scenes.length} scenes`);
  for (const s of scenes) assert.ok(s.split(/\s+/).length <= 16, `scene too long: ${s}`);
  const words = (t) => t.replace(/\s+/g, ' ').trim();
  assert.equal(words(scenes.join(' ')), words(SCRIPT.replace(/\n+/g, ' ')));
  assert.equal(scenes[0], 'Preeti and You – Wedding Special Gifts 💍❤️');
  assert.match(scenes.at(-1), /DM us today/);
});

test('splitScript joins tiny fragments and ignores empty input', () => {
  assert.deepEqual(splitScript(''), []);
  assert.deepEqual(splitScript('Hello there friend. Ok!'), ['Hello there friend. Ok!']);
});

test('timeScenes fills exactly the voice length, in order', () => {
  const timed = timeScenes(splitScript(SCRIPT), 46.84);
  assert.equal(timed[0].start, 0);
  assert.ok(Math.abs(timed.at(-1).end - 46.84) < 1e-6);
  for (let i = 1; i < timed.length; i += 1) {
    assert.ok(Math.abs(timed[i].start - timed[i - 1].end) < 1e-9);
    assert.ok(timed[i].end > timed[i].start);
  }
  // longer lines get more time
  const long = timed.find((s) => s.text.startsWith('From personalised'));
  const short = timed.find((s) => s.text.startsWith('Are you planning'));
  assert.ok(long.end - long.start > short.end - short.start);
});

test('timeScenes without voice picks a sensible length', () => {
  const timed = timeScenes(['One two three', 'Four five six seven'], undefined);
  assert.ok(timed.at(-1).end >= 6);
});

test('hashtags match the topic and stay under Instagram limit', () => {
  const tags = buildHashtags(SCRIPT, [{ title: 'Haldi-Mehndi Shaadi Bridesmaid Box', productType: 'Gift Hampers', tags: [] }]);
  assert.ok(tags.includes('#weddinggifts'));
  assert.ok(tags.includes('#gifthamper'));
  assert.ok(tags.includes('#preetiandyou'));
  assert.ok(tags.length <= 30);
  assert.equal(tags[0], '#preetiandyou');
  assert.equal(new Set(tags).size, tags.length);
});

test('occasion hashtags come from the text, not from Shopify tags', () => {
  const tags = buildHashtags('Wedding gifts for your shaadi', [{ title: 'Tulip Dream Gift Box', productType: 'Gift Hampers', tags: ['birthday', 'valentine'] }]);
  assert.ok(tags.includes('#weddinggifts'));
  assert.ok(!tags.includes('#birthdaygifts'));
  assert.ok(!tags.includes('#couplegoals'));
});

test('caption has the text, products with price, contact and hashtags', () => {
  const caption = buildCaption({ script: SCRIPT, products: [{ title: 'Tulip Dream Gift Box', price: 2499, tags: [], productType: '' }] });
  assert.match(caption, /Are you planning a wedding\?/);
  assert.match(caption, /🎁 Tulip Dream Gift Box – ₹2,499/);
  assert.match(caption, /WhatsApp \+91 73037 57736/);
  assert.match(caption, /preetiandyou\.com/);
  assert.match(caption, /#weddinggifts/);
  assert.ok(caption.length <= 2200);
});

test('helpers', () => {
  assert.equal(formatPrice(1499), '₹1,499');
  assert.equal(formatPrice(''), '');
  assert.equal(slugify('Haldi-Mehndi Shaadi Box!'), 'haldi-mehndi-shaadi-box');
  assert.equal(
    sizedImageUrl('https://cdn.shopify.com/s/files/a.jpg?v=1', 1080),
    'https://cdn.shopify.com/s/files/a.jpg?v=1&width=1080'
  );
  assert.equal(sizedImageUrl('blob:abc'), 'blob:abc');
});

test('wrapLines and fitText respect the width', () => {
  // fake canvas context: every character is 10px wide
  const ctx = { font: '', measureText: (t) => ({ width: t.length * 10 }) };
  const lines = wrapLines(ctx, 'aaaa bbbb cccc dddd', 95);
  assert.deepEqual(lines, ['aaaa bbbb', 'cccc dddd']);
  const fit = fitText(ctx, 'aaaa bbbb cccc dddd eeee ffff', { maxWidth: 95, maxLines: 2, max: 60, min: 40 });
  assert.equal(fit.lines.length, 2);
  assert.match(fit.lines[1], /…$/);
});
