// Digital gifts ("moments"): a gift the sender builds on their phone and sends as one link.
// Shared by the menu, the builder, the gift page and the server (server/admin/moments.js),
// so it holds data only (no JSX).
//
// Every gift is a run of scenes in four stages: opening, interaction, emotional surprise,
// final celebration. Each scene has a `type` (a component in src/components/moments) and may
// read a `section` the sender fills in. Scenes with nothing to show are skipped.

export const MOMENT_PRICE = 199;
export const MOMENT_LIVE_DAYS = 90;
export const MOMENT_MAX_PHOTOS = 12;
export const MOMENT_TAGLINE = 'Turn Your Feelings Into Beautiful Surprises.';

/** Next 1 January, midnight India time, as an ISO string (used by the New Year gift). */
export function nextNewYear(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const year = ist.getUTCFullYear() + 1;
  return { year, opensAt: new Date(Date.UTC(year, 0, 1) - 5.5 * 3600_000).toISOString() };
}

/** The year a New Year gift celebrates: from its unlock time, else next year in December. */
export function celebrationYear(opensAt, now = new Date()) {
  if (opensAt) return new Date(new Date(opensAt).getTime() + 5.5 * 3600_000).getUTCFullYear();
  return now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
}

/** Whole days from a yyyy-mm-dd date until now. */
export function daysSince(date, now = new Date()) {
  if (!date) return 0;
  return Math.max(0, Math.floor((now - new Date(`${date}T00:00:00`)) / 86_400_000));
}

// ---- what the sender can fill in ----
// list: lines of text · timeline: [{when, title, text}] · quiz: [{q, options, answer, reveal}] · text: one paragraph
export const SECTION_LIMITS = {
  list: { max: 8, len: 160 },
  timeline: { max: 8, when: 40, title: 60, text: 300 },
  quiz: { max: 6, q: 120, option: 60, reveal: 160 },
  text: { len: 600 },
};

// ---- music (played by src/components/moments/sound.js; all synthesised, no files) ----
export const MUSIC = [
  { id: 'birthday', name: 'Happy Birthday music box' },
  { id: 'romantic', name: 'Soft romantic piano' },
  { id: 'celebration', name: 'Bright celebration bells' },
  { id: 'emotional', name: 'Emotional piano' },
  { id: 'playful', name: 'Playful and happy' },
  { id: 'golden', name: 'Golden waltz' },
  { id: 'christmas', name: 'Jingle Bells' },
  { id: 'lullaby', name: 'Gentle lullaby' },
  { id: 'wedding', name: 'Wedding strings' },
  { id: 'custom', name: 'Your own song (upload)' },
  { id: 'none', name: 'No music' },
];

export const FONTS = [
  { id: 'hand', name: 'Handwritten', css: "'Caveat', cursive" },
  { id: 'serif', name: 'Elegant', css: "'Cormorant Garamond', serif" },
  { id: 'modern', name: 'Modern', css: "'Outfit', sans-serif" },
  { id: 'clean', name: 'Simple', css: "'Manrope', sans-serif" },
];

export const EFFECTS = [
  { id: 'confetti', name: 'Confetti' },
  { id: 'fireworks', name: 'Fireworks' },
  { id: 'hearts', name: 'Floating hearts' },
  { id: 'petals', name: 'Rose petals' },
  { id: 'gold', name: 'Golden sparkles' },
  { id: 'snow', name: 'Snow' },
  { id: 'smileys', name: 'Smileys' },
  { id: 'marigold', name: 'Marigold petals' },
];

export const BACKGROUNDS = [
  { id: 'theme', name: 'Theme colours' },
  { id: 'sparkle', name: 'Sparkles' },
  { id: 'photo', name: 'Your first photo, softly blurred' },
];

// Palettes: bg (CSS background), fg (text), soft (quiet text), accent, btn (text on accent buttons), card.
const P = (name, bg, fg, soft, accent, btn, card) => ({ name, bg, fg, soft, accent, btn, card });
const DARK_CARD = 'rgba(255,255,255,.1)';
const LIGHT_CARD = 'rgba(255,255,255,.75)';

// Shared section definitions (label and hint for the builder).
const S = {
  quiz: (label = 'A little quiz about you two', hint = 'Questions with 2–4 answers. Tick the right one. Up to 6.') => ({ key: 'quiz', type: 'quiz', label, hint }),
  list: (key, label, hint, placeholder) => ({ key, type: 'list', label, hint, placeholder }),
  timeline: (key, label, hint, prompts) => ({ key, type: 'timeline', label, hint, prompts }),
  text: (key, label, hint, placeholder) => ({ key, type: 'text', label, hint, placeholder }),
};

/** Your own song: MP3, M4A, WAV or OGG. Up to 15 MB (about a 6-minute MP3). */
export const SONG_MAX_BYTES = 15_000_000;

