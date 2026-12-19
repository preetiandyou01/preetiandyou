import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Gift, IndianRupee, Clock, Sparkles, Users, MessageCircle, Mail, Check, MapPin, CalendarDays } from 'lucide-react';
import { Breadcrumbs } from '../components/Common';
import { Seo } from '../lib/seo';
import { breadcrumbSchema, SITE } from '../lib/structuredData';

const WHATSAPP = '917303757736';

// The one opening right now. Edit here to change the page and the job listing.
const INTERNSHIP = {
  title: 'Social Media & CRM Intern',
  duration: '3 months',
  location: 'Delhi NCR · works closely with the founder',
  posted: '2026-12-20',
  validThrough: '2027-03-31',
  perks: [
    [<Award size={22} key="a" />, 'Completion certificate', 'A signed certificate from Preeti & You when you finish the 3 months.'],
    [<Gift size={22} key="g" />, 'Gift hamper', 'A Preeti & You hamper made just for you, as a thank-you.'],
    [<IndianRupee size={22} key="m" />, 'Appreciation money', 'A thank-you amount for your work, shared when we talk.'],
    [<Users size={22} key="f" />, 'Work with the founder', 'Learn how a small brand runs, directly from the founder.'],
  ],
  work: [
    ['Creative social media', [
      'Plan and post Reels, stories and posts for @preetiandyou',
      'Shoot and edit product videos and unboxing clips',
      'Write captions, find trends and grow the page',
    ]],
    ['CRM management', [
      'Reply to customer DMs and WhatsApp enquiries on time',
      'Keep orders, leads and follow-ups updated',
      'Collect reviews and customer photos after delivery',
    ]],
    ['Work closely with the founder', [
      'Join weekly planning on launches and festive campaigns',
      'Share ideas for new gifts and hampers',
      'Help with small tasks across the brand when needed',
    ]],
  ],
  lookFor: [
    'Students or freshers who love Instagram, gifting and creative work',
    'Comfortable with a phone camera and an editing app (CapCut, Canva or similar)',
    'Clear, friendly writing in English and Hindi',
    'Organised and on time with replies',
    '3 months of commitment',
  ],
};

const STEPS = [
  ['Apply', 'Send the short form below on WhatsApp or email.'],
  ['Quick chat', 'We call you for a 15-minute chat with the founder.'],
  ['Small task', 'A simple task: one Reel idea or a caption for a product.'],
  ['Start', 'Join the team and start your 3 months.'],
];

const blank = { name: '', phone: '', city: '', college: '', instagram: '', why: '' };

function jobSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: INTERNSHIP.title,
    description: `<p>3-month internship at Preeti &amp; You: creative social media, CRM management and working closely with the founder. Perks: completion certificate, gift hamper and appreciation money.</p>`,
    datePosted: INTERNSHIP.posted,
    validThrough: INTERNSHIP.validThrough,
    employmentType: 'INTERN',
    hiringOrganization: { '@type': 'Organization', name: SITE.name, sameAs: SITE.url, logo: `${SITE.url}${SITE.logo}` },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressRegion: 'Delhi NCR', addressCountry: 'IN' } },
  };
}

