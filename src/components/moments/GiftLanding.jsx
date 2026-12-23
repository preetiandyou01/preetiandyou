import { Link } from 'react-router-dom';
import { ArrowRight, Check, Play } from 'lucide-react';
import { Breadcrumbs } from '../Common';
import { MOMENT_LIVE_DAYS, MOMENT_PRICE, MOMENTS, ROYAL_THEMES, trendingMoments } from '../../data/moments';
import { CARD_COLOURS, cardThumb } from '../../lib/wedding';
import { chatLink } from '../../lib/whatsappChat';
import GiftReel from './GiftReel';
import { reelArt } from './reelArt';
import RoyalDecor from './RoyalDecor';
import { royalPalette } from './royalArt';

// The page an ad or a friend's link lands on: one promise, a playing reel, one button.

const HEAD = {
  birthday: 'Make them smile before the cake arrives.',
  girlfriend: 'Tell her everything, one surprise at a time.',
  bestfriend: 'For the one who knows all your secrets.',
  wedding: 'A wedding invitation that opens like a palace.',
  anniversary: 'Take them back through your whole story.',
  proposal: 'Ask the big question, beautifully.',
  apology: 'Say sorry the way you really mean it.',
  puzzle: 'Hide your secret inside a photo puzzle.',
  newyear: 'Be their first wish at midnight.',
  valentine: 'A Valentine they can open, play and keep.',
  christmas: 'Send Christmas magic in one link.',
  mothersday: 'Tell Maa what you never say out loud.',
  fathersday: 'Papa never asks. Surprise him anyway.',
  rakhi: 'Send Rakhi love, however far they are.',
  friendshipday: 'Celebrate the friendship that made you.',
  justbecause: 'No occasion. Just because you love them.',
};

const FAQ_INVITE = ['How does the wedding invitation work?', 'Can I see it before I pay?', 'How do I pay?', 'Can I change it after paying?', 'Who can see our photos?'];
const FAQ_GIFT = ['Can I see it before I pay?', 'How do I pay?', 'How do I send it?', 'Can it open at exactly midnight?', 'Who can see our photos?', 'What if something goes wrong?'];

