import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { cleanSection, cleanMomentInput, createMomentStore } from '../server/admin/moments.js';
import { clockText, eventWhen, guestCsv, guestPhone, inviteExpiry, INVITE_TEXT, parseGuestLines, rsvpStats } from '../src/lib/wedding.js';

const ENV = { SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 'secret', SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com' };
const NOW = new Date('2026-12-20T10:00:00Z');
const EVENTS = [
  { id: 'e1', title: 'Haldi', date: '2027-06-10', time: '11:00', text: 'Home', map: 'https://maps.app.goo.gl/x1' },
  { id: 'e2', title: 'Wedding', date: '2027-06-12', time: '19:30', text: 'Lotus' },
];
const WEDDING = {
  occasion: 'wedding', toName: 'Priya', fromName: 'Rahul', letter: 'Please join us for our wedding.', photos: [], date: '2027-06-12', senderPhone: '9876543210',
  invite: { venue: 'Lotus Banquet', tradition: 'sikh', lang: 'hi', askFood: true, contacts: [{ name: 'Amit', phone: '98765 43210' }, { name: 'Bad', phone: '12' }] },
  sections: { events: EVENTS },
};
function setup() {
  resetTokenCache();
  let t = NOW;
  const mock = createMockShopify();
  return { mock, store: createMomentStore({ env: ENV, fetchImpl: mock.fetch, now: () => t, sleep: async () => {} }), setNow: (d) => { t = d; } };
}

test('phones, pasted lists and times', () => {
  assert.equal(guestPhone('098765 43210'), '919876543210');
  assert.equal(guestPhone('+91 98765-43210'), '919876543210');
  assert.equal(guestPhone('+44 7700 900123'), '447700900123');
  assert.equal(guestPhone('12345'), '');
  assert.deepEqual(parseGuestLines('Sharma family, 98765 43210\n\nNeha\t+447700900123\nMasi ji\nBad one, 1234567890'), [
    { name: 'Sharma family', phone: '919876543210', badPhone: false }, { name: 'Neha', phone: '447700900123', badPhone: false },
    { name: 'Masi ji', phone: '', badPhone: false }, { name: 'Bad one', phone: '', badPhone: true },
  ]);
  assert.equal(clockText('00:05'), '12:05 AM');
  assert.equal(clockText('19:30', 'hi'), 'शाम 7:30 बजे');
  assert.match(eventWhen(EVENTS[0]), /10 Jun.*11:00 AM/);
  assert.equal(eventWhen({ when: 'Fri, 12 Feb · 4 PM' }), 'Fri, 12 Feb · 4 PM');
  assert.deepEqual(Object.keys(INVITE_TEXT.hi), Object.keys(INVITE_TEXT.en));
});

test('the link outlives the wedding', async () => {
  assert.equal(inviteExpiry(NOW, '2027-01-05', 90).toISOString().slice(0, 10), '2027-03-20'); // soon: the normal 90 days
  assert.equal(inviteExpiry(NOW, '2027-06-12', 90).toISOString().slice(0, 10), '2027-07-12');
  const { store, setNow } = setup();
  const { code, key } = await store.create(WEDDING);
  await store.adminActivate({ code });
  setNow(new Date('2027-06-12T10:00:00Z'));
  assert.equal((await store.view({ code })).state, 'live');
  await store.update({ code, key, ...WEDDING, date: '2027-11-20' });
  assert.equal((await store.view({ code })).expiresAt.slice(0, 10), '2027-12-20');
});

test('functions keep ids, old free-text events still work', () => {
  const out = cleanSection('events', [...EVENTS, { title: 'Party', text: 'x', id: 'e1', map: 'https://evil.example' }, { title: 'Empty' }, { title: 'Old', when: 'Fri · 4 PM' }]);
  assert.deepEqual(out.map((e) => e.id), ['e1', 'e2', 'e3', 'e4']);
  assert.equal(out[2].map, '');
  assert.equal(out[3].when, 'Fri · 4 PM');
  const inv = cleanMomentInput(WEDDING, NOW).invite;
  assert.deepEqual([inv.tradition, inv.lang, inv.askFood, inv.contacts], ['sikh', 'hi', true, [{ name: 'Amit', phone: '919876543210' }]]);
});

test('guest list, personal links and replies', async () => {
  const { store } = setup();
  const { code, key } = await store.create(WEDDING);
  await assert.rejects(store.guestList({ code, key: 'wrong', op: 'add', guests: [{ name: 'X' }] }), (e) => e.status === 403);
  const { guests } = await store.guestList({ code, key, op: 'add', guests: [{ name: 'Sharma family', phone: '+919876543210', events: ['e2', 'nope'] }, { name: 'Neha', phone: '' }, { name: '' }] });
  assert.deepEqual(guests.map((g) => [g.name, g.phone, g.events]), [['Sharma family', '919876543210', ['e2']], ['Neha', '', []]]);
  assert.equal((await store.guestList({ code, key, op: 'add', guests: [{ name: 'neha' }] })).guests.length, 2); // no doubles
  const [sharma, neha] = guests;
  assert.equal((await store.view({ code, guest: sharma.id })).guest, undefined); // nothing before it is live
  await store.adminActivate({ code });

  const seen = await store.view({ code, guest: sharma.id });
  assert.equal(seen.guest.name, 'Sharma family');
  assert.deepEqual(seen.gift.sections.events.map((e) => e.id), ['e2']);
  assert.equal(JSON.stringify(seen).includes('9876543210') && JSON.stringify({ ...seen, gift: { ...seen.gift, invite: null } }).includes('9876543210'), false); // no guest phone
  assert.equal(seen.guests, undefined);
  assert.equal((await store.view({ code, guest: 'ZZZZZZ' })).gift.sections.events.length, 2); // unknown guest: the shared invitation

  // The Sharmas are only invited to e2, so e1 is ignored.
  await store.rsvp({ code, guest: sharma.id, name: 'Sharma ji', attending: 'yes', guests: 4, events: ['e1', 'e2'], food: 'veg' });
  await store.rsvp({ code, guest: sharma.id, name: 'Sharma ji', attending: 'yes', guests: 5, events: ['e2'], food: 'veg' }); // changed their mind
  await store.rsvp({ code, name: 'Sharma ji', attending: 'yes', guests: 2, events: ['e1'], food: 'steak' }); // same name, shared link: its own reply
  await store.guestList({ code, key, op: 'sent', id: neha.id });
  const own = await store.view({ code, key });
  assert.equal(own.rsvps.length, 2);
  const stats = rsvpStats({ guests: own.guests, rsvps: own.rsvps, events: own.gift.sections.events });
  assert.deepEqual([stats.people, stats.yes, stats.waiting, stats.sent], [7, 2, 1, 1]);
  assert.deepEqual(stats.events.map((e) => e.people), [2, 5]);
  assert.deepEqual(stats.foods, [{ id: 'veg', people: 5 }]);
  assert.equal((await store.view({ code, guest: sharma.id })).guest.reply.guests, 5);
  await store.update({ code, key, ...WEDDING }); // editing the invitation keeps the list
  assert.equal((await store.view({ code, key })).guests.length, 2);
  await assert.rejects(store.guestList({ code, key, op: 'edit', id: neha.id, name: 'Neha', phone: '123' }), /phone/);
  assert.equal((await store.guestList({ code, key, op: 'remove', id: neha.id })).guests.length, 1);
});

test('two guests replying at the same moment are both kept', async () => {
  const { store } = setup();
  const { code, key } = await store.create(WEDDING);
  await store.adminActivate({ code });
  await Promise.all(['A', 'B', 'C'].map((name) => store.rsvp({ code, name, attending: 'yes' })));
  assert.deepEqual((await store.view({ code, key })).rsvps.map((r) => r.name).sort(), ['A', 'B', 'C']);
});

test('the sheet cannot run formulas', () => {
  const csv = guestCsv({ guests: [{ id: 'A', name: '=HYPERLINK("x")', phone: '91', events: [] }], rsvps: [], events: EVENTS });
  assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'));
});

test('each function gets a picture that exists', async () => {
  const { existsSync } = await import('node:fs');
  const { eventArt, eventTitle, TRADITIONS } = await import('../src/lib/wedding.js');
  for (const t of TRADITIONS) for (const e of t.events) for (const lang of ['en', 'hi']) {
    const art = eventArt(eventTitle(e, lang), t.id);
    assert.ok(art && [`${art}`, `frame-${art}`].some((f) => existsSync(new URL(`../public/images/wedding/${f}.webp`, import.meta.url))), `${t.id} ${e} ${lang}`);
  }
  assert.equal(eventArt('Wedding ceremony', 'christian'), 'church');
  assert.equal(eventArt('Mata ki chowki', 'hindu'), '');
});

test('the Rajasthani card: every function has its picture, and the server keeps the design', async () => {
  const { existsSync } = await import('node:fs');
  const { CARD_COLOURS, cardColour, cardThumb, rajasthaniArt, slideArt, TRADITIONS, isCardTheme, offeredCard } = await import('../src/lib/wedding.js');
  const file = (p) => existsSync(new URL(`../public${p}`, import.meta.url));
  for (const t of TRADITIONS) for (const e of t.events) assert.ok(file(`/images/wedding/rajasthani/${rajasthaniArt(e, t.id)}.webp`), `${t.id} ${e}`);
  assert.equal(rajasthaniArt('Mata ki chowki', 'hindu'), '');
  for (const c of CARD_COLOURS) assert.ok(file(cardThumb(c)), c.id);
  const two = CARD_COLOURS.filter((c) => c.slides);
  assert.equal(two.length, 6);
  for (const c of two) {
    for (const name of ['closed', 'open', 'tex']) assert.ok(file(slideArt(c.id, name)), c.id + name);
    assert.equal(cleanMomentInput({ ...WEDDING, style: { theme: c.theme } }, NOW).style.theme, c.theme);
  }
  const style = { theme: 'rajasthani' };
  assert.equal(cleanMomentInput({ ...WEDDING, style }, NOW).style.theme, 'rajasthani');
  assert.equal(cardColour(style), 'rajasthani');
  // The four old designs are not offered, but invitations sent in them stay as they are.
  assert.equal(CARD_COLOURS.length, 7);
  for (const [theme, id] of [['royal-elegance', 'maroon'], ['the-royal-affair', 'emerald'], ['crown-and-grace', 'blue'], ['imperial-dreams', 'plum']]) {
    assert.ok(isCardTheme(theme) && !CARD_COLOURS.some((c) => c.id === id), id);
    assert.equal(cardColour({ theme }), id);
    assert.equal(offeredCard(theme), 'rajasthani');
  }
  assert.equal(cardColour({}), 'maroon'); // invitations made before this design keep theirs
});

test('the share message: names, days, venue; a guest never sees the days of functions they are not invited to', async () => {
  const { guestMessage, inviteDays } = await import('../src/lib/wedding.js');
  const gift = { toName: 'Priya', fromName: 'Rahul', date: '2027-06-12', invite: { venue: 'Lotus Banquet', lang: 'en' }, sections: { events: EVENTS } };
  const url = 'https://www.preetiandyou.com/m/ABCD2345';
  const all = guestMessage({ gift, url });
  for (const part of ['*Priya & Rahul*', '*10-12 June 2027*', 'Lotus Banquet', url]) assert.ok(all.includes(part), part);
  const haldi = guestMessage({ gift, name: 'Neha', url, only: ['e1'] });
  assert.ok(haldi.startsWith('Dear Neha,') && haldi.includes('*10 June 2027*') && !haldi.includes('Lotus') && !haldi.includes('12 June'));
  assert.equal(inviteDays({ gift: { ...gift, sections: { events: [{ id: 'x', date: '2027-05-30' }] } } }), '30 May - 12 June 2027');
  assert.equal(inviteDays({ gift: { ...gift, sections: {} } }), '12 June 2027');
  assert.match(guestMessage({ gift: { ...gift, invite: { ...gift.invite, lang: 'hi' } }, url }), /10-12 जून 2027/);
  assert.doesNotMatch(guestMessage({ gift: { ...gift, date: '', invite: {}, sections: {} }, url }), /undefined|📅|📍|\n\n\n/);
});

test('the link card: names only for a live wedding invitation, safely escaped', async () => {
  const { existsSync } = await import('node:fs');
  const { shareCard, sharePage } = await import('../server/admin/invitePage.js');
  const { CARD_COLOURS, inviteShareImage } = await import('../src/lib/wedding.js');
  for (const c of [...CARD_COLOURS, { id: 'maroon' }]) assert.ok(existsSync(new URL(`../public${inviteShareImage(c.id)}`, import.meta.url)), c.id);
  const gift = { occasion: 'wedding', toName: 'Priya "<b>', fromName: 'Rahul', date: '2027-06-12', style: { theme: 'neel-mahal' }, invite: {}, sections: { events: EVENTS } };
  const html = sharePage('ABCD2345', { state: 'live', gift });
  assert.ok(html.includes('Priya &quot;&lt;b&gt; &amp; Rahul | Wedding Invitation') && html.includes('/images/wedding/og/neel.jpg') && html.includes('12 June 2027'));
  assert.ok(!html.includes('10-12'), 'the open link card shows only the wedding day');
  for (const view of [null, { state: 'preview', gift }, { state: 'password', gift }, { state: 'live', gift: { ...gift, occasion: 'newyear' } }]) assert.ok(!shareCard(view).title.includes('Priya'));
});