export default function Careers() {
  const [form, setForm] = useState(blank);
  const [tried, setTried] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const phoneOk = /^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').slice(-10));
  const ok = form.name.trim().length > 1 && phoneOk && form.city.trim() && form.why.trim().length > 9;

  const message = [
    `Hi Preeti & You! I want to apply for the ${INTERNSHIP.title} internship (${INTERNSHIP.duration}).`,
    `Name: ${form.name.trim()}`,
    `Phone: ${form.phone.trim()}`,
    `City: ${form.city.trim()}`,
    form.college.trim() && `College / course: ${form.college.trim()}`,
    form.instagram.trim() && `Instagram / portfolio: ${form.instagram.trim()}`,
    `Why me: ${form.why.trim()}`,
  ].filter(Boolean).join('\n');

  // The links only open once the needed fields are filled in.
  const check = (event) => {
    if (!ok) {
      event.preventDefault();
      setTried(true);
    }
  };

  return (
    <div className="container careers-page">
      <Seo
        title="Careers & Internship at Preeti & You"
        description="Join Preeti & You as a Social Media & CRM intern for 3 months. Work closely with the founder and get a completion certificate, a gift hamper and appreciation money."
        path="/careers"
        schema={[jobSchema(), breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Careers', path: '/careers' }])]}
      />
      <Breadcrumbs items={[{ label: 'Careers' }]} />

      <section className="cr-hero">
        <span className="cr-badge"><Sparkles size={14} /> We&apos;re hiring an intern</span>
        <h1>Grow with <span>Preeti &amp; You</span></h1>
        <p>We&apos;re a small, creative gifting brand from Delhi NCR. Join us for 3 months, learn how a brand is built from the inside, and make gifts that make people smile.</p>
        <a className="btn btn-primary" href="#apply">Apply now</a>
      </section>

      <section className="cr-job" aria-labelledby="cr-role">
        <div className="cr-job-head">
          <div>
            <p className="cr-label">Open position</p>
            <h2 id="cr-role">{INTERNSHIP.title}</h2>
          </div>
          <span className="cr-open">Open</span>
        </div>
        <ul className="cr-facts">
          <li><Clock size={15} /> {INTERNSHIP.duration}</li>
          <li><MapPin size={15} /> {INTERNSHIP.location}</li>
          <li><CalendarDays size={15} /> Start: as soon as possible</li>
        </ul>

        <h3>What you get after completion</h3>
        <div className="cr-perks">
          {INTERNSHIP.perks.map(([icon, t, d]) => (
            <div key={t}>{icon}<b>{t}</b><p>{d}</p></div>
          ))}
        </div>

        <h3>What you&apos;ll do</h3>
        <div className="cr-work">
          {INTERNSHIP.work.map(([t, items]) => (
            <div key={t}>
              <b>{t}</b>
              <ul>{items.map((i) => <li key={i}><Check size={14} /> {i}</li>)}</ul>
            </div>
          ))}
        </div>

        <h3>Who we&apos;re looking for</h3>
        <ul className="cr-look">{INTERNSHIP.lookFor.map((i) => <li key={i}><Check size={14} /> {i}</li>)}</ul>
      </section>

      <section className="cr-steps" aria-labelledby="cr-how">
        <h2 id="cr-how">How it works</h2>
        <ol>
          {STEPS.map(([t, d], i) => <li key={t}><span>{i + 1}</span><b>{t}</b><p>{d}</p></li>)}
        </ol>
      </section>

      <section className="cr-apply" id="apply" aria-labelledby="cr-apply-h">
        <h2 id="cr-apply-h">Apply for the internship</h2>
        <p>Fill this in and send it to us on WhatsApp or email. It takes a minute.</p>
        <div className="cr-form">
          <label>Full name *<input className="input" value={form.name} onChange={set('name')} autoComplete="name" /></label>
          <label>Mobile number *<input className="input" value={form.phone} onChange={set('phone')} inputMode="numeric" autoComplete="tel" placeholder="10-digit number" /></label>
          <label>City *<input className="input" value={form.city} onChange={set('city')} autoComplete="address-level2" /></label>
          <label>College / course<input className="input" value={form.college} onChange={set('college')} /></label>
          <label className="wide">Instagram or portfolio link<input className="input" value={form.instagram} onChange={set('instagram')} placeholder="@yourhandle or a link to your work" /></label>
          <label className="wide">Why do you want this internship? *<textarea className="input" rows={3} value={form.why} onChange={set('why')} placeholder="A few lines about you and what you enjoy creating" /></label>
        </div>
        {tried && !ok && (
          <p className="cr-err" role="alert">Please add your name, a 10-digit mobile number, your city and a few words on why you want to join.</p>
        )}
        <div className="cr-apply-btns">
          <a
            className="btn btn-primary"
            href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            onClick={check}
          ><MessageCircle size={16} /> Send on WhatsApp</a>
          <a
            className="btn btn-outline"
            href={`mailto:${SITE.email}?subject=${encodeURIComponent(`Internship application: ${INTERNSHIP.title}`)}&body=${encodeURIComponent(message)}`}
            onClick={check}
          ><Mail size={16} /> Send by email</a>
        </div>
        <p className="small text-muted">Follow us on <a className="link" href={SITE.instagram} target="_blank" rel="noreferrer">@preetiandyou</a> to see the kind of work you&apos;ll do. Want to know more about us? Read <Link className="link" to="/about">our story</Link>.</p>
      </section>
    </div>
  );
}
