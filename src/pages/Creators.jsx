import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgePercent, Camera, Gift, IndianRupee, LineChart, Link2, Sparkles, Wallet } from 'lucide-react';
import { Seo, faqSchema } from '../lib/seo';
import { useStore } from '../context/StoreContext';
import { Faqs } from './GiftLanding';
import { formatPrice as rupees } from '../lib/format';
import '../styles/creators.css';

// Landing page for the creator (influencer) program, made to be the target of Meta ads.
// The numbers here (5% commission, 10% follower discount) match server/admin/creators.js defaults.
export const CREATOR_RATE = 5;
export const FOLLOWER_OFF = 10;
const APPLY = '/creators/dashboard';
const EXAMPLE_ORDER = 699;

const PHOTOS = ['couple-today-tomorrows', 'mumma', 'friends-forever', 'sunflower-birthday', 'sisters', 'maa-and-baby'];

const STEPS = [
  [Sparkles, 'Apply in 2 minutes', 'Tell us your Instagram or YouTube handle. Small creators are welcome.'],
  [BadgePercent, 'Get your own code', `We make a code in your name, like RIYA${FOLLOWER_OFF}. Your followers get ${FOLLOWER_OFF}% off.`],
  [Camera, 'Share what you love', 'Post a reel, story or review of our frames, hampers and gifts. Add your code and link.'],
  [Wallet, `Earn ${CREATOR_RATE}% on every sale`, 'See every order in your dashboard. Your commission is paid to your UPI.'],
];

const PERKS = [
  [BadgePercent, `${FOLLOWER_OFF}% off for your followers`, 'A real reason for them to buy today, with your name on it.'],
  [IndianRupee, `${CREATOR_RATE}% commission, every order`, 'On every order that uses your code, not just the first one.'],
  [Link2, 'A link that applies your code', 'Followers tap your link and the code is already in their bag.'],
  [LineChart, 'Live dashboard', 'Orders, commission, pending and paid amounts, all in one place.'],
  [Camera, 'Ready content', 'Use our real customer photos and videos for your posts.'],
  [Gift, 'Gifts people love to share', 'Personalised photo frames, hampers and jewellery. Great on camera.'],
];

const FAQS = [
  ['Who can join?', 'Anyone who makes content on Instagram, YouTube or Facebook, big or small. We look at your page and approve within 2–3 days.'],
  ['How much do I earn?', `${CREATOR_RATE}% of the order value (after your follower's discount, without delivery) on every order that uses your code.`],
  ['What do my followers get?', `${FOLLOWER_OFF}% off their order with your code. Delivery is free across India on orders of ₹500+.`],
  ['When do I get paid?', 'Commission counts once the order is paid (for Cash on Delivery, after delivery). We pay it to your UPI ID; you can see every payment in your dashboard.'],
  ['What if an order is cancelled?', 'Cancelled orders do not earn commission. Your dashboard shows each order and its status.'],
  ['Do I need to buy anything or pay to join?', 'No. Joining is free.'],
  ['Can I choose my code?', 'Yes, tell us the code you would like when you apply (like YOURNAME10). If it is free, it is yours.'],
];

function Calculator() {
  const [orders, setOrders] = useState(20);
  const earn = Math.round(orders * EXAMPLE_ORDER * (1 - FOLLOWER_OFF / 100) * (CREATOR_RATE / 100));
  return (
    <div className="cr-calc" aria-labelledby="cr-calc-title">
      <h3 id="cr-calc-title">What could you earn?</h3>
      <label htmlFor="cr-orders">Orders from your code in a month: <b>{orders}</b></label>
      <input id="cr-orders" type="range" min="5" max="200" step="5" value={orders} onChange={(e) => setOrders(Number(e.target.value))} />
      <p className="cr-calc-out"><span>About</span> <b>{rupees(earn)}</b> <span>a month</span></p>
      <small>Example only: {orders} orders of {rupees(EXAMPLE_ORDER)} with your {FOLLOWER_OFF}% code, at {CREATOR_RATE}% commission. Your earnings depend on your sales.</small>
    </div>
  );
}

