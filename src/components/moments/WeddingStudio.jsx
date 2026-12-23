import { ArrowRight, Check, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Breadcrumbs } from '../Common';
import { MOMENT_PRICE } from '../../data/moments';
import { CARD_COLOURS, initialOf, slideArt } from '../../lib/wedding';

// The wedding invitation's own page: they type two names, and every design on it wears them.

const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const RAJ = '/images/wedding/rajasthani';
const PAGES = [
  ['haldi', 'Haldi', 'Fri, 12 Feb', '11:00 AM'],
  ['mehendi', 'Mehendi', 'Fri, 12 Feb', '4:00 PM'],
  ['sangeet', 'Sangeet', 'Sat, 13 Feb', '7:00 PM'],
  ['wedding', 'Shubh Vivah', 'Sun, 14 Feb', '7:30 PM'],
  ['reception', 'Reception', 'Mon, 15 Feb', '8:00 PM'],
];
const NIGHT = ['sangeet', 'reception'];
const FAQ_ORDER = ['How does the wedding invitation work?', 'Can I see it before I pay?', 'How do I pay?', 'Can I change it after paying?', 'Who can see our photos?'];

/** A small copy of a design whose doors open and close by themselves, with their names inside. */
function MiniInvite({ card, a, b, delay = 0 }) {
  const haveli = card.id === 'rajasthani';
  if (card.slides) {
    return (
      <span className={`mi two s-${card.slides} c-${card.id}`} style={{ '--delay': `${delay}s`, '--closed': `url("${slideArt(card.id, 'closed')}")` }} aria-hidden="true">
        <span className="mi-photo" style={{ backgroundImage: `url("${slideArt(card.id, 'open')}")` }} />
        <span className="mi-names" style={{ '--n': Math.max(a.length, b.length, 4) }}><b>{a}</b><i>weds</i><b>{b}</b></span>
        <span className="mi-slide"><i className="a" /><i className="b" /></span>
      </span>
    );
  }
  const size = { '--n': Math.max(a.length, b.length, 4) };
  return (
    <span className={`mi c-${card.id}`} style={{ '--delay': `${delay}s` }} aria-hidden="true">
      {haveli
        ? <span className="wi-scene mi-cover" style={{ borderImageSource: `url("${RAJ}/cover.webp")` }} />
        : <span className="mi-photo" />}
      <span className="mi-names" style={size}>
        {haveli && <img src={`${RAJ}/ganesh.webp`} alt="" width="360" height="380" loading="lazy" />}
        <b>{a}</b><i>weds</i><b>{b}</b>
      </span>
      <span className="mi-front">
        {haveli
          ? <><span className="mi-leaves"><i className="l" /><i className="r" /></span><span className="mi-wall" /></>
          : <span className="mi-doors"><i className="l" /><i className="r" /></span>}
        <span className="mi-seal">{initialOf(a)}<small>&amp;</small>{initialOf(b)}</span>
      </span>
    </span>
  );
}

