import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatFor, chatLink } from '../src/lib/whatsappChat.js';

test('the WhatsApp message fits the page', () => {
  const product = { title: 'Honeycomb Collage Photo Frame', price: 299, handle: 'honeycomb-collage-photo-frame' };
  const onProduct = chatFor({ pathname: '/products/honeycomb-collage-photo-frame', product });
  assert.match(onProduct.message, /\*Honeycomb Collage Photo Frame\* \(₹299\)/);
  assert.match(onProduct.message, /preetiandyou\.com\/products\/honeycomb-collage-photo-frame/);
  assert.match(chatFor({ pathname: '/build-your-hamper' }).message, /custom hamper/);
  assert.match(chatFor({ pathname: '/cart', cartCount: 3 }).message, /3 items in my bag/);
  assert.match(chatFor({ pathname: '/gifts/for-her', title: 'Gifts for Her – Free Delivery ₹500+ | Preeti & You' }).message, /\*Gifts for Her\*/);
  assert.match(chatFor({ pathname: '/' }).message, /personalised gift/);
});

test('every chat link keeps the GIFT keyword for the quick reply', () => {
  const link = chatLink({ pathname: '/' });
  assert.ok(link.startsWith('https://wa.me/917303757736?text='));
  assert.ok(decodeURIComponent(link.split('text=')[1]).startsWith('GIFT'));
});