export default function GiftLanding({ def, length, started, faq, onMake, onDemo }) {
  const invite = Boolean(def.invite);
  const cta = started ? (invite ? 'Continue my invitation' : 'Continue my gift') : invite ? 'Create my invitation' : 'Create my gift';
  const live = invite ? 'Live until a month after the wedding' : `Live for ${MOMENT_LIVE_DAYS} days`;
  const steps = invite
    ? [['Answer a few easy questions', 'Names, date, venue and functions. One small step at a time.'], ['Watch it free', `See the full invitation first. Pay ₹${MOMENT_PRICE} on WhatsApp only if you love it.`], ['Send it to everyone', 'Each guest gets a link with their own name, and you see who is coming.']]
    : [['Answer a few easy questions', 'Their name, some photos and your words. One small step at a time.'], ['Watch it free', `See the whole gift first. Pay ₹${MOMENT_PRICE} on WhatsApp only if you love it.`], ['Send the link', 'On WhatsApp or anywhere. It opens on any phone, no app needed.']];
  const others = trendingMoments(6).filter((m) => m.key !== def.key).slice(0, 4);
  const questions = (invite ? FAQ_INVITE : FAQ_GIFT).map((q) => faq.find((x) => x[0] === q)).filter(Boolean);
  const Cta = ({ light }) => <button type="button" className={`gl-cta ${light ? 'light' : ''}`} onClick={onMake}>{cta} <ArrowRight size={18} /></button>; // eslint-disable-line react-hooks/static-components

  return (
    <div className="gl">
      <section className="gl-hero" style={{ '--art': `url("${reelArt(def)}")` }}>
        <div className="gl-wrap gl-hero-grid">
          <div className="gl-copy">
            <Breadcrumbs items={[{ label: 'Digital Gifts', to: '/digital-gifts' }, { label: def.name }]} />
            <p className="gl-kick">{def.name}{invite ? '' : ' digital gift'}</p>
            <h1>{HEAD[def.key] || def.title}</h1>
            <p className="gl-lead">{def.blurb}</p>
            <div className="gl-ctas">
              {Cta({})}
              <button type="button" className="gl-ghost" onClick={() => onDemo()}><Play size={16} /> Watch the full demo</button>
            </div>
            <ul className="gl-ticks">
              <li><Check size={16} /> Free to make and preview</li>
              <li><Check size={16} /> ₹{MOMENT_PRICE} only if you love it</li>
              <li><Check size={16} /> One link, no app</li>
            </ul>
          </div>
          <GiftReel def={def} frame onDemo={() => onDemo()} onMake={onMake} />
        </div>
      </section>

      <section className="gl-wrap gl-sec">
        <h2>What they will open</h2>
        <p className="gl-sub">{length}. Add only the parts you like.</p>
        <ul className="gl-inside">
          {def.inside.map((x, i) => <li key={x}><span>{String(i + 1).padStart(2, '0')}</span>{x}</li>)}
        </ul>
      </section>

      <section className="gl-band">
        <div className="gl-wrap gl-sec">
          <h2>Ready in about five minutes</h2>
          <ol className="gl-steps">
            {steps.map(([t, d], i) => <li key={t}><span>{i + 1}</span><b>{t}</b><p>{d}</p></li>)}
          </ol>
          {Cta({})}
        </div>
      </section>

      <section className="gl-wrap gl-sec">
        <h2>{invite ? 'Five card designs' : 'Ten royal themes to dress it in'}</h2>
        <p className="gl-sub">Tap one to watch the demo in it.</p>
        <div className="gl-looks">
          {invite
            ? CARD_COLOURS.map((c) => <button type="button" key={c.id} onClick={() => onDemo(c.theme)} style={{ background: `url("${cardThumb(c)}") center / cover`, color: c.thumb ? '#6d1025' : '#fff', placeItems: c.thumb ? 'start center' : 'center', paddingTop: c.thumb ? 34 : 14 }}><b>{c.name}</b></button>)
            : ROYAL_THEMES.map((t) => {
              const p = royalPalette(t.id);
              return <button type="button" key={t.id} onClick={() => onDemo(t.id)} style={{ background: p.bg, color: p.fg }}><RoyalDecor art={p.art} contained /><b>{t.name}</b></button>;
            })}
        </div>
      </section>

      <section className="gl-wrap gl-sec gl-price">
        <div>
          <p className="gl-kick">One price, everything included</p>
          <b className="gl-amount">₹{MOMENT_PRICE}</b>
          <p>Nothing to pay until you have watched the finished {invite ? 'invitation' : 'gift'}.</p>
          {Cta({ light: true })}
        </div>
        <ul>
          <li><Check size={16} /> Your photos, voice, video and song</li>
          <li><Check size={16} /> Change it any time, even after paying</li>
          <li><Check size={16} /> Private link, never listed anywhere</li>
          <li><Check size={16} /> Optional password and opening time</li>
          <li><Check size={16} /> {live}</li>
        </ul>
      </section>

      <section className="gl-wrap gl-sec gl-faq">
        <h2>Good to know</h2>
        {questions.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        <a className="gl-ask" href={chatLink({ pathname: `/digital-gifts/${def.slug}` })} target="_blank" rel="noreferrer">Ask us on WhatsApp</a>
      </section>

      <section className="gl-wrap gl-sec">
        <h2>More digital gifts</h2>
        <div className="gl-more">
          {others.map((m) => <Link key={m.key} to={`/digital-gifts/${m.slug}`} style={{ backgroundImage: `url("${reelArt(m)}")` }}><b>{m.name}</b></Link>)}
        </div>
        <Link to="/digital-gifts" className="gl-all">See all {MOMENTS.length} digital gifts <ArrowRight size={16} /></Link>
      </section>

      <div className="gl-bar">
        <span><b>₹{MOMENT_PRICE}</b><small>Free preview first</small></span>
        {Cta({})}
      </div>
    </div>
  );
}
