import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pincodeInfo, validPincode, deliveryEstimate, MAKING_DAYS } from '../src/lib/pincode.js';

test('only 6-digit PIN codes starting 1–8 are valid', () => {
  assert.equal(validPincode('110001'), true);
  assert.equal(validPincode('11000'), false);
  assert.equal(validPincode('011000'), false);
  assert.equal(validPincode('900001'), false);
  assert.equal(validPincode('11a001'), false);
  assert.equal(pincodeInfo('12345'), null);
});

test('PIN codes map to a zone and a place', () => {
  const zone = (pin) => pincodeInfo(pin).zone;
  assert.equal(zone('110001'), 'ncr');
  assert.equal(zone('122001'), 'ncr');
  assert.equal(zone('201301'), 'ncr');
  assert.equal(zone('121001'), 'ncr');
  assert.equal(zone('302001'), 'north');
  assert.equal(zone('226001'), 'north');
  assert.equal(zone('160017'), 'north');
  assert.equal(zone('400001'), 'metro');
  assert.equal(zone('560001'), 'metro');
  assert.equal(zone('700001'), 'metro');
  assert.equal(zone('452001'), 'rest');
  assert.equal(zone('682001'), 'rest');
  assert.equal(zone('781001'), 'remote');
  assert.equal(zone('190001'), 'remote');
  assert.equal(zone('744101'), 'remote');
  assert.equal(pincodeInfo('400001').city, 'Mumbai');
  assert.equal(pincodeInfo('248001').city, 'Uttarakhand');
  assert.equal(pincodeInfo('403001').city, 'Goa');
  assert.equal(pincodeInfo('110001').city, 'Delhi NCR');
});

test('delivery dates skip Sundays, add making days and the 2 pm cut-off', () => {
  const morning = new Date(2026, 11, 21, 10); // Monday
  const ncr = deliveryEstimate('110001', { from: morning });
  assert.equal(ncr.minDays, 2);
  assert.equal(ncr.maxDays, 3);
  assert.match(ncr.from, /23/);
  const custom = deliveryEstimate('110001', { from: morning, personalised: true });
  assert.equal(custom.minDays, 2 + MAKING_DAYS);
  const late = deliveryEstimate('110001', { from: new Date(2026, 11, 21, 15) });
  assert.equal(late.minDays, 3);
  // Saturday morning + 2 business days skips Sunday: Tuesday.
  assert.match(deliveryEstimate('110001', { from: new Date(2026, 11, 26, 9) }).from, /29/);
  const none = deliveryEstimate('', { from: morning });
  assert.equal(none.info, null);
  assert.equal(none.minDays, 4);
  assert.equal(none.maxDays, 7);
});
