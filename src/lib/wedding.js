// Wedding invitations: traditions, the words on the invitation (English / Hindi), event dates,
// the guest list and RSVP sums. Shared by the website and the server, so no browser code here.

/** The blessing at the top, the plaque over the palace door, and the usual functions. */
export const TRADITIONS = [
  { id: 'hindu', name: 'Hindu', blessing: '॥ श्री गणेशाय नमः ॥', plaque: '॥ शुभ विवाह ॥', diyas: true, events: ['Haldi', 'Mehendi', 'Sangeet', 'Wedding ceremony', 'Reception'] },
  { id: 'muslim', name: 'Muslim', blessing: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ', plaque: 'Nikah', rtl: true, events: ['Mehendi', 'Nikah', 'Walima'] },
  { id: 'sikh', name: 'Sikh', blessing: 'ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ', plaque: 'Anand Karaj', diyas: true, events: ['Mehendi', 'Jaago', 'Anand Karaj', 'Reception'] },
  { id: 'christian', name: 'Christian', blessing: 'With the grace of God', plaque: 'Holy Matrimony', events: ['Roce / Mehendi', 'Church ceremony', 'Reception'] },
  { id: 'modern', name: 'Modern / other', blessing: '', plaque: 'The Wedding', events: ['Cocktail evening', 'Wedding ceremony', 'Reception'] },
];
/** Usual function names in Hindi, for invitations in Hindi. */
const EVENT_HI = {
  Haldi: 'हल्दी', Mehendi: 'मेहंदी', Sangeet: 'संगीत', 'Wedding ceremony': 'शुभ विवाह', Reception: 'स्वागत समारोह', Nikah: 'निकाह', Walima: 'वलीमा',
  Jaago: 'जागो', 'Anand Karaj': 'आनंद कारज', 'Roce / Mehendi': 'रोस / मेहंदी', 'Church ceremony': 'चर्च समारोह', 'Cocktail evening': 'कॉकटेल शाम',
};
const EVENT_EN = Object.fromEntries(Object.entries(EVENT_HI).map(([en, hi]) => [hi, en]));
/** A usual function name in the invitation's language. Names they typed themselves stay as they are. */
export const eventTitle = (title, lang) => (lang === 'hi' ? EVENT_HI[title] : EVENT_EN[title]) || title;

/** Our picture for a function (public/images/wedding), from its name; the wedding picture of their tradition otherwise. */
const EVENT_ART = [
  ['haldi', /haldi|हल्दी|pithi|maiyan|मायरा/i],
  ['mehendi', /mehe?ndi|henna|roce|मेहंदी|मेहँदी|मेंहदी/i],
  ['sangeet', /sangeet|jaago|cocktail|dj|dance|संगीत|जागो|कॉकटेल/i],
  ['reception', /reception|walima|valima|dinner|party|स्वागत|रिसेप्शन|वलीमा/i],
  ['palace', /nikk?ah|निकाह/i],
  ['gurdwara', /anand|gurdwara|आनंद कारज/i],
  ['church', /church|matrimony|mass|चर्च/i],
];
const TRADITION_ART = { muslim: 'palace', sikh: 'gurdwara', christian: 'church', modern: 'reception' };
export function eventArt(title, tradition) {
  const hit = EVENT_ART.find(([, re]) => re.test(String(title || '')))?.[0];
  if (hit) return hit;
  return /wedding|vivah|shaadi|phera|ceremony|विवाह|शादी|फेरे/i.test(String(title || '')) ? TRADITION_ART[tradition] || 'wedding' : '';
}

/** The first letter of a name, with its vowel signs ("प्रि" for प्रिया). */
export function initialOf(name) {
  const s = String(name || '').trim();
  if (typeof Intl !== 'undefined' && Intl.Segmenter) return [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(s)][0]?.segment || '';
  return /^[\p{L}][\p{M}]*/u.exec(s)?.[0] || '';
}

export const TRADITION_BY_ID = Object.fromEntries(TRADITIONS.map((t) => [t.id, t]));
/** Invitations made before traditions were added are Hindu ones. */
export const traditionOf = (invite) => TRADITION_BY_ID[invite?.tradition] || TRADITIONS[0];

/** Our picture for a function on the Rajasthani card. It has no church, gurdwara or nikah picture, so those get the fort. */
export function rajasthaniArt(title, tradition) {
  const art = eventArt(title, tradition);
  return ['palace', 'gurdwara', 'church'].includes(art) ? 'venue' : art;
}

/** The designs to choose from. The one they pick is kept as the gift's theme. */
export const CARD_COLOURS = [
  { id: 'rajasthani', name: 'Rajasthani haveli', theme: 'rajasthani', thumb: '/images/wedding/rajasthani/cover.webp', opens: 'Carved haveli doors swing in, and they walk through to a pink palace.' },
  // Two painted slides (closed, then open); every page after them is the design's own texture.
  { id: 'moti', slides: 'flap', name: 'Moti envelope', theme: 'moti-lifafa', opens: 'The pearl-edged flap lifts on a misty lotus garden.' },
  { id: 'deep', slides: 'lamp', name: 'Deep Mahal', theme: 'deep-mahal', opens: 'They light the lamp, and a thousand mirrors glow.' },
  { id: 'neel', slides: 'doors', name: 'Neel Mahal', theme: 'neel-mahal', opens: 'Indigo and brass doors swing open on a lake at dusk.' },
  { id: 'chandni', slides: 'doors', name: 'Chandni courtyard', theme: 'chandni-courtyard', opens: 'Silver doors open on a marble courtyard under the full moon.' },
  { id: 'makhmal', slides: 'parda', name: 'Velvet garden', theme: 'velvet-garden', opens: 'Red velvet parts on a flower swing at golden hour.' },
  { id: 'mandap', slides: 'cloth', name: 'Antarpat mandap', theme: 'antarpat-mandap', opens: 'The silk antarpat drops, and the mandap is waiting.' },
];
/** No longer offered, but invitations already sent in them must keep opening as they were. */
const OLD_CARDS = [
  { id: 'maroon', name: 'Royal maroon', theme: 'royal-elegance' },
  { id: 'emerald', name: 'Emerald', theme: 'the-royal-affair' },
  { id: 'blue', name: 'Midnight blue', theme: 'crown-and-grace' },
  { id: 'plum', name: 'Plum', theme: 'imperial-dreams' },
];
export const NEW_CARD = CARD_COLOURS[0].theme; // what a new invitation starts in
/** An offered design, or the starting one for old links and drafts. */
export const offeredCard = (theme) => (CARD_COLOURS.some((c) => c.theme === theme) ? theme : NEW_CARD);
/** A picture of a two-slide design: closed, open or tex. */
export const slideArt = (id, name) => `/images/wedding/six/${id}-${name}.webp`;
export const cardSlides = (id) => CARD_COLOURS.find((c) => c.id === id)?.slides || '';
export const cardThumb = (c) => c.thumb || (c.slides && slideArt(c.id, 'open')) || `/images/wedding/panel-${c.id}.webp`;
export const isCardTheme = (theme) => [...CARD_COLOURS, ...OLD_CARDS].some((c) => c.theme === theme);
/** The design an invitation is shown in. Any other theme gives the maroon card, as it always has. */
export const cardColour = (style) => ([...CARD_COLOURS, ...OLD_CARDS].find((c) => c.theme === style?.theme) || OLD_CARDS[0]).id;

export const INVITE_LANGS = [{ id: 'en', name: 'English' }, { id: 'hi', name: 'हिन्दी' }];
export const FOODS = ['veg', 'nonveg', 'jain'];

export const INVITE_TEXT = {
  en: {
    weds: 'weds', tag: 'Weds', dear: 'Dear {name}', tap: 'Tap to open', tapLamp: 'Tap to light the lamp', title: ['Wedding', 'Invitation'], scroll: 'Scroll to open ↓', kicker: "We're getting married",
    save: 'Save the date', scratch: 'Scratch me', scratchHint: 'Scratch the gold to see the date', invited: "You're invited!",
    counting: 'Counting down to forever', today: 'Today is the day! 🎉', units: ['Days', 'Hours', 'Minutes', 'Seconds'],
    moments: 'Our moments', events: 'Celebrations', venue: 'Venue', maps: 'Open in Maps', calendar: 'Add to calendar',
    dress: 'Dress code', travel: 'Travel and stay', gifts: 'Gifts', contact: 'Need help? Call the family',
    join: 'Will you join us?', name: 'Your name', yes: "Yes, I'll be there", no: "Sorry, I can't make it", count: 'How many of you?',
    which: 'Which functions will you attend?', food: 'Food', foods: { veg: 'Veg', nonveg: 'Non-veg', jain: 'Jain' },
    message: 'A message for the couple (optional)', send: 'Send my reply', change: 'Change my reply', sending: 'Sending…',
    needName: 'Please enter your name.', needAnswer: 'Please tell us if you will come.', needEvent: 'Please pick at least one function.',
    thanksYes: 'Thank you! We cannot wait to see you.', thanksNo: 'Thank you for letting us know. You will be missed.',
    replied: 'You have already replied. You can change it here.',
    end: 'We cannot wait to celebrate with you!', card: 'Save the invitation card', making: 'Making it…',
  },
  hi: {
    weds: 'संग', tag: 'संग', dear: 'आदरणीय {name} जी', tap: 'खोलने के लिए छुएँ', tapLamp: 'दीया जलाने के लिए छुएँ', title: ['शुभ विवाह', 'निमंत्रण'], scroll: 'नीचे देखें ↓', kicker: 'आप सादर आमंत्रित हैं',
    save: 'शुभ तिथि', scratch: 'यहाँ खुरचें', scratchHint: 'तारीख देखने के लिए सुनहरी परत खुरचें', invited: 'आप आमंत्रित हैं!',
    counting: 'शुभ घड़ी में अब बस', today: 'आज वह शुभ दिन है! 🎉', units: ['दिन', 'घंटे', 'मिनट', 'सेकंड'],
    moments: 'हमारे कुछ पल', events: 'मांगलिक कार्यक्रम', venue: 'विवाह स्थल', maps: 'मैप में देखें', calendar: 'कैलेंडर में जोड़ें',
    dress: 'पोशाक', travel: 'यात्रा और ठहरना', gifts: 'उपहार', contact: 'सहायता के लिए संपर्क करें',
    join: 'क्या आप पधारेंगे?', name: 'आपका नाम', yes: 'जी हाँ, हम आएँगे', no: 'क्षमा करें, नहीं आ पाएँगे', count: 'आप कितने लोग आएँगे?',
    which: 'आप किन कार्यक्रमों में आएँगे?', food: 'भोजन', foods: { veg: 'शाकाहारी', nonveg: 'मांसाहारी', jain: 'जैन' },
    message: 'वर-वधू के लिए संदेश (वैकल्पिक)', send: 'उत्तर भेजें', change: 'उत्तर बदलें', sending: 'भेज रहे हैं…',
    needName: 'कृपया अपना नाम लिखें।', needAnswer: 'कृपया बताएँ कि आप आएँगे या नहीं।', needEvent: 'कृपया कम से कम एक कार्यक्रम चुनें।',
    thanksYes: 'धन्यवाद! हमें आपका इंतज़ार रहेगा।', thanksNo: 'बताने के लिए धन्यवाद। आपकी कमी खलेगी।',
    replied: 'आपका उत्तर मिल चुका है। आप उसे यहाँ बदल सकते हैं।',
    end: 'आपके आगमन की प्रतीक्षा में!', card: 'निमंत्रण कार्ड सेव करें', making: 'बन रहा है…',
  },
};
export const inviteText = (invite) => INVITE_TEXT[invite?.lang] || INVITE_TEXT.en;
const locale = (lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN');

/** yyyy-mm-dd + hh:mm in India -> Date, or null. */
export function istDate(day, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) return null;
  const d = new Date(`${day}T${time || '10:00'}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}
export function clockText(time, lang = 'en') {
  if (!/^\d{2}:\d{2}$/.test(String(time || ''))) return '';
  const [h, m] = time.split(':').map(Number);
  const t = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`;
  if (lang !== 'hi') return `${t} ${h < 12 ? 'AM' : 'PM'}`;
  const part = h < 4 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात';
  return `${part} ${t} बजे`;
}
export const longDay = (d, lang = 'en') => d.toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
/** "Fri, 12 Feb · 4:00 PM". Events saved before dates were split keep their own words. */
export function eventWhen(e, lang = 'en') {
  const d = istDate(e?.date, e?.time);
  if (!d) return e?.when || '';
  return [d.toLocaleDateString(locale(lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }), clockText(e.time, lang)].filter(Boolean).join(' · ');
}

// ---- how long the link works ----
const DAY = 24 * 3600_000;
export const AFTER_WEDDING_DAYS = 30;
/** At least the normal days, and always until a month after the wedding (at most 800 days from paying). */
export function inviteExpiry(paidAt, weddingDay, liveDays) {
  const paid = new Date(paidAt).getTime();
  const wedding = istDate(weddingDay)?.getTime() || 0;
  return new Date(Math.max(paid + liveDays * DAY, Math.min(wedding + AFTER_WEDDING_DAYS * DAY, paid + 800 * DAY)));
}

// ---- guest list ----
export const MAX_GUESTS = 300;
/** A WhatsApp number with its country code, digits only. 10-digit numbers are Indian. '' if it is not a phone number. */
export function guestPhone(value) {
  const raw = String(value || '').trim();
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') || raw.startsWith('00')) {
    if (raw.startsWith('00')) digits = digits.slice(2);
    return digits.length >= 8 && digits.length <= 15 ? digits : '';
  }
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : '';
}
/** Pasted lines ("Sharma family, 98765 43210", or two columns from a sheet) -> [{ name, phone, badPhone }]. */
export function parseGuestLines(text) {
  return String(text || '').split(/\r?\n/).map((line) => {
    const found = /\+?\d[\d\s()-]{6,}\d/.exec(line);
    const name = (found ? line.replace(found[0], ' ') : line).replace(/[\t,;|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:-]+|[\s:-]+$/g, '').slice(0, 60);
    const phone = found ? guestPhone(found[0]) : '';
    return { name, phone, badPhone: Boolean(found && !phone) };
  }).filter((g) => g.name);
}

/** The days to celebrate: "14 February 2027", "12-14 February 2027" or "30 June - 2 July 2027".
 * A guest invited to only some functions gets only those days (never the private ones). `all: false`: the wedding day alone. */
export function inviteDays({ gift, only = [], all = true }) {
  const lang = gift.invite?.lang;
  const events = gift.sections?.events || [];
  const theirs = only.length ? events.filter((e) => only.includes(e.id)) : events;
  const dates = (all ? theirs.map((e) => e.date) : []).concat(only.length || !gift.date ? [] : [gift.date]).filter((d) => istDate(d)).sort();
  if (!dates.length) return '';
  const part = (day, opts) => istDate(day).toLocaleDateString(locale(lang), { ...opts, timeZone: 'Asia/Kolkata' });
  const [first, last] = [dates[0], dates.at(-1)];
  const end = part(last, { day: 'numeric', month: 'long', year: 'numeric' });
  if (first === last) return end;
  if (first.slice(0, 7) === last.slice(0, 7)) return `${part(first, { day: 'numeric' })}-${end}`;
  return `${part(first, { day: 'numeric', month: 'long', ...(first.slice(0, 4) !== last.slice(0, 4) && { year: 'numeric' }) })} - ${end}`;
}
/** The picture under a shared link. The old designs borrow the red velvet one. */
export const inviteShareImage = (id) => `/images/wedding/og/${CARD_COLOURS.some((c) => c.id === id) ? id : 'makhmal'}.jpg`;

/** The WhatsApp message with the invitation link. `only`: the ids of the functions this guest is invited to. */
export function guestMessage({ gift, name, url, remind = false, only = [] }) {
  const couple = `*${gift.toName} & ${gift.fromName}*`;
  const hi = gift.invite?.lang === 'hi';
  const days = inviteDays({ gift, only });
  const venue = only.length ? '' : gift.invite?.venue; // another function may be somewhere else
  if (remind) {
    return (hi
      ? [name ? `आदरणीय ${name} जी,` : 'नमस्कार,', `${couple} के विवाह में आप आ रहे हैं या नहीं, कृपया निमंत्रण खोलकर बता दें 🙏`, `निमंत्रण यहाँ खोलें:\n${url}`]
      : [name ? `Dear ${name},` : 'Hello,', `A gentle reminder: will you be joining us for the wedding of ${couple}? Please reply on your invitation 🙏`, `Open your invitation:\n${url}`]).join('\n\n');
  }
  const facts = [days && `📅 ${hi ? 'शुभ तिथि' : 'Date'}: *${days}*`, venue && `📍 ${hi ? 'विवाह स्थल' : 'Venue'}: ${venue}`].filter(Boolean).join('\n');
  return (hi
    ? [name ? `आदरणीय ${name} जी,` : 'नमस्कार 🙏', `${couple} के शुभ विवाह के मंगल अवसर पर हमारा परिवार आपको सपरिवार सादर आमंत्रित करता है 💍`, facts, `सभी कार्यक्रम देखने और अपना उत्तर देने के लिए निमंत्रण खोलें:\n${url}`, 'आपकी उपस्थिति और आशीर्वाद ही हमारे लिए सबसे बड़ा उपहार है।']
    : [name ? `Dear ${name},` : 'Hello 🙏', `With joy in our hearts, our families invite you to the wedding of ${couple} 💍`, facts, `Open your invitation to see every celebration and send us your reply:\n${url}`, 'Your presence and your blessings will make our day complete.']
  ).filter(Boolean).join('\n\n');
}

// ---- RSVP sums ----
export function rsvpStats({ guests = [], rsvps = [], events = [] }) {
  const yes = rsvps.filter((r) => r.attending === 'yes');
  const people = (list) => list.reduce((n, r) => n + (r.guests || 1), 0);
  const answered = new Set(rsvps.map((r) => r.guest).filter(Boolean));
  return {
    invited: guests.length,
    sent: guests.filter((g) => g.sentAt).length,
    waiting: guests.filter((g) => !answered.has(g.id)).length,
    replies: rsvps.length,
    yes: yes.length,
    no: rsvps.length - yes.length,
    people: people(yes),
    // A reply without picked functions (older replies) counts for all of them.
    events: events.map((e) => ({ id: e.id, title: e.title, people: people(yes.filter((r) => !r.events?.length || r.events.includes(e.id))) })),
    foods: FOODS.map((f) => ({ id: f, people: people(yes.filter((r) => r.food === f)) })).filter((f) => f.people),
  };
}

/** A cell for a spreadsheet. A leading = + - @ would run as a formula, so it is quoted. */
const cell = (v) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
export function guestCsv({ guests = [], rsvps = [], events = [] }) {
  const title = Object.fromEntries(events.map((e) => [e.id, e.title]));
  const names = (ids) => (ids || []).map((id) => title[id]).filter(Boolean).join(', ');
  const byGuest = new Map(rsvps.filter((r) => r.guest).map((r) => [r.guest, r]));
  const row = (g, r) => [
    g?.name || r?.name, g?.phone || '', g ? names(g.events) || 'All' : '', g?.sentAt ? 'Yes' : 'No',
    r ? (r.attending === 'yes' ? 'Coming' : 'Not coming') : 'No reply', r?.attending === 'yes' ? r.guests : '',
    r?.attending === 'yes' ? names(r.events) || 'All' : '', r?.food || '', r?.message || '',
  ];
  const known = new Set(guests.map((g) => g.id));
  const rows = [
    ['Name', 'WhatsApp', 'Invited to', 'Invitation sent', 'Reply', 'People', 'Attending', 'Food', 'Message'],
    ...guests.map((g) => row(g, byGuest.get(g.id))),
    ...rsvps.filter((r) => !known.has(r.guest)).map((r) => row(null, r)),
  ];
  return `\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`;
}
