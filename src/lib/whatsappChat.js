/*
 * The floating WhatsApp button: what it says depends on the page.
 * Every message starts with "GIFT" so the WhatsApp quick reply still works.
 */
export const CHAT_NUMBER = '917303757736';
const SITE = 'https://www.preetiandyou.com';

const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

// Pages with a fixed message: [path start, bubble line, message].
const PAGES = [
  ['/build-your-hamper', 'Want a hamper in your budget?', 'I want a custom hamper. Can you help me make one in my budget?'],
  ['/collections/photo-frames', 'Need help picking a frame?', 'I want a personalised photo frame. Can you help me choose?'],
  ['/collections/gift-hampers', 'Want a hamper made for you?', 'I want a gift hamper. Can you suggest one?'],
  ['/digital-gifts/wedding-invitation', 'Making a wedding invitation? Ask us.', 'I have a question about the digital wedding invitation.'],
  ['/digital-gifts', 'Making a digital gift? Ask us.', 'I have a question about a digital gift.'],
  ['/cart', 'Need help with your order?', null],
  ['/checkout', 'Stuck at checkout? We can help.', null],
  ['/creators', 'Questions about the creator program?', 'I have a question about the creator program.'],
  ['/corporate', 'Ordering for a team?', 'I want corporate / bulk gifts. Can you share options?'],
  ['/track-order', 'Want to know where your order is?', 'I want to know the status of my order.'],
];

/**
 * The bubble line and WhatsApp message for a page.
 * @param {{ pathname: string, product?: object, title?: string, cartCount?: number }} page
 */
export function chatFor({ pathname = '/', product = null, title = '', cartCount = 0 }) {
  if (product?.title) {
    return {
      bubble: 'Want this personalised? Ask us here.',
      message: `I like the *${product.title}* (${money(product.price)}). Can you personalise it for me?\n${SITE}/products/${product.handle}`,
    };
  }
  const page = PAGES.find(([start]) => pathname === start || pathname.startsWith(`${start}/`));
  if (page) {
    const [, bubble, message] = page;
    if (message) return { bubble, message };
    return { bubble, message: cartCount ? `I have ${cartCount} ${cartCount === 1 ? 'item' : 'items'} in my bag and need help with my order.` : 'I need help with my order.' };
  }
  const name = title.split('|')[0].replace(/\s*[–-]\s*(Free Delivery|Preeti).*$/i, '').trim();
  if (/^\/(gifts|collections|guides)\//.test(pathname) && name) {
    return { bubble: 'Not sure what to pick? Ask us.', message: `I am looking at *${name}*. Can you suggest a gift?` };
  }
  return { bubble: 'Hi! 👋 Want a gift made with your photos?', message: 'Hi Preeti & You! I want to make a personalised gift.' };
}

export function chatLink(page) {
  return `https://wa.me/${CHAT_NUMBER}?text=${encodeURIComponent(`GIFT 🎁 ${chatFor(page).message}`)}`;
}
