import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createMockShopify } from '../server/admin/mockShopify.js';
import { resetTokenCache } from '../server/admin/shopify.js';
import { checkPassword, cleanMomentCode, cleanMomentInput, cleanSection, createMomentStore, hashPassword, newMomentCode } from '../server/admin/moments.js';
import { createMomentHandler } from '../server/admin/momentRouter.js';
import { MOMENTS, momentSeconds, nextNewYear } from '../src/data/moments.js';
import { demoGift } from '../src/data/momentDemo.js';
import { hasContent, withDefaults } from '../src/components/moments/run.js';

const ENV = { SHOPIFY_CLIENT_ID: 'id', SHOPIFY_CLIENT_SECRET: 'secret', SHOPIFY_STORE_DOMAIN: 'mock.myshopify.com' };
const NOW = new Date('2026-12-20T10:00:00Z');
const PHOTO = 'https://cdn.shopify.com/s/files/1/0001/files/a.jpg';

const form = (extra = {}) => ({
  occasion: 'newyear',
  toName: 'Riya',
  fromName: 'Aman',
  letter: 'What a year it has been with you.',
  photos: [PHOTO],
  sections: { wishes: 'More chai\nThat trip', surprise: 'Goa trip!' },
  senderPhone: '9876543210',
  ...extra,
});

function setup(now = NOW) {
  resetTokenCache();
  const mock = createMockShopify();
  let t = now;
  const store = createMomentStore({ env: ENV, fetchImpl: mock.fetch, now: () => t });
  return { mock, store, setNow: (d) => { t = d; } };
}

test('codes and every gift in the list', () => {
  const code = newMomentCode();
  assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.equal(cleanMomentCode(code.toLowerCase().replace(/(.{4})/, '$1-')), code);
  assert.equal(cleanMomentCode('O0I1LLLL'), '');
  assert.equal(MOMENTS.length, 16);
  assert.equal(new Set(MOMENTS.map((m) => m.slug)).size, 16);
  for (const m of MOMENTS) {
    assert.equal(m.palettes.length, 3, m.key);
    if (m.layout === 'invite') continue; // one scrolling page, no scenes
    assert.equal(m.scenes[0].type, 'welcome', m.key);
    assert.equal(m.scenes.at(-1).type, 'final', m.key);
    for (const sc of m.scenes) if (sc.section) assert.ok(m.sections.some((x) => x.key === sc.section), `${m.key}: ${sc.section}`);
    if (m.scenes.some((sc) => sc.type === 'question')) assert.ok(m.answers?.length, m.key);
  }
  const ny = nextNewYear(NOW);
  assert.equal(ny.year, 2027);
  assert.equal(ny.opensAt, '2026-12-31T18:30:00.000Z'); // midnight in India
});

