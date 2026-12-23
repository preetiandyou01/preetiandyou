// What WhatsApp, Facebook and other apps read to draw the card under a shared /m/CODE link.
// Only those apps are sent here (see vercel.json); people get the normal page.
import { MOMENT_BY_KEY } from '../../src/data/moments.js';
import { cardColour, inviteDays, inviteShareImage } from '../../src/lib/wedding.js';

const SITE = 'https://www.preetiandyou.com';
const PLAIN = {
  title: 'Preeti & You: a surprise is waiting for you 💝',
  description: 'Tap the link to open it.',
  image: '/images/brand/og-image.png',
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The card's words and picture. Names show only on a paid, open wedding invitation without a password. */
export function shareCard(view) {
  const gift = view?.gift;
  if (view?.state !== 'live' || !gift || !MOMENT_BY_KEY[gift.occasion]?.invite) return PLAIN;
  const hi = gift.invite?.lang === 'hi';
  const couple = `${gift.toName} & ${gift.fromName}`;
  return {
    title: hi ? `${couple} | शुभ विवाह निमंत्रण` : `${couple} | Wedding Invitation`,
    description: [inviteDays({ gift, all: false }), hi ? 'आप सादर आमंत्रित हैं। निमंत्रण खोलने के लिए छुएँ।' : 'You are warmly invited. Tap to open the invitation.'].filter(Boolean).join(' · '),
    image: inviteShareImage(cardColour(gift.style)),
  };
}

export function sharePage(code, view) {
  const card = shareCard(view);
  const tag = (p, v) => `<meta property="${p}" content="${esc(v)}">`;
  const url = `${SITE}/m/${encodeURIComponent(code)}`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(card.title)}</title><meta name="robots" content="noindex"><meta name="description" content="${esc(card.description)}">${[
    ['og:type', 'website'], ['og:site_name', 'Preeti & You'], ['og:title', card.title], ['og:description', card.description], ['og:url', url],
    ['og:image', SITE + card.image], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', card.title],
  ].map(([p, v]) => tag(p, v)).join('')}<meta name="twitter:card" content="summary_large_image"></head><body><a href="${esc(url)}">${esc(card.title)}</a></body></html>`;
}