/** Map links we allow on a wedding invitation (Google Maps only, so a link cannot be swapped for a scam page). */
export const MAP_URL = /^https:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)[^\s"'<>]*$/;

export const MOMENTS = [
  // ===================== occasions =====================
  {
    key: 'birthday', slug: 'birthday', group: 'occasion', name: 'Birthday', emoji: '🎂',
    title: 'Birthday digital gift',
    blurb: 'Pull the ribbon, pop balloons for hidden messages, blow out the candles, then your photos, quiz, letter and voice.',
    inside: ['Gift box with a ribbon to pull', 'Balloons that hide your messages', '3D cake: they blow out the candles', 'Photo slideshow and a birthday quiz', 'Your letter, voice and video', 'Fireworks, confetti and a memory card'],
    music: 'birthday', fx: 'confetti', age: true, lockLabel: 'Open at midnight on their birthday',
    palettes: [
      P('Candy party', 'linear-gradient(170deg,#ffe1ec 0%,#ffe9d6 100%)', '#4a0d22', '#8a4b5f', '#ff2e74', '#fff', LIGHT_CARD),
      P('Midnight party', 'radial-gradient(circle at 50% 0%,#3b1d6e 0%,#140a2e 70%)', '#fff', 'rgba(255,255,255,.75)', '#ffd166', '#2a1450', DARK_CARD),
      P('Sunshine', 'linear-gradient(170deg,#fff6c7 0%,#ffd9a8 100%)', '#4a2a00', '#7a5a2a', '#ff7a00', '#fff', LIGHT_CARD),
    ],
    sections: [
      S.list('balloons', 'Messages hidden in balloons', 'They pop a balloon to read each one. Up to 8.', 'You are my favourite person\nThat smile is illegal\nBest year ahead!'),
      S.quiz('Birthday quiz', 'Fun questions about them or you two. Up to 6.'),
    ],
    scenes: [
      { type: 'welcome', variant: 'giftbox', kicker: 'A birthday surprise for' },
      { type: 'countdown', from: 3, line: 'Ready for your surprise?' },
      { type: 'balloons', section: 'balloons', title: 'Pop the balloons!' },
      { type: 'cake' },
      { type: 'celebrate', line: 'Happy Birthday, {to}!', fx: 'fireworks' },
      { type: 'gallery', variant: 'slides', title: 'A few favourite moments' },
      { type: 'quiz', section: 'quiz', title: 'How well do you know…' },
      { type: 'letter', variant: 'typewriter' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Happy birthday!', sub: 'Have the best year yet.' },
    ],
    letterHint: 'Your birthday wishes, a memory, why they matter to you.',
    photoHint: 'Photos of them, or of the two of you.',
    minPhotos: 1,
  },
  {
    key: 'girlfriend', slug: 'girlfriend', group: 'occasion', name: 'Girlfriend', emoji: '💗',
    title: 'Digital gift for your girlfriend',
    blurb: 'A love envelope, your story from the first hello, scratch-to-reveal photos, reasons, secret messages and promises.',
    inside: ['Animated love envelope with petals', 'Your love story: first meeting, chat, date', 'Scratch & reveal photo', '5 reasons I love you, a love quiz', 'Secret love messages and promise cards', 'Handwritten letter, voice, heart explosion'],
    music: 'romantic', fx: 'hearts',
    palettes: [
      P('Deep rose', 'radial-gradient(circle at 50% 10%,#9c1c4b 0%,#5a0d2b 55%,#2a0614 100%)', '#fff', 'rgba(255,230,238,.8)', '#ffc2d1', '#7a1238', DARK_CARD),
      P('Blush', 'linear-gradient(170deg,#ffe4ec 0%,#fff5f7 100%)', '#5a0d2b', '#9a5a6e', '#e0245e', '#fff', LIGHT_CARD),
      P('Wine night', 'radial-gradient(circle at 50% 0%,#4a0f2a 0%,#12040c 75%)', '#ffe9ef', 'rgba(255,220,230,.75)', '#ff6b9a', '#fff', DARK_CARD),
    ],
    sections: [
      S.timeline('story', 'Your love story', 'The moments that made you, you. Fill the ones you like.', ['First meeting', 'First conversation', 'First date']),
      S.text('scratch', 'Message under the scratch card', 'They scratch your photo to reveal this.', 'You were the best thing that happened to me this year.'),
      S.list('reasons', 'Reasons I love you', 'Shown as cards they flip. 5 is perfect.', 'The way you laugh at my bad jokes\nYou remember every little thing\nYour good-morning texts'),
      S.quiz('Love quiz', 'How well does she know you two? Up to 6.'),
      S.list('secrets', 'Secret love messages', 'Hidden in hearts she taps open.', 'I still smile at your first text\nYou look cutest when sleepy'),
      S.list('promises', 'Promises for our future', 'Promise cards, one per line.', 'I will always make you chai\nI will never stop choosing you'),
    ],
    scenes: [
      { type: 'welcome', variant: 'envelope', kicker: 'For my love' },
      { type: 'timeline', section: 'story', title: 'Our love story' },
      { type: 'gallery', variant: 'polaroid', title: 'Us' },
      { type: 'scratch', section: 'scratch', title: 'Scratch to reveal' },
      { type: 'cards', section: 'reasons', title: 'Reasons I love you', label: 'Reason' },
      { type: 'quiz', section: 'quiz', title: 'Love quiz' },
      { type: 'secrets', section: 'secrets', title: 'Tap the hearts', icon: '💗' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'voice' }, { type: 'video' },
      { type: 'cards', section: 'promises', title: 'My promises to you', label: 'Promise' },
      { type: 'final', line: 'I love you, {to}.', sub: 'Today, tomorrow and always.', fx: 'hearts' },
    ],
    letterHint: 'Tell her what you do not say often enough.',
    photoHint: 'Photos of the two of you. Add a caption to each if you like.',
    minPhotos: 1,
  },
  {
    key: 'bestfriend', slug: 'best-friend', group: 'occasion', name: 'Best friend', emoji: '🤝',
    title: 'Digital gift for your best friend',
    blurb: 'A friendship badge, days of friendship counted, funny photos, a who-knows-whom-better quiz, secret envelopes and a certificate.',
    inside: ['Animated friendship badge', 'Friendship day counter', 'Funny photo gallery and your timeline', 'Who knows whom better quiz', 'Scratch memories, secret envelopes, challenge cards', 'Friendship rules and an official certificate'],
    music: 'playful', fx: 'smileys', date: { label: 'Friends since', required: false },
    palettes: [
      P('Sunny', 'linear-gradient(160deg,#fff6b8 0%,#ffe3a3 50%,#c9f2e6 100%)', '#1f2d2c', '#4b5f5d', '#0f9d8a', '#fff', LIGHT_CARD),
      P('Pop', 'linear-gradient(160deg,#ffd6f0 0%,#d6e4ff 100%)', '#25124a', '#5a4b7a', '#7b2ff7', '#fff', LIGHT_CARD),
      P('Night out', 'radial-gradient(circle at 30% 0%,#123a4a 0%,#071a22 70%)', '#fff', 'rgba(255,255,255,.75)', '#5ef0c8', '#06241c', DARK_CARD),
    ],
    sections: [
      S.timeline('story', 'Our friendship timeline', 'When you met, best trips, biggest fights…', ['How we met', 'Best trip', 'Craziest night']),
      S.quiz('Who knows whom better?', 'Questions about you two. Up to 6.'),
      S.text('scratch', 'Memory under the scratch card', 'They scratch a photo to reveal it.', 'Remember Maggi at 2 am before every exam?'),
      S.list('secrets', 'Funny secret messages', 'Each one hides in an envelope.', 'You still owe me ₹200\nYour singing is a crime'),
      S.list('challenges', 'Friendship challenge cards', 'Dares for the next time you meet.', 'Recreate our oldest photo\nOne full day, no phones'),
      S.list('rules', 'Friendship rules', 'Numbered rules of your friendship.', 'Food is always shared\nNo secrets (except surprises)'),
    ],
    scenes: [
      { type: 'welcome', variant: 'badge', kicker: 'Calling my best friend' },
      { type: 'counter', label: 'days of friendship' },
      { type: 'gallery', variant: 'funny', title: 'The evidence' },
      { type: 'timeline', section: 'story', title: 'Our story so far' },
      { type: 'quiz', section: 'quiz', title: 'Who knows whom better?' },
      { type: 'scratch', section: 'scratch', title: 'Scratch the memory' },
      { type: 'secrets', section: 'secrets', title: 'Open the secret envelopes', icon: '✉️' },
      { type: 'cards', section: 'challenges', title: 'Friendship challenges', label: 'Challenge' },
      { type: 'list', section: 'rules', title: 'Rules of our friendship', numbered: true },
      { type: 'certificate', title: 'Certificate of Best Friendship' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Friends forever.', sub: 'No returns, no refunds.', fx: 'smileys' },
    ],
    letterHint: 'Thank them, roast them a little, tell them what they mean to you.',
    photoHint: 'Your best and funniest photos together.',
    minPhotos: 1,
  },
  {
    key: 'wedding', slug: 'wedding-invitation', group: 'occasion', name: 'Wedding invitation', emoji: '💌', badge: 'New',
    layout: 'invite', invite: true,
    title: 'Digital wedding invitation',
    blurb: 'Doors that open to your invitation: your names and families, a scratch-to-reveal date, countdown, events, venue map and RSVP.',
    inside: ['Doors that open with music', 'Your names, families and photos', 'Scratch the heart to reveal the date', 'Live countdown and all your events', 'Venue with Google Maps and add-to-calendar', 'RSVP: see who is coming'],
    music: 'wedding', fx: 'petals',
    names: { to: "Bride's name", from: "Groom's name", toPh: 'Priya', fromPh: 'Rahul' },
    date: { label: 'Wedding date', required: true, future: true },
    shareText: "You're invited to the wedding of {to} & {from} 💍",
    sectionsTitle: 'Families, events and details',
    palettes: [
      P('Sage & gold', 'linear-gradient(180deg,#f6f1e4 0%,#ece4d0 100%)', '#3d4a35', '#6d7a62', '#a8843f', '#fff', 'rgba(255,255,255,.7)'),
      P('Royal maroon', 'radial-gradient(circle at 50% 0%,#7a1426 0%,#3b0712 70%)', '#fff4df', 'rgba(255,236,205,.8)', '#e2b65c', '#3b0712', DARK_CARD),
      P('Ivory blush', 'linear-gradient(180deg,#fff7f3 0%,#f8e4e1 100%)', '#5a3340', '#8f6a73', '#c0707f', '#fff', 'rgba(255,255,255,.75)'),
    ],
    sections: [
      S.text('family1', "Bride's family line", 'Shown under her name.', 'Daughter of Mrs. & Mr. Anil Sharma'),
      S.text('family2', "Groom's family line", 'Shown under his name.', 'Son of Mrs. & Mr. Vikas Mehra'),
      S.timeline('events', 'Events', 'Each event: name, day and time, and place. Up to 8.', ['Haldi', 'Mehendi', 'Wedding ceremony', 'Reception']),
      S.text('dress', 'Dress code', 'Optional.', 'Women: pastel lehengas · Men: sherwani or suit'),
      S.text('travel', 'Travel and stay', 'Pickup, parking, hotel rates…', 'Rooms are booked at Hotel Lotus, 5 minutes from the venue.'),
      S.text('gifts', 'A note about gifts', 'Optional.', 'Your blessings are the only gift we need.'),
    ],
    scenes: [],
    letterHint: 'Your invitation message, e.g. With the blessings of our families, we invite you to celebrate our wedding…',
    photoHint: 'The first photo goes at the top (a couple photo is perfect). The rest become a slideshow.',
    minPhotos: 0,
  },
  {
    key: 'anniversary', slug: 'anniversary', group: 'occasion', name: 'Anniversary', emoji: '💍',
    title: 'Anniversary digital gift',
    blurb: 'Rings that come together, your time together counted live, a golden timeline, a flipbook of memories and promises.',
    inside: ['Animated wedding rings', 'Years, days and hours together, live', 'Your love timeline in gold', 'Flipbook photo album', '5 reasons I choose you, special moments, promises', 'Letter, voice, golden fireworks and petals'],
    music: 'golden', fx: 'gold', date: { label: 'Together since', required: true }, lockLabel: 'Open at midnight on your anniversary',
    palettes: [
      P('Black & gold', 'radial-gradient(circle at 50% 0%,#2a2114 0%,#0e0b08 70%)', '#fff7e6', 'rgba(255,240,210,.72)', '#e9c46a', '#1a140a', DARK_CARD),
      P('Ivory', 'linear-gradient(170deg,#fbf6ea 0%,#f1e6cc 100%)', '#3b2a10', '#7a6440', '#b8860b', '#fff', LIGHT_CARD),
      P('Royal', 'radial-gradient(circle at 50% 0%,#2b1650 0%,#0c0620 75%)', '#fff', 'rgba(255,255,255,.75)', '#f5d58a', '#2b1650', DARK_CARD),
    ],
    sections: [
      S.timeline('story', 'Our love timeline', 'From the first meeting to today.', ['First meeting', 'First date', 'The wedding / the day we decided']),
      S.list('reasons', 'Reasons I choose you', 'Flip cards. 5 is perfect.', 'You make every home feel like home\nYou never let go of my hand'),
      S.list('moments', 'Our special moments', 'Little moments only you two know.', 'Dancing in the kitchen\nThat rainy drive'),
      S.list('promises', 'Promises for the years ahead', 'Promise cards.', 'Breakfast in bed every anniversary\nMore trips, fewer screens'),
    ],
    scenes: [
      { type: 'welcome', variant: 'rings', kicker: 'Happy anniversary' },
      { type: 'counter', label: 'together', detailed: true },
      { type: 'timeline', section: 'story', title: 'Our story', gold: true },
      { type: 'gallery', variant: 'flipbook', title: 'Through the years' },
      { type: 'cards', section: 'reasons', title: 'Why I choose you', label: 'Reason' },
      { type: 'list', section: 'moments', title: 'Our special moments' },
      { type: 'cards', section: 'promises', title: 'For the years ahead', label: 'Promise' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Happy anniversary.', sub: "Here's to all the days still to come.", fx: 'gold' },
    ],
    letterHint: 'What has your time together meant? What comes next?',
    photoHint: 'Photos from across your years.',
    minPhotos: 1,
  },
  {
    key: 'proposal', slug: 'proposal', group: 'occasion', name: 'Proposal', emoji: '💖',
    title: 'Proposal digital gift',
    blurb: 'A cinematic opening, your memories and secret letter, a heartbeat, a diamond ring, and the question. We tell you the answer.',
    inside: ['Cinematic opening and a glowing heart', 'Your memories and love story', 'Photo slideshow and secret letter', 'Heartbeat, diamond ring and a countdown', '"Will you be mine?" with Yes / Need time', 'Fireworks and a heart explosion on Yes'],
    music: 'romantic', fx: 'petals',
    question: { label: 'Your question', default: 'Will you be mine?' },
    answers: [['yes', 'YES! 💖'], ['think', 'Let me think']],
    palettes: [
      P('Starry night', 'radial-gradient(circle at 50% 0%,#4a1a7a 0%,#1a0b2e 65%,#0b0516 100%)', '#fff', 'rgba(255,235,250,.78)', '#ffc2e2', '#3c1361', DARK_CARD),
      P('Red carpet', 'radial-gradient(circle at 50% 0%,#7a0a1e 0%,#22030a 75%)', '#fff', 'rgba(255,225,230,.8)', '#ffb3c1', '#5a0010', DARK_CARD),
      P('Champagne', 'linear-gradient(170deg,#fff4ea 0%,#f6e0d2 100%)', '#4a1d1d', '#8a5a5a', '#c0392b', '#fff', LIGHT_CARD),
    ],
    sections: [
      S.timeline('story', 'Our special memories', 'The moments that led here.', ['When I first saw you', 'When I knew']),
    ],
    scenes: [
      { type: 'welcome', variant: 'cinematic', kicker: 'For' },
      { type: 'timeline', section: 'story', title: 'How it happened' },
      { type: 'gallery', variant: 'slides' },
      { type: 'letter', variant: 'typewriter', title: 'A secret letter' },
      { type: 'voice' }, { type: 'video' },
      { type: 'ring' },
      { type: 'question', yesLine: 'YES! 💖', laterLine: 'Take your time. I will wait.', fx: 'hearts' },
      { type: 'final', line: 'Forever starts now.', sub: 'Thank you for saying yes.', fx: 'fireworks', afterYes: true },
    ],
    letterHint: 'Say how you feel. The question comes right after.',
    photoHint: 'Photos of the two of you, or of them.',
    minPhotos: 0,
  },
  {
    key: 'apology', slug: 'apology', group: 'occasion', name: 'Apology', emoji: '🥺',
    title: 'Apology digital gift',
    blurb: 'A sorry envelope, your letter, what went wrong and what you realised, three promises, hidden sorrys, and one question.',
    inside: ['Sorry envelope with falling petals', 'Your apology letter', 'Your happier memories', 'What went wrong, what I realised', '3 promises to do better, hidden sorry notes', '"Can you forgive me?" with two answers'],
    music: 'emotional', fx: 'petals',
    question: { label: 'Your question', default: 'Can you forgive me?' },
    answers: [['yes', 'I forgive you 🤍'], ['time', 'I need some time']],
    palettes: [
      P('Rain to sun', 'linear-gradient(180deg,#aab6c4 0%,#d8e0ea 60%,#fdf3d8 100%)', '#1e2a38', '#4a5a6c', '#3a6ea5', '#fff', LIGHT_CARD),
      P('Soft lilac', 'linear-gradient(170deg,#ece6ff 0%,#fff0f6 100%)', '#2f2150', '#6a5a8a', '#8a5cf6', '#fff', LIGHT_CARD),
      P('Quiet night', 'radial-gradient(circle at 50% 0%,#24344d 0%,#0c121c 75%)', '#eef3fa', 'rgba(230,240,250,.75)', '#9ec5ff', '#0c121c', DARK_CARD),
    ],
    sections: [
      S.text('wrong', 'What went wrong', 'Say it plainly, in your words.', 'I was not there when you needed me…'),
      S.text('realized', 'What I realised', 'What you understand now.', 'I realised that…'),
      S.list('promises', '3 promises to do better', 'Exactly what you will change.', 'I will listen before I react\nI will call when I am late'),
      S.list('secrets', 'Hidden sorry messages', 'Little notes they tap to find.', 'Sorry for the silent treatment\nSorry I ate your last Kitkat'),
    ],
    scenes: [
      { type: 'welcome', variant: 'sorry', kicker: 'For' },
      { type: 'letter', variant: 'handwritten', title: "I'm sorry" },
      { type: 'gallery', variant: 'polaroid', title: 'Us, on better days' },
      { type: 'note', section: 'wrong', title: 'What went wrong' },
      { type: 'note', section: 'realized', title: 'What I realised' },
      { type: 'cards', section: 'promises', title: 'My promises', label: 'Promise' },
      { type: 'secrets', section: 'secrets', title: 'Find the hidden sorrys', icon: '🤍' },
      { type: 'voice' }, { type: 'video' },
      { type: 'question', yesLine: 'Thank you. 🤍', laterLine: "That's okay. Take the time you need.", fx: 'hearts' },
      { type: 'final', line: 'Thank you for reading.', sub: 'You mean the world to me.', fx: 'hearts' },
    ],
    letterHint: 'Say sorry plainly. How you feel and what you will do differently.',
    photoHint: 'Happier photos of the two of you (optional).',
    minPhotos: 0,
  },
  {
    key: 'puzzle', slug: 'photo-puzzle', group: 'occasion', name: 'Photo puzzle', emoji: '🧩',
    title: 'Photo puzzle digital gift',
    blurb: 'Their photo as a 3×3, 4×4 or 5×5 puzzle. Drag the pieces, beat the timer, and unlock your secret message and letter.',
    inside: ['Choose 3×3, 4×4 or 5×5', 'Drag & drop pieces, timer and moves', 'Hint and restart buttons', 'Photo reveal with sound and confetti', 'Your secret message', 'Your final surprise letter'],
    music: 'playful', fx: 'confetti',
    palettes: [
      P('Lilac', 'linear-gradient(160deg,#f3edff 0%,#e4d9ff 100%)', '#2b1a4a', '#5f4b86', '#7b4dff', '#fff', LIGHT_CARD),
      P('Mint', 'linear-gradient(160deg,#e6fff5 0%,#d4f1ff 100%)', '#0e3a36', '#3d6b66', '#10a37f', '#fff', LIGHT_CARD),
      P('Arcade', 'radial-gradient(circle at 50% 0%,#24124a 0%,#0a0618 75%)', '#fff', 'rgba(255,255,255,.75)', '#ff4fd8', '#1a0630', DARK_CARD),
    ],
    sections: [
      S.text('secret', 'Secret message', 'Unlocked the moment the puzzle is solved.', 'You put me back together, every time.'),
    ],
    scenes: [
      { type: 'welcome', variant: 'puzzle', kicker: 'A puzzle for' },
      { type: 'puzzle' },
      { type: 'note', section: 'secret', title: 'Secret message unlocked', big: true },
      { type: 'gallery', variant: 'slides', skipFirst: true },
      { type: 'letter', variant: 'typewriter' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'You did it! 🧩', fx: 'confetti' },
    ],
    letterHint: 'The letter they read after solving the puzzle.',
    photoHint: 'The first photo becomes the puzzle. Add more to show after.',
    minPhotos: 1,
  },

  // ===================== festivals and more =====================
  {
    key: 'newyear', slug: 'new-year', group: 'festival', name: 'New Year', emoji: '🎆', badge: 'New',
    title: 'New Year digital gift',
    blurb: 'A clock ticking to midnight, a 10-second countdown, fireworks and golden confetti, a surprise box, your wishes and memories.',
    inside: ['Animated clock to midnight', '10→0 countdown', 'Fireworks and golden confetti', 'A New Year surprise box', 'Your wishes and a memory slideshow', 'Letter, voice and music'],
    music: 'celebration', fx: 'fireworks', lockLabel: 'Open at midnight on 1 January', lockNewYear: true,
    palettes: [
      P('Midnight gold', 'radial-gradient(circle at 50% 20%,#23285e 0%,#0b1026 60%,#05070f 100%)', '#fff', 'rgba(255,255,255,.75)', '#f5d58a', '#1b1440', DARK_CARD),
      P('Champagne', 'linear-gradient(170deg,#fff8e6 0%,#f3e3c3 100%)', '#3a2a10', '#7a6440', '#c9962b', '#fff', LIGHT_CARD),
      P('Neon', 'radial-gradient(circle at 50% 0%,#2a0a4a 0%,#07020f 75%)', '#fff', 'rgba(255,255,255,.75)', '#4ff0ff', '#07020f', DARK_CARD),
    ],
    sections: [
      S.text('surprise', 'What is in the surprise box', 'A plan, a promise, a confession…', 'Pack your bags: Goa, February 2027! ✈️'),
      S.list('wishes', 'Your wishes for them', 'One per line.', 'More chai dates with me\nThat trip to the mountains\nLess stress, more sleep'),
    ],
    scenes: [
      { type: 'welcome', variant: 'clock', kicker: 'A New Year gift for' },
      { type: 'countdown', from: 10 },
      { type: 'celebrate', line: 'Happy New Year', year: true, fx: 'fireworks' },
      { type: 'giftbox', section: 'surprise', title: 'Your New Year surprise' },
      { type: 'list', section: 'wishes', title: 'My wishes for you in {year}', sparkle: true },
      { type: 'gallery', variant: 'slides', title: '{lastYear}, in moments' },
      { type: 'letter', variant: 'typewriter' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: "Here's to {year}.", sub: 'Together.', fx: 'fireworks' },
    ],
    letterHint: 'What did this year mean with them? What are you looking forward to?',
    photoHint: 'Your favourite moments from this year.',
    minPhotos: 1,
  },
  {
    key: 'valentine', slug: 'valentines-day', group: 'festival', name: "Valentine's Day", emoji: '🌹',
    title: "Valentine's Day digital gift",
    blurb: 'A heart-shaped envelope, a rose that blooms, your love letter, photos, a love quiz and secret messages.',
    inside: ['Heart-shaped envelope', 'A rose that blooms for them', 'Romantic love letter', 'Couple photo gallery', 'Love quiz and secret messages', 'Floating hearts and music'],
    music: 'romantic', fx: 'hearts', lockLabel: 'Open at midnight on Valentine\'s Day',
    palettes: [
      P('Red rose', 'radial-gradient(circle at 50% 10%,#c2183f 0%,#6b0a22 60%,#2a030c 100%)', '#fff', 'rgba(255,225,232,.8)', '#ffd1dc', '#7a0a26', DARK_CARD),
      P('Pink love', 'linear-gradient(170deg,#ffd6e3 0%,#fff0f5 100%)', '#5a0d2b', '#9a5a6e', '#ff2e74', '#fff', LIGHT_CARD),
      P('Velvet', 'radial-gradient(circle at 50% 0%,#3a0820 0%,#0f0208 75%)', '#ffe9ef', 'rgba(255,220,230,.75)', '#ff4d6d', '#fff', DARK_CARD),
    ],
    sections: [
      S.quiz('Love quiz', 'Questions about the two of you.'),
      S.list('secrets', 'Secret love messages', 'Hidden in hearts.', 'You are my favourite notification\nStill crazy about you'),
    ],
    scenes: [
      { type: 'welcome', variant: 'heart', kicker: 'Happy Valentine\'s Day' },
      { type: 'rose' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'gallery', variant: 'polaroid', title: 'Us' },
      { type: 'quiz', section: 'quiz', title: 'Love quiz' },
      { type: 'secrets', section: 'secrets', title: 'Tap the hearts', icon: '❤️' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Be my Valentine, always.', fx: 'hearts' },
    ],
    letterHint: 'Your love letter.',
    photoHint: 'Photos of the two of you.',
    minPhotos: 1,
  },
  {
    key: 'christmas', slug: 'christmas', group: 'festival', name: 'Christmas', emoji: '🎄',
    title: 'Christmas digital gift',
    blurb: 'A Christmas tree that lights up, falling snow, Santa flying by, a gift to open, your wishes and a secret gift reveal.',
    inside: ['Animated tree that lights up', 'Falling snow', 'Santa surprise', 'Open the Christmas gift', 'Your wishes and a secret gift reveal', 'Jingle Bells music'],
    music: 'christmas', fx: 'snow', lockLabel: 'Open at midnight on Christmas',
    palettes: [
      P('Snowy night', 'radial-gradient(circle at 50% 0%,#12355b 0%,#061426 75%)', '#fff', 'rgba(255,255,255,.78)', '#ff5a5f', '#fff', DARK_CARD),
      P('Evergreen', 'radial-gradient(circle at 50% 0%,#14532d 0%,#05200f 75%)', '#fff', 'rgba(255,255,255,.78)', '#f5d58a', '#14532d', DARK_CARD),
      P('Candy cane', 'linear-gradient(170deg,#fff5f5 0%,#ffe1e1 100%)', '#5a0a0a', '#8a4a4a', '#d62828', '#fff', LIGHT_CARD),
    ],
    sections: [
      S.list('wishes', 'Christmas wishes', 'One per line.', 'Warm socks and warmer hugs\nCake, cake and more cake'),
      S.text('surprise', 'The secret gift', 'Revealed when they scratch the card.', 'Your real gift is waiting under the tree 🎁'),
    ],
    scenes: [
      { type: 'welcome', variant: 'tree', kicker: 'Merry Christmas' },
      { type: 'santa' },
      { type: 'giftbox', title: 'Open your Christmas gift', photoReveal: true },
      { type: 'list', section: 'wishes', title: 'My Christmas wishes for you', sparkle: true },
      { type: 'scratch', section: 'surprise', title: 'Scratch for a secret gift' },
      { type: 'gallery', variant: 'polaroid', title: 'This year' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Merry Christmas, {to}!', fx: 'snow' },
    ],
    letterHint: 'Your Christmas letter.',
    photoHint: 'Your favourite photos.',
    minPhotos: 1,
  },
  {
    key: 'mothersday', slug: 'mothers-day', group: 'festival', name: "Mother's Day", emoji: '🌷',
    title: "Mother's Day digital gift",
    blurb: 'Flowers that bloom for her, family photos, special memories, your thank-you letter, wishes and your voice.',
    inside: ["A Mother's Day welcome", 'Flowers that bloom', 'Family photo gallery', 'Special memories', 'Your thank-you letter and wishes', 'Your voice message'],
    music: 'lullaby', fx: 'petals', lockLabel: "Open at midnight on Mother's Day",
    palettes: [
      P('Blush garden', 'linear-gradient(170deg,#ffe8ef 0%,#fff7e8 100%)', '#5a1a2b', '#8a5a66', '#e85d8a', '#fff', LIGHT_CARD),
      P('Lavender', 'linear-gradient(170deg,#efe6ff 0%,#fff 100%)', '#33205a', '#6a5a8a', '#9b6bff', '#fff', LIGHT_CARD),
      P('Sunset', 'linear-gradient(170deg,#ffd9c2 0%,#ffeede 100%)', '#4a1f0a', '#7a4a2a', '#e8743b', '#fff', LIGHT_CARD),
    ],
    sections: [
      S.timeline('memories', 'Special memories with her', 'Things she did that you never forgot.', ['My first memory of you', 'The time you stayed up for me']),
      S.list('wishes', 'Heartfelt wishes', 'One per line.', 'Rest a little more\nLaugh a lot more'),
    ],
    scenes: [
      { type: 'welcome', variant: 'bloom', kicker: "Happy Mother's Day" },
      { type: 'gallery', variant: 'polaroid', title: 'Our family' },
      { type: 'timeline', section: 'memories', title: 'Special memories' },
      { type: 'letter', variant: 'handwritten', title: 'Thank you, Maa' },
      { type: 'list', section: 'wishes', title: 'My wishes for you', sparkle: true },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Love you, {to}.', sub: 'For everything.', fx: 'petals' },
    ],
    letterHint: 'Thank her for the things she never asked thanks for.',
    photoHint: 'Family photos, old and new.',
    minPhotos: 1,
  },
  {
    key: 'fathersday', slug: 'fathers-day', group: 'festival', name: "Father's Day", emoji: '👔',
    title: "Father's Day digital gift",
    blurb: 'Childhood memories, a family photo album, appreciation cards, your thank-you letter and voice.',
    inside: ["A Father's Day welcome", 'Childhood memories', 'Family photo album', 'Appreciation cards', 'Your thank-you letter and wishes', 'Your voice message'],
    music: 'golden', fx: 'confetti', lockLabel: "Open at midnight on Father's Day",
    palettes: [
      P('Navy & tan', 'linear-gradient(170deg,#1d2b45 0%,#0d1526 100%)', '#fff', 'rgba(255,255,255,.75)', '#e2b67a', '#1d2b45', DARK_CARD),
      P('Morning', 'linear-gradient(170deg,#e9f1ff 0%,#fff8ec 100%)', '#16243f', '#4a5a7a', '#2f6fdb', '#fff', LIGHT_CARD),
      P('Leather', 'linear-gradient(170deg,#3a2414 0%,#1a0f07 100%)', '#fff4e6', 'rgba(255,240,220,.75)', '#f0b35a', '#2a1608', DARK_CARD),
    ],
    sections: [
      S.timeline('memories', 'Childhood memories', 'The moments with Papa you still remember.', ['Learning to ride a cycle', 'Sunday mornings']),
      S.list('appreciation', 'Things I appreciate about you', 'Appreciation cards he flips.', 'You never missed a parents-teacher meeting\nYou fixed everything'),
      S.list('wishes', 'Special wishes', 'One per line.', 'More rest, less worry\nThat long holiday you deserve'),
    ],
    scenes: [
      { type: 'welcome', variant: 'dad', kicker: "Happy Father's Day" },
      { type: 'timeline', section: 'memories', title: 'Childhood memories' },
      { type: 'gallery', variant: 'flipbook', title: 'Family album' },
      { type: 'cards', section: 'appreciation', title: 'Thank you for…', label: 'Thank you' },
      { type: 'letter', variant: 'handwritten', title: 'Thank you, Papa' },
      { type: 'list', section: 'wishes', title: 'My wishes for you', sparkle: true },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'World\'s best dad.', sub: 'Love you, {to}.', fx: 'confetti' },
    ],
    letterHint: 'The things you never said to him out loud.',
    photoHint: 'Family photos, old and new.',
    minPhotos: 1,
  },
  {
    key: 'rakhi', slug: 'raksha-bandhan', group: 'festival', name: 'Raksha Bandhan', emoji: '🪢',
    title: 'Raksha Bandhan digital gift',
    blurb: 'A rakhi they tie with a swipe, brother-sister memories, a funny quiz, secret messages, your letter and a celebration.',
    inside: ['Animated rakhi to tie', 'Brother-sister memories', 'Funny quiz', 'Secret messages', 'Your letter and family photos', 'Marigold celebration'],
    music: 'celebration', fx: 'marigold', lockLabel: 'Open at midnight on Raksha Bandhan',
    palettes: [
      P('Marigold', 'linear-gradient(170deg,#ffe8b0 0%,#ffd1a1 100%)', '#4a1f00', '#7a4a1a', '#e8590c', '#fff', LIGHT_CARD),
      P('Royal red', 'radial-gradient(circle at 50% 0%,#8a1020 0%,#2a0308 75%)', '#fff', 'rgba(255,230,210,.8)', '#ffc857', '#5a0a10', DARK_CARD),
      P('Peacock', 'linear-gradient(170deg,#d7f5ef 0%,#e8e3ff 100%)', '#0c3b36', '#3d6b66', '#0b8a7a', '#fff', LIGHT_CARD),
    ],
    sections: [
      S.timeline('memories', 'Brother-sister memories', 'Fights, secrets and saves.', ['Our biggest fight', 'When you covered for me']),
      S.quiz('Funny sibling quiz', 'Who did what? Up to 6.'),
      S.list('secrets', 'Secret messages', 'Each one hides in a little box.', 'I told Mummy it was you\nYou are my favourite (do not tell)'),
    ],
    scenes: [
      { type: 'welcome', variant: 'rakhi', kicker: 'Happy Raksha Bandhan' },
      { type: 'timeline', section: 'memories', title: 'Our memories' },
      { type: 'quiz', section: 'quiz', title: 'Sibling quiz' },
      { type: 'secrets', section: 'secrets', title: 'Secret messages', icon: '🎁' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'gallery', variant: 'polaroid', title: 'Us, always' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Happy Raksha Bandhan!', sub: 'Forever your sibling.', fx: 'marigold' },
    ],
    letterHint: 'Your Rakhi letter to your brother or sister.',
    photoHint: 'Photos of you two, from childhood to now.',
    minPhotos: 1,
  },
  {
    key: 'friendshipday', slug: 'friendship-day', group: 'festival', name: 'Friendship Day', emoji: '🫶',
    title: 'Friendship Day digital gift',
    blurb: 'A friendship band, photo memories, a friendship quiz, secret notes, funny memories and a certificate.',
    inside: ['Friendship band welcome', 'Photo memories', 'Friendship quiz', 'Secret notes', 'Funny memories', 'Certificate and celebration'],
    music: 'playful', fx: 'confetti', lockLabel: 'Open at midnight on Friendship Day',
    palettes: [
      P('Rainbow', 'linear-gradient(160deg,#ffe0f0 0%,#fff3c4 50%,#d6f5ff 100%)', '#2a1a40', '#5a4b70', '#ff3d7f', '#fff', LIGHT_CARD),
      P('Teal pop', 'linear-gradient(160deg,#cffaf0 0%,#fef9c3 100%)', '#0d3b36', '#3d6b66', '#0ea5a0', '#fff', LIGHT_CARD),
      P('Party night', 'radial-gradient(circle at 50% 0%,#2e1065 0%,#0b0520 75%)', '#fff', 'rgba(255,255,255,.75)', '#facc15', '#2e1065', DARK_CARD),
    ],
    sections: [
      S.quiz('Friendship quiz', 'How well do they know you?'),
      S.list('secrets', 'Secret notes', 'Hidden in envelopes.', 'You are the sibling I chose\nThanks for every 3 am call'),
      S.list('funny', 'Funny memories', 'One per line.', 'The time we got lost in our own colony\nThat haircut'),
    ],
    scenes: [
      { type: 'welcome', variant: 'band', kicker: 'Happy Friendship Day' },
      { type: 'gallery', variant: 'funny', title: 'Photo memories' },
      { type: 'quiz', section: 'quiz', title: 'Friendship quiz' },
      { type: 'secrets', section: 'secrets', title: 'Secret notes', icon: '✉️' },
      { type: 'list', section: 'funny', title: 'Funny memories', sticky: true },
      { type: 'certificate', title: 'Certificate of Friendship' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'voice' }, { type: 'video' },
      { type: 'final', line: 'Happy Friendship Day!', sub: 'Thank you for being you.', fx: 'confetti' },
    ],
    letterHint: 'Tell your friend what they mean to you.',
    photoHint: 'Your best photos together.',
    minPhotos: 1,
  },
  {
    key: 'justbecause', slug: 'just-because', group: 'festival', name: 'Just Because', emoji: '🎁',
    title: 'Just Because digital gift',
    blurb: 'No occasion needed: a mystery box, a secret envelope, a scratch card, a surprise photo and a random surprise.',
    inside: ['Mystery gift box', 'Secret envelope', 'Scratch card', 'Surprise photo', 'Your letter and voice', 'A random surprise and hearts'],
    music: 'playful', fx: 'hearts',
    palettes: [
      P('Pastel', 'linear-gradient(160deg,#fde2f3 0%,#e0f2fe 100%)', '#2a1a40', '#5a4b70', '#ec4899', '#fff', LIGHT_CARD),
      P('Mystery', 'radial-gradient(circle at 50% 0%,#312e81 0%,#0b0a24 75%)', '#fff', 'rgba(255,255,255,.75)', '#a78bfa', '#1e1b4b', DARK_CARD),
      P('Peach', 'linear-gradient(160deg,#ffe4d6 0%,#fff7ed 100%)', '#4a1f0a', '#7a4a2a', '#f97316', '#fff', LIGHT_CARD),
    ],
    sections: [
      S.text('envelope', 'Message in the secret envelope', 'The first surprise.', 'No reason. I was just thinking about you.'),
      S.text('scratch', 'Message under the scratch card', 'Revealed when they scratch.', 'Coffee is on me this weekend ☕'),
      S.list('random', 'Random surprises', 'One is picked at random each time they tap.', 'You are doing great\nI am proud of you\nDrink water!'),
    ],
    scenes: [
      { type: 'welcome', variant: 'mystery', kicker: 'Just because…' },
      { type: 'note', section: 'envelope', title: 'A secret envelope', envelope: true },
      { type: 'scratch', section: 'scratch', title: 'Scratch the card' },
      { type: 'gallery', variant: 'slides', title: 'A surprise photo' },
      { type: 'letter', variant: 'handwritten' },
      { type: 'voice' }, { type: 'video' },
      { type: 'random', section: 'random', title: 'Tap for a random surprise' },
      { type: 'final', line: 'Just because I care.', fx: 'hearts' },
    ],
    letterHint: 'Whatever you have wanted to say.',
    photoHint: 'Photos that will make them smile.',
    minPhotos: 1,
  },
];

export const MOMENT_BY_SLUG = Object.fromEntries(MOMENTS.map((m) => [m.slug, m]));
export const MOMENT_BY_KEY = Object.fromEntries(MOMENTS.map((m) => [m.key, m]));
export const MOMENT_GROUPS = [
  ['occasion', 'Occasions'],
  ['festival', 'Festivals & more'],
];
