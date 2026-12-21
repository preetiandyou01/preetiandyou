import { Gift, PartyPopper } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { WELCOME, welcomeShortfall } from '../lib/offer';
import '../styles/welcome-offer.css';

/** Bag and checkout: progress towards the welcome offer, or a one-tap way to add it. */
export default function WelcomeNudge() {
  const { cart, couponCode, orders, holdCoupon } = useStore();
  const subtotal = Number(cart.subtotal) || 0;
  if (!subtotal) return null;
  const short = welcomeShortfall(subtotal);
  const pct = Math.min(100, Math.round((subtotal / WELCOME.min) * 100));

  if (couponCode === WELCOME.code) {
    return short > 0 ? (
      <div className="wo-nudge" role="status">
        <Gift size={20} aria-hidden="true" />
        <div className="wo-nudge-bar">
          Add <b>₹{short}</b> more to unlock <b>₹{WELCOME.amount} off</b> with {WELCOME.code}
          <div className="wo-nudge-track" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
    ) : (
      <div className="wo-nudge ok" role="status">
        <PartyPopper size={20} aria-hidden="true" />
        <span><b>{WELCOME.code}</b> unlocked: ₹{WELCOME.amount} off this order.</span>
      </div>
    );
  }

  if (couponCode || orders?.length > 0) return null;
  return (
    <div className="wo-nudge" role="note">
      <Gift size={20} aria-hidden="true" />
      <div className="wo-nudge-bar">
        New here? Get <b>₹{WELCOME.amount} off</b> on orders of ₹{WELCOME.min}+.{' '}
        <button type="button" className="link" onClick={() => holdCoupon(WELCOME.code)}>Use {WELCOME.code}</button>
      </div>
    </div>
  );
}