export default function WeddingStudio({ def, started, faq, bride, groom, onNames, onMake, onDemo, onUse }) {
  const a = first(bride) || 'Priya';
  const b = first(groom) || 'Rahul';
  const cta = started ? 'Continue my invitation' : 'Create my invitation';
  const questions = FAQ_ORDER.map((q) => faq.find((x) => x[0] === q)).filter(Boolean);

  return (
    <div className="gl ws">
      <section className="ws-hero">
        <div className="gl-wrap ws-hero-grid">
          <div>
            <Breadcrumbs items={[{ label: 'Digital Gifts', to: '/digital-gifts' }, { label: def.name }]} />
            <h1>Type your names. Watch the doors open.</h1>
            <p className="gl-lead">A wedding invitation your guests walk into: carved doors, a page for every function, and replies that count themselves.</p>
            <form className="ws-names" onSubmit={(e) => { e.preventDefault(); onDemo('rajasthani'); }}>
              <label>Bride<input value={bride} onChange={(e) => onNames('toName', e.target.value)} maxLength={40} placeholder="Priya" autoComplete="off" /></label>
              <label>Groom<input value={groom} onChange={(e) => onNames('fromName', e.target.value)} maxLength={40} placeholder="Rahul" autoComplete="off" /></label>
              <button type="submit" className="gl-ghost"><Play size={16} /> Open it with these names</button>
            </form>
            <button type="button" className="gl-cta" onClick={onMake}>{cta} <ArrowRight size={18} /></button>
            <p className="ws-note">Free to make and watch. ₹{MOMENT_PRICE} only when you want to send it.</p>
          </div>
          <button type="button" className="ws-stage" onClick={() => onDemo('rajasthani')} aria-label="Open the Rajasthani haveli invitation like a guest">
            <MiniInvite card={CARD_COLOURS[0]} a={a} b={b} />
          </button>
        </div>
      </section>

      <section className="gl-wrap gl-sec" id="designs">
        <h2>{first(bride) || first(groom) ? `Every design, for ${a} and ${b}` : 'Pick the doors your guests will open'}</h2>
        <p className="gl-sub">Tap one to open it the way a guest does.</p>
        <ul className="ws-designs">
          {CARD_COLOURS.map((c, i) => (
            <li key={c.id}>
              <button type="button" className="ws-open" onClick={() => onDemo(c.theme)} aria-label={`Open ${c.name} like a guest`}><MiniInvite card={c} a={a} b={b} delay={-((i * 1.7) % 9)} /></button>
              <b>{c.name}</b>
              <p>{c.opens}</p>
              <button type="button" className="ws-use" onClick={() => onUse(c.theme)}>Use this design <ArrowRight size={15} /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="ws-band">
        <div className="gl-wrap gl-sec">
          <h2>A new room for every function</h2>
          <p className="gl-sub">Each page has its own painting, date, map and calendar button. These are from Rajasthani haveli.</p>
        </div>
        <div className="ws-pages">
          {PAGES.map(([art, title, day, time]) => (
            <figure key={art} className={NIGHT.includes(art) ? 'night' : ''}>
              <span className="wi-scene" style={{ borderImageSource: `url("${RAJ}/${art}.webp")` }} />
              <figcaption><b>{title}</b><span>{day}</span><span>{time}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="gl-wrap gl-sec ws-guests">
        <div>
          <h2>Know who is coming without calling anyone</h2>
          <p className="gl-lead">Add your guests once. Every family gets a link with their own name on the door, and sees only the functions you invited them to.</p>
          <ul>
            <li><Check size={17} /> They reply yes or no, how many people, and their food choice</li>
            <li><Check size={17} /> You see the headcount for each function</li>
            <li><Check size={17} /> Download the list for your caterer</li>
          </ul>
        </div>
        <div className="ws-list" aria-label="An example guest list">
          <small>Example guest list</small>
          <p><span>Sharma family<i>All functions</i></span><b className="yes">6 coming</b></p>
          <p><span>Office friends<i>Reception</i></span><b className="yes">4 coming</b></p>
          <p><span>Meera Aunty<i>Mehendi, Wedding</i></span><b>No reply yet</b></p>
          <p className="sum"><span>Wedding headcount</span><b>6 people</b></p>
        </div>
      </section>

      <section className="gl-wrap gl-sec gl-price">
        <div>
          <p className="gl-kick">One price, every design</p>
          <b className="gl-amount">₹{MOMENT_PRICE}</b>
          <p>Paid once. Nothing to pay until you have watched the finished invitation.</p>
          <button type="button" className="gl-cta light" onClick={onMake}>{cta} <ArrowRight size={18} /></button>
        </div>
        <ul>
          <li><Check size={16} /> Up to 300 guests, each with their own link</li>
          <li><Check size={16} /> English or Hindi, for every tradition</li>
          <li><Check size={16} /> Your photos, song, voice and video</li>
          <li><Check size={16} /> Change it any time, even after sending</li>
          <li><Check size={16} /> Live until a month after the wedding</li>
        </ul>
      </section>

      <section className="gl-wrap gl-sec gl-faq">
        <h2>Good to know</h2>
        {questions.map(([q, x]) => <details key={q}><summary>{q}</summary><p>{x}</p></details>)}
        <Link to="/digital-gifts" className="gl-all">See all digital gifts <ArrowRight size={16} /></Link>
      </section>

      <div className="gl-bar">
        <span><b>₹{MOMENT_PRICE}</b><small>Free preview first</small></span>
        <button type="button" className="gl-cta" onClick={onMake}>{started ? 'Continue' : 'Create mine'} <ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
