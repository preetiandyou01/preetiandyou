import { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, Sparkles, Wallet } from 'lucide-react';
import {
  BUDGETS, CHOCOLATE_RANGES, WISH_GROUPS, WISH_IDEAS, WISH_ITEMS, money, wishWhatsappLink,
} from '../data/hamperWishlist';

const FOR_WHO = ['Her', 'Him', 'Mom', 'Dad', 'Parents', 'Friend', 'Couple', 'Teacher', 'Colleague'];
// A /build-your-hamper?for=<slug> link starts with the idea that suits that person.
const IDEA_FOR = {
  her: 'her', sister: 'her', daughter: 'her', 'new-mom': 'her', teacher: 'her',
  him: 'him', brother: 'him', son: 'him', 'new-dad': 'him', colleagues: 'him',
  couple: 'love', wife: 'love', husband: 'love', girlfriend: 'love', boyfriend: 'love', fiance: 'love', 'future-wife': 'love', 'future-husband': 'love',
  mother: 'parents', father: 'parents', parents: 'parents', grandparents: 'parents', 'new-parents': 'parents',
  friends: 'friend',
};
const OCCASIONS = ['Birthday', 'Anniversary', 'Love / Valentine', 'Rakhi', 'Diwali', 'Christmas', 'Thank you', 'Congratulations', 'Just because'];

/**
 * The easy hamper: tick the gifts, pick a budget and send the list on WhatsApp.
 * No product photos and no payment here; the final mix and price are agreed in chat.
 */
