/*
 * The "easy hamper" on /build-your-hamper: gifts we can put in a hamper, shown
 * as icon cards (no product photos). The shopper ticks what they want, picks a
 * chocolate range and a budget, and the final mix, photos and price are agreed
 * on WhatsApp.
 */
// Same number as STORE_WHATSAPP in src/lib/momentApi.js (not imported: that file needs the browser).
const STORE_WHATSAPP = '917303757736';

export const WISH_GROUPS = [
  {
    slug: 'treats', title: 'Sweet treats', note: 'Chocolates, dry fruits, tea and more',
    items: [
      { id: 'chocolate', name: 'Chocolate Box', emoji: '🍫', chocolate: true },
      { id: 'dry-fruits', name: 'Dry Fruits Box', emoji: '🥜' },
      { id: 'cookies', name: 'Premium Cookies', emoji: '🍪' },
      { id: 'tea', name: 'Tea Gift Box', emoji: '🍵' },
      { id: 'coffee', name: 'Coffee Gift Box', emoji: '☕' },
    ],
  },
  {
    slug: 'personal', title: 'Personalised', note: 'With their photo or name. Send it on WhatsApp',
    items: [
      { id: 'photo-frame', name: 'Photo Frame', emoji: '🖼️', personal: true },
      { id: 'collage-frame', name: 'Collage Photo Frame', emoji: '🎞️', personal: true },
      { id: 'polaroids', name: 'Polaroid Photos', emoji: '📸', personal: true },
      { id: 'mug', name: 'Customised Mug', emoji: '☕', personal: true },
      { id: 'keychain', name: 'Photo Keychain', emoji: '🔑', personal: true },
      { id: 'plaque', name: 'Customised Acrylic Plaque', emoji: '💎', personal: true },
      { id: 'calendar', name: 'Personalised Calendar', emoji: '📅', personal: true },
      { id: 'memory-jar', name: 'Memory Jar', emoji: '🫙', personal: true },
    ],
  },
  {
    slug: 'flowers', title: 'Flowers & plants', note: 'Flowers that last',
    items: [
      { id: 'crochet-bouquet', name: 'Crochet Flower Bouquet', emoji: '💐' },
      { id: 'artificial-bouquet', name: 'Artificial Flower Bouquet', emoji: '🌸' },
      { id: 'plant', name: 'Mini Indoor Plant', emoji: '🪴' },
    ],
  },
  {
    slug: 'cosy', title: 'Lights & feel-good', note: 'Little things that make them smile',
    items: [
      { id: 'sunset-lamp', name: 'Sunset Lamp', emoji: '🌅' },
      { id: 'led-light', name: 'Mini LED Light', emoji: '💡' },
      { id: 'affirmation-cards', name: 'Affirmation Cards', emoji: '💌' },
      { id: 'puzzle', name: 'Mini Puzzle', emoji: '🧩' },
      { id: 'socks', name: 'Cute Socks', emoji: '🧦' },
      { id: 'nail-paint', name: 'Nail Paint', emoji: '💅' },
      { id: 'tattoos', name: 'Temporary Tattoos', emoji: '🦋' },
    ],
  },
  {
    slug: 'useful', title: 'Useful & stylish', note: 'Gifts they will use every day',
    items: [
      { id: 'watch', name: 'Watch', emoji: '⌚' },
      { id: 'wallet', name: 'Mini Wallet', emoji: '👛' },
      { id: 'tote', name: 'Tote Bag', emoji: '👜' },
      { id: 'shopping-tote', name: 'Shopping Tote Bag', emoji: '🛍️' },
      { id: 'earbuds-case', name: 'Earbuds Case', emoji: '🎧' },
      { id: 'passport-cover', name: 'Passport Cover', emoji: '🛂' },
      { id: 'travel-organiser', name: 'Travel Organiser', emoji: '🧳' },
      { id: 'jewellery-organiser', name: 'Jewellery Organiser', emoji: '💍' },
      { id: 'glasses-case', name: 'Reading Glasses Case', emoji: '👓' },
      { id: 'pen', name: 'Premium Pen', emoji: '🖋️' },
    ],
  },
  {
    slug: 'journals', title: 'Journals & diaries', note: 'For the ones who love to write',
    items: [
      { id: 'recipe-journal', name: 'Recipe Journal', emoji: '📖' },
      { id: 'prayer-diary', name: 'Prayer Diary', emoji: '🙏' },
    ],
  },
];

export const WISH_ITEMS = WISH_GROUPS.flatMap((g) => g.items);

/** Chocolate box sizes, by price. */
export const CHOCOLATE_RANGES = [100, 200, 300, 500, 750, 1000, 1500];

/** Ready ideas: one tap ticks these items. */
export const WISH_IDEAS = [
  { slug: 'her', label: 'For her', emoji: '👩', items: ['chocolate', 'crochet-bouquet', 'sunset-lamp', 'nail-paint', 'jewellery-organiser', 'affirmation-cards'], chocolate: 300 },
  { slug: 'him', label: 'For him', emoji: '👨', items: ['chocolate', 'watch', 'wallet', 'pen', 'coffee'], chocolate: 300 },
  { slug: 'parents', label: 'For parents', emoji: '👪', items: ['dry-fruits', 'tea', 'plant', 'photo-frame', 'calendar', 'glasses-case', 'prayer-diary'] },
  { slug: 'love', label: 'Love & memories', emoji: '❤️', items: ['chocolate', 'collage-frame', 'memory-jar', 'polaroids', 'keychain', 'led-light'], chocolate: 500 },
  { slug: 'friend', label: 'Best friend', emoji: '🤝', items: ['chocolate', 'polaroids', 'mug', 'socks', 'puzzle', 'tattoos', 'tote'], chocolate: 200 },
  { slug: 'travel', label: 'Travel lover', emoji: '✈️', items: ['passport-cover', 'travel-organiser', 'earbuds-case', 'shopping-tote', 'cookies'] },
];

export const BUDGETS = [500, 1000, 1500, 2000, 3000, 5000];

export const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** The WhatsApp message for a wish hamper. */
export function wishMessage({ picked = [], chocolate = 0, budget = 0, forWho = '', occasion = '', note = '' }) {
  const names = WISH_ITEMS.filter((i) => picked.includes(i.id)).map((i) => (
    i.chocolate && chocolate ? `${i.name} (around ${money(chocolate)})` : i.name
  ));
  const personal = WISH_ITEMS.some((i) => i.personal && picked.includes(i.id));
  const lines = ['Hi Preeti & You! I want a custom hamper 🎁', ''];
  if (budget) lines.push(`💰 My budget: ${money(budget)}`);
  if (occasion) lines.push(`🎉 Occasion: ${occasion}`);
  if (forWho) lines.push(`💝 For: ${forWho}`);
  lines.push('', 'I would like:');
  names.forEach((n) => lines.push(`• ${n}`));
  if (note.trim()) lines.push('', `📝 ${note.trim()}`);
  lines.push('', personal
    ? 'Please suggest the best hamper in my budget. I will send the photo/name for the personalised gifts here.'
    : 'Please suggest the best hamper in my budget and share photos.');
  return lines.join('\n');
}

export function wishWhatsappLink(input) {
  return `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(wishMessage(input))}`;
}
