// Digital gifts ("moments"): a gift the sender builds on their phone and sends as one link.
// Shared by the menu, the builder, the gift page and the server (server/admin/moments.js),
// so it holds data only (no JSX).

export const MOMENT_PRICE = 199;
export const MOMENT_LIVE_DAYS = 90;
export const MOMENT_MAX_PHOTOS = 8;

/** Next 1 January, midnight India time, as an ISO string (used by the New Year gift). */
export function nextNewYear(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const year = ist.getUTCFullYear() + 1;
  return { year, opensAt: new Date(Date.UTC(year, 0, 1) - 5.5 * 3600_000).toISOString() };
}

// Each field the builder can show. `items` is a list (one per line), `question` a short line,
// `date` a day, `age` a number, `lock` an "opens at" time.
export const MOMENTS = [
  {
    key: 'newyear',
    slug: 'new-year',
    name: 'New Year',
    emoji: '🎆',
    badge: 'New',
    title: 'New Year digital gift',
    blurb: 'A countdown to midnight, fireworks, your year in photos and wishes for the next one.',
    inside: ['A 10-second countdown and fireworks', 'Your year in photos', 'Your wishes for their new year', 'Your letter'],
    fields: {
      items: { label: 'Your wishes for them this year', hint: 'One wish per line, up to 6.', max: 6, placeholder: 'More chai dates with me\nThat trip to the mountains\nLess stress, more sleep' },
      lock: { label: 'Open at midnight on 1 January', hint: 'If they open the link early, they see a countdown to midnight.' },
    },
    letterHint: 'What did this year mean with them? What are you looking forward to?',
    photoHint: 'Your favourite moments from this year (up to 8).',
    minPhotos: 1,
  },
  {
    key: 'birthday',
    slug: 'birthday',
    name: 'Birthday',
    emoji: '🎂',
    title: 'Birthday digital gift',
    blurb: 'A gift box to open, a cake to blow out, your photos and your letter.',
    inside: ['A gift box with a bow to pull', 'A cake: they blow out the candles', 'Your photos', 'Your letter'],
    fields: {
      age: { label: 'Age they are turning (optional)', hint: 'Shown on the cake. Leave empty to keep it a secret.' },
      lock: { label: 'Open at midnight on their birthday', hint: 'Pick the day. If they open early, they see a countdown.', date: true },
    },
    letterHint: 'Your birthday wishes, a memory, why they matter to you.',
    photoHint: 'Photos of them, or of the two of you (up to 8).',
    minPhotos: 1,
  },
  {
    key: 'girlfriend',
    slug: 'girlfriend',
    name: 'Girlfriend',
    emoji: '💗',
    title: 'Digital gift for your girlfriend',
    blurb: 'An envelope sealed with a heart and a deck of reasons you love her, one card at a time.',
    inside: ['A sealed love letter to open', 'Cards: reasons you love her', 'Your photos together', 'Your letter'],
    fields: {
      items: { label: 'Reasons you love her', hint: 'One reason per line, up to 10.', max: 10, placeholder: 'The way you laugh at my bad jokes\nYou remember every little thing\nYour good-morning texts' },
    },
    letterHint: 'Tell her what you do not say often enough.',
    photoHint: 'Photos of the two of you (up to 8).',
    minPhotos: 1,
  },
  {
    key: 'bestfriend',
    slug: 'best-friend',
    name: 'Best friend',
    emoji: '🤝',
    title: 'Digital gift for your best friend',
    blurb: 'An official Best Friend card, a wall of your memories and inside jokes, and your letter.',
    inside: ['An official Best Friend ID card', 'Your memories and inside jokes', 'Your photos', 'Your letter'],
    fields: {
      date: { label: 'Friends since (optional)' },
      items: { label: 'Memories and inside jokes', hint: 'One per line, up to 8.', max: 8, placeholder: 'Maggi at 2 am before exams\nThat one trip to Goa\n"Bas 5 minute aur"' },
    },
    letterHint: 'Thank them, roast them a little, tell them what they mean to you.',
    photoHint: 'Your best photos together (up to 8).',
    minPhotos: 1,
  },
  {
    key: 'anniversary',
    slug: 'anniversary',
    name: 'Anniversary',
    emoji: '💍',
    title: 'Anniversary digital gift',
    blurb: 'A live count of your days together and your story as a timeline in gold.',
    inside: ['Days together, counted live', 'Your story as a timeline', 'Your photos', 'Your letter'],
    fields: {
      date: { label: 'Together since', required: true },
      items: { label: 'Your timeline', hint: 'One moment per line, like "June 2021 – First date". Up to 8.', max: 8, placeholder: 'June 2021 – Our first coffee\nDec 2022 – First trip together\nFeb 2024 – We got married' },
    },
    letterHint: 'What has your time together meant? What comes next?',
    photoHint: 'Photos from across your years (up to 8).',
    minPhotos: 1,
  },
  {
    key: 'proposal',
    slug: 'proposal',
    name: 'Proposal',
    emoji: '💌',
    title: 'Proposal digital gift',
    blurb: 'Your photos and letter, then your question with a Yes button. We tell you their answer.',
    inside: ['A slow, starry opening', 'Your photos', 'Your letter', 'Your question with a Yes button'],
    fields: {
      question: { label: 'Your question', default: 'Will you be mine?' },
    },
    letterHint: 'Say how you feel. The question comes right after your letter.',
    photoHint: 'Photos of the two of you, or of them (up to 8).',
    minPhotos: 0,
    answers: [['yes', 'Yes! 💗'], ['think', 'Let me think']],
  },
  {
    key: 'apology',
    slug: 'apology',
    name: 'Apology',
    emoji: '🌧️',
    title: 'Apology digital gift',
    blurb: 'Clear the rain cloud, read your sorry in your words, and answer one question.',
    inside: ['A rain cloud they clear away', 'Your sorry, in your words', 'Your photos', 'One question at the end'],
    fields: {
      question: { label: 'Your question', default: 'Will you forgive me?' },
    },
    letterHint: 'Say sorry plainly. What happened, how you feel, what you will do differently.',
    photoHint: 'Happier photos of the two of you (optional, up to 8).',
    minPhotos: 0,
    answers: [['yes', 'Yes, I forgive you'], ['time', 'I need some time']],
  },
  {
    key: 'puzzle',
    slug: 'photo-puzzle',
    name: 'Photo puzzle',
    emoji: '🧩',
    title: 'Photo puzzle digital gift',
    blurb: 'Your photo, scrambled. They swap the pieces back to unlock your note.',
    inside: ['Your photo as a 3×3 puzzle', 'They swap tiles to solve it', 'Your note unlocks at the end'],
    fields: {},
    letterHint: 'The note they unlock when the puzzle is solved.',
    photoHint: 'The first photo becomes the puzzle. Add more to show after (up to 8).',
    minPhotos: 1,
  },
];

export const MOMENT_BY_SLUG = Object.fromEntries(MOMENTS.map((m) => [m.slug, m]));
export const MOMENT_BY_KEY = Object.fromEntries(MOMENTS.map((m) => [m.key, m]));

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
