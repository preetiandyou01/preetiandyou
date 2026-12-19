// Shared sections for the artist pages: /artists (Our Artists) and /artist (Become a Vendor).
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgeIndianRupee, Brush, Camera, Gem, HandHeart, Mail, Palette,
  PenTool, Scissors, ShieldCheck, Sparkles, Store, Upload, UserPlus,
} from 'lucide-react';
import { ARTIST_PHOTOS } from '../data/artistPhotos';
import '../styles/artists.css';

const WHATSAPP_JOIN = 'https://wa.me/917303757736?text=Hi%2C%20I%20want%20to%20sell%20my%20art%20on%20Preeti%20%26%20You';

const CRAFTS = [
  { name: 'Portrait Sketches', note: 'Pencil, charcoal & colour', icon: PenTool, image: ARTIST_PHOTOS.sketch, link: '/shop?category=portrait-sketches' },
  { name: 'Crochet & Knits', note: 'Flowers, toys & keepsakes', icon: Scissors, image: ARTIST_PHOTOS.knit, link: '/shop?search=crochet' },
  { name: 'Handmade Jewellery', note: 'Resin, beads & silver', icon: Gem, image: ARTIST_PHOTOS.jewel, link: '/shop?category=jewellery-accessories' },
  { name: 'Paintings & Art', note: 'Canvas, mandala & lippan', icon: Brush, image: ARTIST_PHOTOS.brushes, link: '/shop?search=painting' },
  { name: 'Textiles & Décor', note: 'Woven, stitched & painted', icon: Palette, image: ARTIST_PHOTOS.weave, link: '/shop?search=handmade' },
];

const PERKS = [
  { icon: UserPlus, title: 'Free to join', text: 'No sign-up fee and no monthly fee. You pay only a small commission when something sells.' },
  { icon: Store, title: 'Your own name on every product', text: 'Your store name shows on your products, so buyers know who made them.' },
  { icon: BadgeIndianRupee, title: 'Payouts on UPI', text: 'Every sale and payout is listed in your dashboard. Your earning comes to your UPI ID.' },
  { icon: Camera, title: 'We help you shine', text: 'Our team checks every listing so your photos and details look their best on the site.' },
  { icon: HandHeart, title: 'Buyers who love handmade', text: 'Our shoppers come looking for personal, made-with-love gifts like yours.' },
  { icon: ShieldCheck, title: 'You stay in control', text: 'Change price and stock any time. Edit or pause your products from your dashboard.' },
];

const STEPS = [
  { icon: UserPlus, title: 'Create an account', text: 'Sign up or log in with your Preeti & You account.' },
  { icon: Mail, title: 'Send the artist form', text: 'Tell us your store name, city, Instagram and UPI ID.' },
  { icon: Upload, title: 'Upload your products', text: 'Once approved, add photos, price and stock. Each product goes live after a quick check.' },
  { icon: BadgeIndianRupee, title: 'Sell & earn', text: 'Track orders and earnings in your dashboard and get paid on UPI.' },
];

const FAQS = [
  ['Who can join?', 'Any maker in India who creates handmade or personalised gifts: sketch artists, crochet makers, jewellery makers, painters, card makers and more.'],
  ['How much does it cost?', 'Joining and listing are free. We keep a small commission on each sale; you see the exact rate and your earning for every order in the dashboard.'],
  ['How long does approval take?', 'Our team usually reviews new artist forms within 2–3 working days. You can check the status any time on your artist page.'],
  ['Can I sell custom or made-to-order pieces?', 'Yes. Write the size, material, personalisation options and making time in the product description.'],
  ['What do I need to apply?', 'Your name, a store or brand name, mobile number, city, an Instagram or portfolio link if you have one, and a UPI ID for payouts.'],
];

function Head({ eyebrow, title, id }) {
  return (
    <div className="ar-head">
      <span className="ar-eyebrow">{eyebrow}</span>
      <h2 id={id}>{title}</h2>
    </div>
  );
}

export function ArtistCrafts() {
  return (
    <section className="container ar-section" aria-labelledby="ar-crafts">
      <Head eyebrow="What our artists make" title="Crafts we love" id="ar-crafts" />
      <div className="ar-crafts">
        {CRAFTS.map(({ name, note, icon: Icon, image, link }) => (
          <Link key={name} to={link} className="ar-craft">
            <img src={image} alt={name} loading="lazy" />
            <span className="ar-craft-body"><Icon size={16} /><b>{name}</b><small>{note}</small></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function ArtistPerks() {
  return (
    <section className="ar-band">
      <div className="container ar-section">
        <Head eyebrow="Why sell with Preeti & You" title="Made for makers" />
        <div className="ar-perks">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="ar-perk"><span><Icon size={20} /></span><b>{title}</b><p>{text}</p></div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ArtistSteps() {
  return (
    <section className="container ar-section" aria-labelledby="ar-how">
      <Head eyebrow="4 simple steps" title="How it works" id="ar-how" />
      <ol className="ar-steps">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title}><span className="ar-step-num">{i + 1}</span><Icon size={20} /><b>{title}</b><p>{text}</p></li>
        ))}
      </ol>
    </section>
  );
}

export function ArtistFaq() {
  return (
    <section className="container ar-section ar-faq" aria-labelledby="ar-faq">
      <Head eyebrow="Good to know" title="Questions artists ask" id="ar-faq" />
      {FAQS.map(([q, a]) => (
        <details key={q}><summary>{q}</summary><p>{a}</p></details>
      ))}
    </section>
  );
}

export function ArtistCta({
  title = 'Ready to share your art with India?',
  text = 'Join as an artist or a vendor today. It is free, and our team will help you every step of the way.',
  to = '/artist',
  label = 'Become a Vendor',
}) {
  return (
    <div className="container">
      <section className="ar-cta">
        <Sparkles className="ar-cta-spark" size={28} aria-hidden="true" />
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="ar-actions ar-actions-center">
          {to.startsWith('#')
            ? <a className="btn btn-primary btn-lg" href={to}>{label} <ArrowRight size={16} /></a>
            : <Link className="btn btn-primary btn-lg" to={to}>{label} <ArrowRight size={16} /></Link>}
          <a className="btn ar-btn-ghost btn-lg" href={WHATSAPP_JOIN} target="_blank" rel="noreferrer">Ask on WhatsApp</a>
        </div>
      </section>
    </div>
  );
}