export default function WishHamper({ recipient = null }) {
  const start = WISH_IDEAS.find((i) => i.slug === IDEA_FOR[recipient?.slug]);
  const [picked, setPicked] = useState(start?.items || []);
  const [chocolate, setChocolate] = useState(start?.chocolate || 300);
  const [budget, setBudget] = useState(0);
  const [customBudget, setCustomBudget] = useState('');
  const [forWho, setForWho] = useState(recipient?.name || '');
  const [occasion, setOccasion] = useState('');
  const [note, setNote] = useState('');
  const [idea, setIdea] = useState(start?.slug || '');
  // The phone bar hides while the send box itself is on screen.
  const sendRef = useRef(null);
  const [sendInView, setSendInView] = useState(false);
  useEffect(() => {
    const el = sendRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setSendInView(entry.isIntersecting), { rootMargin: '0px 0px -35% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const whoList = forWho && !FOR_WHO.includes(forWho) ? [forWho, ...FOR_WHO] : FOR_WHO;

  const toggle = (id) => {
    setIdea('');
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };
  const applyIdea = (item) => {
    if (idea === item.slug) { setIdea(''); setPicked([]); return; }
    setIdea(item.slug);
    setPicked(item.items);
    if (item.chocolate) setChocolate(item.chocolate);
  };
  const chooseBudget = (value) => { setBudget(value); setCustomBudget(''); };
  const typeBudget = (text) => {
    const clean = text.replace(/[^\d]/g, '').slice(0, 6);
    setCustomBudget(clean);
    setBudget(Number(clean) || 0);
  };

  const hasChocolate = picked.includes('chocolate');
  const ready = picked.length > 0 && budget >= 100;
  const link = wishWhatsappLink({ picked, chocolate: hasChocolate ? chocolate : 0, budget, forWho, occasion, note });
  const pickedItems = WISH_ITEMS.filter((i) => picked.includes(i.id));

  return (
    <div className="wh">
      <section className="wh-block" aria-labelledby="wh-ideas">
        <h2 id="wh-ideas" className="wh-h"><span className="bh-num">1</span> Tick what you want in the hamper</h2>
        <p className="wh-sub">Not sure? Tap an idea and we fill it for you. Add or remove anything after.</p>
        <div className="wh-ideas" role="group" aria-label="Hamper ideas">
          {WISH_IDEAS.map((item) => (
            <button key={item.slug} type="button" className={`wh-idea${idea === item.slug ? ' is-active' : ''}`} aria-pressed={idea === item.slug} onClick={() => applyIdea(item)}>
              <span aria-hidden="true">{item.emoji}</span> {item.label}
            </button>
          ))}
        </div>

        {WISH_GROUPS.map((group) => (
          <div key={group.slug} className="wh-group">
            <h3>{group.title} <small>{group.note}</small></h3>
            <div className="wh-grid">
              {group.items.map((item) => {
                const on = picked.includes(item.id);
                return (
                  <button key={item.id} type="button" className={`wh-item${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(item.id)}>
                    <span className="wh-emoji" aria-hidden="true">{item.emoji}</span>
                    <span className="wh-name">{item.name}</span>
                    {item.personal && <span className="wh-tag">Photo / name</span>}
                    {item.chocolate && <span className="wh-tag">₹100 – ₹1,500</span>}
                    <span className="wh-tick" aria-hidden="true">{on ? <Check size={14} /> : '+'}</span>
                  </button>
                );
              })}
            </div>
            {group.slug === 'treats' && hasChocolate && (
              <div className="wh-choc" role="group" aria-label="Chocolate box size">
                <p><span aria-hidden="true">🍫</span> How big a chocolate box?</p>
                <div className="wh-chips">
                  {CHOCOLATE_RANGES.map((value) => (
                    <button key={value} type="button" className={`bh-chip${chocolate === value ? ' is-active' : ''}`} aria-pressed={chocolate === value} onClick={() => setChocolate(value)}>
                      {money(value)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="wh-block wh-send" aria-labelledby="wh-budget" ref={sendRef}>
        <h2 id="wh-budget" className="wh-h"><span className="bh-num">2</span> Your budget</h2>
        <p className="wh-sub">Tell us how much you want to spend in all. We make the best hamper in it.</p>
        <div className="wh-chips" role="group" aria-label="Budget">
          {BUDGETS.map((value) => (
            <button key={value} type="button" className={`bh-chip${budget === value && !customBudget ? ' is-active' : ''}`} aria-pressed={budget === value && !customBudget} onClick={() => chooseBudget(value)}>
              {money(value)}
            </button>
          ))}
          <label className="wh-budget-input">
            <Wallet size={15} aria-hidden="true" />
            <span className="sr-only">Other budget in rupees</span>
            <input inputMode="numeric" placeholder="Other ₹" value={customBudget} onChange={(e) => typeBudget(e.target.value)} />
          </label>
        </div>

        <div className="wh-row">
          <label>
            <span>Who is it for?</span>
            <select className="input" value={forWho} onChange={(e) => setForWho(e.target.value)}>
              <option value="">Choose (optional)</option>
              {whoList.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <label>
            <span>Occasion</span>
            <select className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
              <option value="">Choose (optional)</option>
              {OCCASIONS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
        </div>
        <label className="wh-note">
          <span>Anything else? (optional)</span>
          <textarea className="input" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. She loves pink, needed by 14 Feb, no dark chocolate" />
        </label>

        <h2 className="wh-h"><span className="bh-num">3</span> Send on WhatsApp</h2>
        <div className="wh-summary">
          {pickedItems.length ? (
            <ul>
              {pickedItems.map((i) => (
                <li key={i.id}>
                  <span aria-hidden="true">{i.emoji}</span> {i.name}
                  {i.chocolate && <small> ({money(chocolate)})</small>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="wh-empty">Tick at least one gift above.</p>
          )}
          <p className="wh-total"><span>Your budget</span><b>{budget ? money(budget) : '—'}</b></p>
        </div>
        <a
          className={`btn btn-primary btn-block wh-cta${ready ? '' : ' is-disabled'}`}
          href={ready ? link : undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!ready}
          onClick={(e) => { if (!ready) e.preventDefault(); }}
        >
          <MessageCircle size={17} /> Get my hamper on WhatsApp
        </a>
        <p className="wh-hint">
          {!picked.length ? 'Step 1: tick the gifts you want.' : !ready ? 'Step 2: choose your budget.' : (
            <><Sparkles size={13} aria-hidden="true" /> We reply with the best mix in your budget, photos and the final price. Nothing to pay now.</>
          )}
        </p>
      </section>

      {picked.length > 0 && !sendInView && (
        <div className="wh-bar" role="region" aria-label="Your hamper list">
          <span><b>{picked.length}</b> {picked.length === 1 ? 'gift' : 'gifts'}{budget ? ` · ${money(budget)}` : ' ticked'}</span>
          {ready ? (
            <a className="btn btn-primary wh-cta" href={link} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => document.getElementById('wh-budget')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Next: budget</button>
          )}
        </div>
      )}
    </div>
  );
}