test('the builder form is checked', () => {
  const m = cleanMomentInput(form({ photos: [PHOTO, 'https://evil.example/x.jpg', 'javascript:alert(1)'] }), NOW);
  assert.deepEqual(m.photos, [{ url: PHOTO, caption: '' }]);
  assert.deepEqual(m.sections, { wishes: ['More chai', 'That trip'], surprise: 'Goa trip!' });
  assert.equal(m.style.music, 'celebration');
  assert.equal(m.style.fx, 'fireworks');
  const styled = cleanMomentInput(form({ style: { palette: 2, font: 'serif', accent: '#FF0000', music: 'evil', fx: 'snow', bg: 'photo', sfx: false } }), NOW).style;
  assert.deepEqual(styled, { palette: 2, font: 'serif', accent: '#ff0000', music: 'celebration', fx: 'snow', bg: 'photo', sfx: false, theme: '', shade: null, video: 'auto', art: true });
  assert.equal(cleanMomentInput(form({ style: { theme: 'maharaja-moments' } }), NOW).style.theme, 'maharaja-moments');
  assert.equal(cleanMomentInput(form({ style: { theme: 'evil' } }), NOW).style.theme, '');
  assert.equal(cleanMomentInput(form({ style: { theme: 'rajasthani' } }), NOW).style.theme, ''); // only a wedding invitation has this card
  assert.equal(cleanMomentInput(form({ style: { theme: 'maharaja-moments', shade: 3 } }), NOW).style.shade, 3);
  assert.equal(cleanMomentInput(form({ style: { theme: 'maharaja-moments', shade: 12 } }), NOW).style.shade, null);
  const media = cleanMomentInput(form({ voice: { url: 'https://evil.example/a.wav' }, video: { id: 'gid://shopify/Video/12', url: '' }, photos: [{ url: PHOTO, caption: 'Goa ' + 'x'.repeat(200) }] }), NOW);
  assert.equal(media.voice, null);
  assert.deepEqual(media.video, { id: 'gid://shopify/Video/12', url: '' });
  assert.equal(media.photos[0].caption.length, 80);
  assert.equal(m.question, '');
  assert.throws(() => cleanMomentInput(form({ toName: '' }), NOW), /who the gift is for/);
  assert.throws(() => cleanMomentInput(form({ letter: 'hi' }), NOW), /letter/);
  assert.throws(() => cleanMomentInput(form({ photos: [] }), NOW), /at least one photo/);
  assert.throws(() => cleanMomentInput(form({ senderPhone: '12345' }), NOW), /mobile/);
  assert.throws(() => cleanMomentInput(form({ occasion: 'nope' }), NOW), /pick a gift/);
  assert.throws(() => cleanMomentInput(form({ occasion: 'anniversary' }), NOW), /Together since/);
  assert.throws(() => cleanMomentInput(form({ occasion: 'anniversary', date: '2030-01-01' }), NOW), /future/);
  // Proposal: photos optional, question has a default, other gifts' sections ignored, any gift can be scheduled.
  const p = cleanMomentInput(form({ occasion: 'proposal', photos: [], opensAt: '2026-12-31T18:30:00Z' }), NOW);
  assert.equal(p.question, 'Will you be mine?');
  assert.deepEqual(p.sections, {});
  assert.equal(p.opensAt, '2026-12-31T18:30:00.000Z');
  assert.throws(() => cleanMomentInput(form({ password: 'ab' }), NOW), /password/);
  // Unlock time only in the future.
  assert.equal(cleanMomentInput(form({ opensAt: '2026-12-31T18:30:00Z' }), NOW).opensAt, '2026-12-31T18:30:00.000Z');
  assert.equal(cleanMomentInput(form({ opensAt: '2020-01-01T00:00:00Z' }), NOW).opensAt, '');
  assert.equal(cleanMomentInput(form({ sections: { wishes: Array.from({ length: 20 }, (_, i) => `wish ${i}`) } }), NOW).sections.wishes.length, 8);
});

test('sections: lists, timelines and quizzes are checked', () => {
  assert.deepEqual(cleanSection('list', ' a \n\n b '), ['a', 'b']);
  assert.deepEqual(cleanSection('timeline', [{ when: 'May', title: '', text: 'We met' }, { title: '', text: '' }]), [{ when: 'May', title: 'May', text: 'We met' }]);
  const quiz = cleanSection('quiz', [
    { q: 'First date?', options: ['Cafe', '', 'Park', 'Mall'], answer: 2, reveal: 'It rained!' },
    { q: 'Bad', options: ['Only one'], answer: 0 },
    { q: 'Empty answer', options: ['A', 'B', ''], answer: 2 },
  ]);
  assert.deepEqual(quiz, [{ q: 'First date?', options: ['Cafe', 'Park', 'Mall'], answer: 1, reveal: 'It rained!' }]);
  const h = hashPassword('chotu');
  assert.ok(checkPassword('chotu', h));
  assert.ok(checkPassword(' chotu ', h));
  assert.equal(checkPassword('Chotu', h), false);
  assert.equal(checkPassword('', h), false);
});

