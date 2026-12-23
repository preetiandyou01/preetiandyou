// Sample gifts for the free "Watch demo": made-up names, drawn sample photos, ready-made words.

const PHOTOS = [
  ['#ff9a9e', '#fecfef', '🌴', 'Goa trip'],
  ['#a18cd1', '#fbc2eb', '🤳', 'Our first selfie'],
  ['#fbc2eb', '#a6c1ee', '☕', 'Chai date'],
  ['#84fab0', '#8fd3f4', '🚗', 'Road trip'],
  ['#fccb90', '#d57eeb', '🎂', 'Birthday night'],
  ['#f6d365', '#fda085', '🪔', 'Festival lights'],
];

/** A sample photo drawn as SVG (works everywhere, no upload). */
function samplePhoto([c1, c2, emoji, caption]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750" viewBox="0 0 600 750">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="600" height="750" fill="url(#g)"/>
<circle cx="480" cy="140" r="90" fill="#fff" opacity=".25"/><circle cx="110" cy="620" r="140" fill="#fff" opacity=".18"/>
<text x="300" y="400" font-size="220" text-anchor="middle">${emoji}</text>
<text x="300" y="560" font-size="44" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">${caption}</text>
</svg>`;
  return { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, caption };
}

/** The painted (made-up) couple in the wedding invitation demo. */
const COUPLE = { url: '/images/wedding/rajasthani/couple.webp', caption: 'The day we said yes' };

const LETTERS = {
  love: 'I do not say it enough, so here it is in writing.\nYou make my ordinary days feel like festivals. Your laugh is my favourite sound, and every plan in my head has you in it.\nThank you for choosing me, every single day.',
  friend: 'I was going to send a meme, but you deserve more than that (just this once).\nThank you for every late-night call, every terrible joke and every time you showed up without being asked.\nLife is way better with you in it.',
  family: 'Some things are hard to say out loud, so I am writing them here.\nThank you for every sacrifice you never talked about, every prayer, every meal, every hug.\nEverything good in me started with you.',
  sorry: 'I have rewritten this many times.\nI was wrong, and I hurt you. You did not deserve that. I miss us, and I want to do better, not just say better.\nPlease read till the end.',
  wedding: 'With the blessings of our families, we warmly invite you to celebrate our wedding.\nYour presence will make our day complete.',
};
const LETTER_FOR = {
  girlfriend: 'love', anniversary: 'love', proposal: 'love', valentine: 'love', birthday: 'love', newyear: 'love', puzzle: 'love', justbecause: 'love', christmas: 'love',
  bestfriend: 'friend', friendshipday: 'friend', rakhi: 'family', mothersday: 'family', fathersday: 'family', apology: 'sorry', wedding: 'wedding',
};
const NAMES = {
  mothersday: ['Maa', 'Riya'], fathersday: ['Papa', 'Aman'], rakhi: ['Bhaiya', 'Riya'], bestfriend: ['Sana', 'Riya'], friendshipday: ['Sana', 'Riya'], wedding: ['Priya Sharma', 'Rahul Mehra'],
};

/** A complete sample gift for one occasion. */
export function demoGift(def) {
  const [toName, fromName] = NAMES[def.key] || ['Riya', 'Aman'];
  const gift = {
    code: '', occasion: def.key, toName, fromName,
    letter: LETTERS[LETTER_FOR[def.key] || 'love'],
    photos: def.invite ? [COUPLE, ...PHOTOS.slice(1).map(samplePhoto)] : PHOTOS.map(samplePhoto),
    sections: {}, style: def.invite ? { theme: 'royal-elegance', font: 'serif' } : {}, question: def.question?.default || '',
    date: def.date ? (def.date.future ? '2027-02-14' : '2021-02-14') : '', age: def.age ? 25 : null,
    voice: null, video: null, finalLine: '',
  };
  if (def.invite) {
    gift.invite = { time: '19:30', venue: 'The Grand Lotus Banquet', address: 'Sector 18, Noida', map: '', hashtag: '', ganesh: true, tradition: 'hindu', lang: 'en', askFood: true, contacts: [] };
    gift.sections = {
      family1: 'Daughter of Mrs. & Mr. Anil Sharma', family2: 'Son of Mrs. & Mr. Vikas Mehra',
      events: [
        { id: 'e1', date: '2027-02-12', time: '11:00', title: 'Haldi', text: "At the bride's home" },
        { id: 'e2', date: '2027-02-13', time: '18:00', title: 'Mehendi & Sangeet', text: 'Lotus Lawns' },
        { id: 'e3', date: '2027-02-14', time: '19:30', title: 'Wedding ceremony', text: 'The Grand Lotus Banquet' },
      ],
      dress: 'Women: pastel lehengas · Men: sherwani or suit',
    };
  }
  return gift;
}
