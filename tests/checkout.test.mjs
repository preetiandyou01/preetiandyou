import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAddress, toForm, toCartAddress, cleanMobile, stateName, deliveryWindow, blankAddress } from '../src/lib/checkoutAddress.js';

const good = { ...blankAddress, fullname: 'Riya Sharma', mobile: '+91 98765 43210', email: 'riya@example.com', pincode: '110017', flatno: 'B-12, Green Park', area: 'Aurobindo Marg', city_district: 'New Delhi', state: 'Delhi' };

test('a complete address passes and common mistakes are caught', () => {
  assert.deepEqual(validateAddress(good, { needEmail: true }), {});
  const bad = validateAddress({ ...good, fullname: 'R1', mobile: '12345', pincode: '01234', state: '', email: 'riya@' }, { needEmail: true });
  assert.deepEqual(Object.keys(bad).sort(), ['email', 'fullname', 'mobile', 'pincode', 'state']);
  assert.ok(validateAddress({ ...good, email: '' }, { needEmail: true }).email);
  assert.equal(validateAddress({ ...good, email: '' }).email, undefined);
});

test('mobile numbers and state names are cleaned up', () => {
  assert.equal(cleanMobile('+91 98765-43210'), '9876543210');
  assert.equal(cleanMobile('09876543210'), '9876543210');
  assert.equal(stateName('new delhi'), 'Delhi');
  assert.equal(stateName('HR'), 'Haryana');
});

test('a Shopify address edits and goes back to the cart in Shopify form', () => {
  const shop = { id: 'gid://1', firstName: 'Riya', lastName: 'Sharma', address1: 'B-12', address2: 'Green Park', city: 'Delhi', province: 'Delhi', zip: '110017', phone: '+919876543210' };
  const form = toForm(shop);
  assert.equal(form.fullname, 'Riya Sharma');
  assert.equal(form.mobile, '9876543210');
  assert.deepEqual(toCartAddress(good), {
    firstName: 'Riya', lastName: 'Sharma', address1: 'B-12, Green Park', address2: 'Aurobindo Marg',
    city: 'New Delhi', provinceCode: 'DL', zip: '110017', countryCode: 'IN', phone: '+919876543210',
  });
});

test('delivery dates skip Sundays', () => {
  // Saturday 19 Dec 2026: 4 working days later is Thursday 24 Dec.
  const { from } = deliveryWindow(new Date(2026, 11, 19), 4, 7);
  assert.match(from, /24/);
});
