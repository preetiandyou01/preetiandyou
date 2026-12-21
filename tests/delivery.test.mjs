import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DELIVERY, deliveryFee, freeDeliveryShortfall } from '../src/lib/delivery.js';

test('delivery is free from ₹500, ₹100 below that, nothing on an empty order', () => {
  assert.deepEqual(DELIVERY, { freeFrom: 500, fee: 100 });
  assert.equal(deliveryFee(0), 0);
  assert.equal(deliveryFee(299), 100);
  assert.equal(deliveryFee(499.5), 100);
  assert.equal(deliveryFee(500), 0);
  assert.equal(deliveryFee(1299), 0);
  assert.equal(freeDeliveryShortfall(299), 201);
  assert.equal(freeDeliveryShortfall(499.5), 1);
  assert.equal(freeDeliveryShortfall(500), 0);
  assert.equal(freeDeliveryShortfall(0), 0);
});

test('after WELCOME100, a qualifying order still ships free', async () => {
  const { WELCOME } = await import('../src/lib/offer.js');
  assert.equal(deliveryFee(WELCOME.min - WELCOME.amount), 0);
});