test('preview for the sender, nothing for others until it is paid', async () => {
  const { mock, store } = setup();
  const { code, key } = await store.create(form());
  assert.match(code, /^[A-Z2-9]{8}$/);
  assert.equal(key.length, 24);

  const outsider = await store.view({ code });
  assert.equal(outsider.state, 'preview');
  assert.deepEqual(Object.keys(outsider.gift).sort(), ['fromName', 'occasion', 'toName']);

  const owner = await store.view({ code, key });
  assert.equal(owner.owner, true);
  assert.equal(owner.gift.letter, 'What a year it has been with you.');
  assert.equal(owner.price, 199);

  await assert.rejects(store.update({ code, key: 'wrong', ...form() }), (e) => e.status === 403);
  await store.update({ code, key, ...form({ toName: 'Riya S' }) });
  assert.equal((await store.view({ code, key })).gift.toName, 'Riya S');

  // Owner switches it on: a paid ₹199 order, live for 90 days.
  const before = mock.orders?.length;
  const { moment } = await store.adminActivate({ code });
  assert.equal(moment.status, 'live');
  assert.equal(moment.expiresAt, '2027-03-20T10:00:00.000Z');
  assert.ok(moment.orderName);
  if (before !== undefined) assert.equal(mock.orders.length, before + 1);
  // Shopify refuses to upsert a customer by phone only: the order must associate one by id.
  const sentOrder = mock.calls.filter((c) => c.name === 'MomentOrderCreate').at(-1).variables.order;
  assert.equal(sentOrder.customer.toUpsert, undefined);
  assert.match(sentOrder.customer.toAssociate.id, /^gid:\/\/shopify\/Customer\//);
  const again = await store.adminActivate({ code });
  assert.equal(again.moment.orderName, moment.orderName); // no second order

  const pub = await store.view({ code });
  assert.equal(pub.state, 'live');
  assert.deepEqual(pub.gift.sections.wishes, ['More chai', 'That trip']);
  assert.equal(pub.gift.letter, 'What a year it has been with you.');
  assert.equal(JSON.stringify(pub).includes('9876543210'), false);
  assert.equal(JSON.stringify(pub).includes(key), false);

  const list = await store.adminList();
  assert.equal(list.moments[0].code, code);
  assert.equal(list.moments[0].sender.phone, '9876543210');

  await store.adminSetStatus({ code, status: 'off' });
  assert.equal((await store.view({ code })).state, 'off');
  await assert.rejects(store.view({ code: 'ABCDEFGH' }), (e) => e.status === 404);
});

test('locked until midnight, answers, expiry', async () => {
  const { store, setNow } = setup();
  const { code } = await store.create(form({ opensAt: '2026-12-31T18:30:00Z' }));
  await store.adminActivate({ code });
  const locked = await store.view({ code });
  assert.equal(locked.state, 'locked');
  assert.equal(locked.gift.letter, undefined);
  setNow(new Date('2026-12-31T18:31:00Z'));
  assert.equal((await store.view({ code })).state, 'live');

  const p = await store.create(form({ occasion: 'proposal', photos: [] }));
  await assert.rejects(store.answer({ code: p.code, value: 'yes' }), (e) => e.status === 409); // not paid yet
  await store.adminActivate({ code: p.code });
  await assert.rejects(store.answer({ code: p.code, value: 'maybe' }), /Unknown answer/);
  await store.answer({ code: p.code, value: 'yes' });
  assert.equal((await store.view({ code: p.code, key: p.key })).gift.answer.value, 'yes');
  assert.equal((await store.view({ code: p.code })).gift.answer, null); // only the sender sees it
  await assert.rejects(store.answer({ code, value: 'yes' }), /Unknown answer/); // New Year has no question

  setNow(new Date('2027-06-01T00:00:00Z'));
  assert.equal((await store.view({ code })).state, 'expired');
});

test('password-locked gifts', async () => {
  const { store } = setup();
  const { code, key } = await store.create(form({ password: 'chotu' }));
  await store.adminActivate({ code });
  const gate = await store.view({ code });
  assert.equal(gate.state, 'password');
  assert.equal(gate.gift.letter, undefined);
  await assert.rejects(store.view({ code, password: 'nope' }), (e) => e.status === 403);
  assert.equal((await store.view({ code, password: 'chotu' })).gift.letter, 'What a year it has been with you.');
  const owner = await store.view({ code, key });
  assert.equal(owner.hasPassword, true);
  assert.equal(JSON.stringify(owner).includes('chotu'), false);
  // The admin sees the password (to help if they forget); the receiver and the edit link never do.
  const listed = (await store.adminList()).moments.find((x) => x.code === code);
  assert.equal(listed.passcode, 'chotu');
  assert.equal(JSON.stringify(await store.view({ code, password: 'chotu' })).includes('chotu'), false);
  // Editing without a new password keeps it; removePassword takes it off.
  await store.update({ code, key, ...form() });
  assert.equal((await store.view({ code })).state, 'password');
  assert.equal((await store.adminList()).moments.find((x) => x.code === code).passcode, 'chotu');
  await store.update({ code, key, ...form(), password: 'newpass' });
  assert.equal((await store.adminList()).moments.find((x) => x.code === code).passcode, 'newpass');
  await store.update({ code, key, ...form(), removePassword: true });
  assert.equal((await store.view({ code })).state, 'live');
  assert.equal((await store.adminList()).moments.find((x) => x.code === code).passcode, '');
});

test('voice notes and videos', async () => {
  const { store } = setup();
  const wav = `data:audio/wav;base64,${Buffer.from('RIFF....WAVEfmt ').toString('base64')}`;
  const voice = await store.uploadVoice({ dataUrl: wav });
  assert.match(voice.url, /^https:\/\/cdn\.mock\/genericfile-\d+\.wav$/);
  await assert.rejects(store.uploadVoice({ dataUrl: 'data:text/html;base64,PGI+' }), /record/);
  await assert.rejects(store.videoTarget({ size: 99_000_000, mimeType: 'video/mp4' }), /60 MB/);
  await assert.rejects(store.videoTarget({ size: 1000, mimeType: 'image/gif' }), /MP4/);
  const target = await store.videoTarget({ size: 1_000_000, mimeType: 'video/mp4' });
  assert.ok(target.url && target.resourceUrl);
  await assert.rejects(store.videoDone({ resourceUrl: 'https://evil.example/x' }), /again/);
  const video = await store.videoDone({ resourceUrl: target.resourceUrl });
  assert.match(video.id, /^gid:\/\/shopify\/Video\//);
  assert.match(video.url, /^https:\/\/cdn\.mock\/video-/);
  const { code } = await store.create(form({ voice, video }));
  await store.adminActivate({ code });
  const pub = await store.view({ code });
  assert.equal(pub.gift.voice.url, voice.url);
  assert.deepEqual(pub.gift.video, { url: video.url });
});

const WEDDING = form({
  occasion: 'wedding', toName: 'Priya', fromName: 'Rahul', photos: [], date: '2027-02-14',
  invite: { time: '19:30', venue: 'Lotus Banquet', address: 'Noida', map: 'https://maps.app.goo.gl/abc123' },
  sections: { family1: 'Daughter of Mr. & Mrs. Sharma', events: [{ when: 'Fri, 12 Feb · 4 PM', title: 'Haldi', text: 'At home' }] },
});

test('wedding invitation: fields, map links and RSVPs', async () => {
  const w = cleanMomentInput(WEDDING, NOW);
  assert.deepEqual(w.invite, { time: '19:30', venue: 'Lotus Banquet', address: 'Noida', map: 'https://maps.app.goo.gl/abc123', hashtag: '', ganesh: false, tradition: 'hindu', lang: 'en', askFood: false, contacts: [] });
  assert.equal(w.sections.events[0].title, 'Haldi');
  assert.equal(cleanMomentInput({ ...WEDDING, invite: { ...WEDDING.invite, map: 'https://evil.example/maps', time: '25:00' } }, NOW).invite.map, '');
  const tagged = cleanMomentInput({ ...WEDDING, invite: { ...WEDDING.invite, hashtag: 'PriyaWedsRahul', ganesh: true } }, NOW).invite;
  assert.equal(tagged.hashtag, '#PriyaWedsRahul');
  assert.equal(tagged.ganesh, true);
  assert.equal(cleanMomentInput({ ...WEDDING, invite: { ...WEDDING.invite, hashtag: '#bad tag<script>' } }, NOW).invite.hashtag, '');
  assert.throws(() => cleanMomentInput({ ...WEDDING, invite: { venue: '' } }, NOW), /venue/);
  assert.throws(() => cleanMomentInput({ ...WEDDING, date: '2031-01-01' }, NOW), /wedding date/);
  assert.throws(() => cleanMomentInput({ ...WEDDING, toName: '' }, NOW), /bride/);
  // Other gifts keep refusing future dates and have no invite block.
  assert.equal(cleanMomentInput(form(), NOW).invite, null);

  const { store } = setup();
  const { code, key } = await store.create(WEDDING);
  await assert.rejects(store.rsvp({ code, name: 'Neha', attending: 'yes' }), (e) => e.status === 409); // not live yet
  await store.adminActivate({ code });
  await assert.rejects(store.rsvp({ code, name: '', attending: 'yes' }), /name/);
  await assert.rejects(store.rsvp({ code, name: 'Neha', attending: 'maybe' }), /come/);
  await store.rsvp({ code, name: 'Neha', attending: 'yes', guests: 3, message: 'Congrats!' });
  await store.rsvp({ code, name: 'Amit', attending: 'no' });
  await store.rsvp({ code, name: 'neha', attending: 'yes', guests: 50 }); // same guest again: replaced, capped at 10
  const owner = await store.view({ code, key });
  assert.deepEqual(owner.rsvps.map((r) => [r.name, r.attending, r.guests]), [['Amit', 'no', 0], ['neha', 'yes', 10]]);
  const pub = await store.view({ code });
  assert.equal(pub.rsvps, undefined);
  assert.equal(pub.gift.invite.venue, 'Lotus Banquet');
  const { code: other } = await store.create(form());
  await store.adminActivate({ code: other });
  await assert.rejects(store.rsvp({ code: other, name: 'X', attending: 'yes' }), /no RSVP/);
});

test('your own song', async () => {
  const { store } = setup();
  const mp3 = `data:audio/mpeg;base64,${Buffer.from('ID3fake-mp3').toString('base64')}`;
  const song = await store.uploadSong({ dataUrl: mp3 });
  assert.match(song.url, /^https:\/\/cdn\.mock\/genericfile-\d+\.mp3$/);
  await assert.rejects(store.uploadSong({ dataUrl: 'data:video/mp4;base64,AAAA' }), /MP3/);
  await assert.rejects(store.songTarget({ size: 20_000_000, mimeType: 'audio/mpeg' }), /15 MB/);
  const target = await store.songTarget({ size: 5_000_000, mimeType: 'audio/mpeg' });
  const big = await store.songDone({ resourceUrl: target.resourceUrl });
  assert.match(big.url, /^https:\/\/cdn\.mock\//);
  // 'custom' music needs a song; without one it falls back to the gift's own track.
  assert.equal(cleanMomentInput(form({ style: { music: 'custom' } }), NOW).style.music, 'celebration');
  const m = cleanMomentInput(form({ style: { music: 'custom' }, song: { url: song.url, name: 'Tum Hi Ho' } }), NOW);
  assert.equal(m.style.music, 'custom');
  assert.deepEqual(m.song, { url: song.url, name: 'Tum Hi Ho' });
  assert.equal(cleanMomentInput(form({ song: { url: 'https://evil.example/a.mp3' } }), NOW).song, null);
});

test('every gift is a full experience: 11+ scenes and over a minute, even when the sender fills little', () => {
  for (const def of MOMENTS) {
    if (def.layout === 'invite') continue;
    // Every ready-made section belongs to the gift, and every scene's section exists.
    for (const key of Object.keys(def.defaults)) assert.ok(def.sections.some((s) => s.key === key), `${def.key}.${key}`);
    assert.ok(momentSeconds(def) >= 120, `${def.key} is ${momentSeconds(def)}s`);
    const plays = (gift) => def.scenes.filter((s) => hasContent(s, { ...gift, sections: withDefaults(def, gift.sections) })).length;
    // The demo (sample photos, no sections filled) plays at least 11 scenes.
    assert.ok(plays(demoGift(def)) >= 11, `${def.key} demo plays ${plays(demoGift(def))}`);
    // A sender who only writes the letter (and the photos the gift needs) still gets 9+.
    const bare = { ...demoGift(def), photos: demoGift(def).photos.slice(0, def.minPhotos || 0), date: '' };
    assert.ok(plays(bare) >= 9, `${def.key} bare plays ${plays(bare)}`);
  }
});

function call(handler, action, body = {}, headers = { 'content-type': 'application/json' }) {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]);
  req.method = 'POST';
  req.url = `/api/moment?action=${action}`;
  req.headers = headers;
  req.socket = { remoteAddress: `ip-${Math.random()}` };
  return new Promise((resolve) => {
    const res = { statusCode: 200, setHeader() {}, end(text) { resolve({ status: this.statusCode, body: JSON.parse(text) }); } };
    handler(req, res);
  });
}

test('public endpoint', async () => {
  resetTokenCache();
  const mock = createMockShopify();
  const handler = createMomentHandler({ env: ENV, fetchImpl: mock.fetch, now: () => NOW });
  assert.equal((await call(handler, 'nope')).status, 404);
  assert.equal((await call(handler, 'view', {}, {})).status, 415);

  const up = await call(handler, 'upload', { dataUrl: `data:image/jpeg;base64,${Buffer.from('fake-jpeg').toString('base64')}` });
  assert.equal(up.status, 200);
  assert.match(up.body.url, /^https:\/\/cdn\.mock\//);
  assert.equal((await call(handler, 'upload', { dataUrl: 'data:text/html;base64,PGI+' })).status, 400);
  // Photo-customised products (frames) upload their cropped photos the same way.
  const custom = await call(handler, 'customPhoto', { dataUrl: `data:image/jpeg;base64,${Buffer.from('fake-jpeg').toString('base64')}` });
  assert.equal(custom.status, 200);
  assert.match(custom.body.url, /^https:\/\/cdn\.mock\//);
  assert.equal((await call(handler, 'customPhoto', { dataUrl: 'data:text/html;base64,PGI+' })).status, 400);

  const made = await call(handler, 'create', form({ photos: [up.body.url] }));
  assert.equal(made.status, 200);
  assert.ok(made.body.code && made.body.key);
  const bot = await call(handler, 'create', { ...form(), website: 'x' });
  assert.equal(bot.body.code, '');

  const seen = await call(handler, 'view', { code: made.body.code, key: made.body.key });
  assert.equal(seen.body.owner, true);
  assert.deepEqual(seen.body.gift.photos, [{ url: up.body.url, caption: '' }]);
  assert.equal((await call(handler, 'create', form({ letter: '' }))).status, 400);
});

test('the menu shows five different gifts, with the one in season', async () => {
  const { trendingMoments, MOMENTS: all } = await import('../src/data/moments.js');
  for (let m = 0; m < 12; m += 1) {
    const list = trendingMoments(5, new Date(2027, m, 15));
    assert.equal(new Set(list.map((x) => x?.key)).size, 5);
    assert.ok(list.every((x) => all.includes(x)));
  }
  assert.ok(trendingMoments(5, new Date(2026, 11, 23)).some((x) => x.key === 'newyear'));
});

test('every gift has a light picture for its reel', async () => {
  const { existsSync } = await import('node:fs');
  const { reelArt } = await import('../src/components/moments/reelArt.js');
  const { MOMENTS: all } = await import('../src/data/moments.js');
  all.forEach((m) => assert.ok(existsSync(new URL(`../public${reelArt(m)}`, import.meta.url)), m.key));
});
