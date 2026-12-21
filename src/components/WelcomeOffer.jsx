import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Copy, Gift, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { WELCOME } from '../lib/offer';
import '../styles/welcome-offer.css';

/*
 * New-customer popup: ₹100 off a first order of ₹499+ (code WELCOME100 in Shopify).
 * Opens once after 12 seconds, at 45% scroll or when the mouse leaves the window,
 * whichever comes first; then not again for 3 days, and never after it is claimed
 * or for a signed-in customer who has ordered before. "Claim" puts the code on the bag.
 */
const KEY = 'preetiandyou.welcome';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const QUIET_PATHS = /^\/(cart|checkout|admin|account|orders|order-success|invoice|gift|moment|digital-gifts\/new|review|login|register|forgot|reset|artist|creators|corporate\/account)/;

const readState = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
};
const saveState = (next) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readState(), ...next })); } catch { /* private mode */ }
};

export default function WelcomeOffer() {
  const { pathname } = useLocation();
  const { holdCoupon, couponCode, orders, toast } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shown = useRef(false);
  const closeRef = useRef(null);

  // Any code already on the bag (WELCOME100 or a creator's code) means no popup.
  const eligible = !QUIET_PATHS.test(pathname) && !couponCode && !(orders?.length > 0);

  const show = useCallback(() => {
    if (shown.current) return;
    const state = readState();
    if (state.claimed || (state.seenAt && Date.now() - state.seenAt < SNOOZE_MS)) return;
    shown.current = true;
    saveState({ seenAt: Date.now() });
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!eligible || shown.current) return undefined;
    const timer = setTimeout(show, 12_000);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > 0.45) show();
    };
    const onLeave = (e) => { if (e.clientY <= 0) show(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [eligible, show]);

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const claim = async () => {
    const ok = await holdCoupon(WELCOME.code);
    if (!ok) return;
    saveState({ claimed: true });
    setOpen(false);
    toast(`${WELCOME.code} is in your bag: ₹${WELCOME.amount} off once it reaches ₹${WELCOME.min}`, 'success');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(WELCOME.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: the code is on screen */ }
  };

  // Hidden on pages where it should not be (bag, checkout...), even if it was open.
  if (!open || !eligible) return null;
  return (
    <div className="wo-backdrop" onClick={() => setOpen(false)}>
      <div className="wo" role="dialog" aria-modal="true" aria-labelledby="wo-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="wo-close" onClick={() => setOpen(false)} aria-label="Close offer" ref={closeRef}><X size={20} /></button>
        <span className="wo-icon" aria-hidden="true"><Gift size={30} /></span>
        <p className="wo-kicker">Welcome to Preeti &amp; You</p>
        <h2 id="wo-title"><span>₹{WELCOME.amount} OFF</span> your first order</h2>
        <p className="wo-text">On orders of ₹{WELCOME.min} or more. Free delivery across India, always.</p>
        <button type="button" className="wo-code" onClick={copy} aria-label={`Copy code ${WELCOME.code}`}>
          <b>{WELCOME.code}</b>
          {copied ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}
        </button>
        <button type="button" className="btn btn-primary btn-lg wo-claim" onClick={claim}>Claim ₹{WELCOME.amount} off</button>
        <button type="button" className="wo-skip" onClick={() => setOpen(false)}>No thanks, I'll pay full price</button>
        <p className="wo-fine">One use per customer. Applied automatically in your bag.</p>
      </div>
    </div>
  );
}