export default function Creators() {
  const { user } = useStore();
  const [params] = useSearchParams();
  // Signed in: go straight to the dashboard (it shows the apply form to new creators).
  // ?about=1 keeps the landing page, for the dashboard's "How the program works" link.
  if (user && !params.has('about')) return <Navigate to={APPLY} replace />;
  return (
    <div className="cr">
      <Seo
        title="Creator Program: earn 5% with your own code"
        description={`Join the Preeti & You creator program. Get your own discount code, give followers ${FOLLOWER_OFF}% off and earn ${CREATOR_RATE}% on every sale.`}
        path="/creators"
        schema={faqSchema(FAQS)}
      />

      <section className="cr-hero">
        <div className="cr-hero-copy">
          <span className="cr-kicker"><Sparkles size={14} /> Preeti &amp; You Creator Program</span>
          <h1>Share gifts you love.<br /><em>Earn {CREATOR_RATE}% on every sale.</em></h1>
          <p>Get your own code. Your followers get {FOLLOWER_OFF}% off, you earn {CREATOR_RATE}% commission on every order, paid to your UPI.</p>
          <div className="cr-cta">
            <Link className="btn btn-primary btn-lg" to={APPLY}>Apply now, it's free <ArrowRight size={16} /></Link>
            <a className="btn btn-outline btn-lg" href="#cr-how">How it works</a>
          </div>
          <ul className="cr-chips">
            <li>Free to join</li>
            <li>Small creators welcome</li>
            <li>Live earnings dashboard</li>
          </ul>
        </div>
        <div className="cr-hero-art" aria-hidden="true">
          <div className="cr-photos">
            {PHOTOS.slice(0, 4).map((p) => <img key={p} src={`/images/recent-work/${p}.jpg`} alt="" loading="eager" width="220" height="220" />)}
          </div>
          <div className="cr-codecard">
            <small>Your code</small>
            <b>RIYA{FOLLOWER_OFF}</b>
            <span>{FOLLOWER_OFF}% off for followers · {CREATOR_RATE}% for you</span>
          </div>
        </div>
      </section>

      <section className="cr-section" id="cr-how" aria-labelledby="cr-how-title">
        <h2 id="cr-how-title">How it works</h2>
        <ol className="cr-steps">
          {STEPS.map(([Icon, title, body], i) => (
            <li key={title}>
              <span className="cr-step-no">{i + 1}</span>
              <Icon size={22} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cr-section cr-split">
        <div>
          <h2>Your code, your earnings</h2>
          <p className="cr-lead">Every order with your code is tracked for you. No guessing, no screenshots: you see the order, the amount and your commission.</p>
          <Link className="btn btn-primary" to={APPLY}>Get my code <ArrowRight size={16} /></Link>
        </div>
        <Calculator />
      </section>

      <section className="cr-section" aria-labelledby="cr-perks-title">
        <h2 id="cr-perks-title">What you get</h2>
        <div className="cr-perks">
          {PERKS.map(([Icon, title, body]) => (
            <article key={title}>
              <Icon size={22} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="cr-section" aria-labelledby="cr-share-title">
        <h2 id="cr-share-title">Gifts your followers will want</h2>
        <p className="cr-lead">Real frames we made for real customers. Personalised with their photos, delivered free across India on orders of ₹500+.</p>
        <div className="cr-gallery">
          {PHOTOS.map((p) => <img key={p} src={`/images/recent-work/${p}.jpg`} alt="A personalised photo frame made by Preeti & You" loading="lazy" width="300" height="300" />)}
        </div>
      </section>

      <Faqs faqs={FAQS} />

      <section className="cr-final">
        <h2>Ready to earn with your content?</h2>
        <p>Apply today. We will WhatsApp you once your code is ready.</p>
        <Link className="btn btn-primary btn-lg" to={APPLY}>Apply now <ArrowRight size={16} /></Link>
      </section>

      <div className="cr-sticky">
        <span><b>Earn {CREATOR_RATE}%</b> with your own code</span>
        <Link className="btn btn-primary" to={APPLY}>Apply now</Link>
      </div>
    </div>
  );
}
