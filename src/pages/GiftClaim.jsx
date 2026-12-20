import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Gift, PartyPopper, Clock, ShieldCheck, Truck } from 'lucide-react';
import { Seo } from '../lib/seo';
import AddressForm from '../components/AddressForm';
import { blankAddress, deliveryWindow } from '../lib/checkoutAddress';
import { giftApi } from '../lib/giftApi';

const WHATSAPP = 'https://wa.me/917303757736?text=GIFT';

/** /gift: type a gift code. */
function EnterCode() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return (
    <div className="container gc-page">
      <Seo title="Claim your gift" description="Got a gift code from Preeti & You? Enter it here and add your delivery address." path="/gift" />
      <div className="gc-card">
        <div className="gl-done-icon"><Gift size={34} /></div>
        <h1>Got a gift code?</h1>
        <p>Enter the code from your gift link to claim it and add your address.</p>
        <form className="gc-code" onSubmit={(e) => { e.preventDefault(); if (clean.length === 10) navigate(`/gift/${clean}`); }}>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 7KQ2MXP9RA" aria-label="Gift code" maxLength={14} autoCapitalize="characters" />
          <button className="btn btn-primary" disabled={clean.length !== 10}>Claim gift</button>
        </form>
        <p className="small text-muted">Want to send one? Add gifts to your bag and choose <b>Send as a gift link</b> at checkout. <Link className="link" to="/shop">Shop gifts</Link></p>
      </div>
    </div>
  );
}

/** /gift/:code: see the gift and add your address. */
export default function GiftClaim() {
  const { code } = useParams();
  const [gift, setGift] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [claimed, setClaimed] = useState(null);

  useEffect(() => {
    if (!code) return undefined;
    let live = true;
    giftApi('view', { code })
      .then((data) => { if (live) setGift(data.gift); })
      .catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [code]);

  if (!code) return <EnterCode />;

  const claim = async (address) => {
    setSaving(true);
    setError('');
    try {
      const done = await giftApi('claim', { code, address });
      setClaimed({ ...done, city: address.city_district });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message);
      if (e.status === 409 || e.status === 410) setGift((g) => ({ ...g, status: e.status === 409 ? 'claimed' : 'expired' }));
    } finally {
      setSaving(false);
    }
  };

  const eta = deliveryWindow();
  const head = <Seo title="You've got a gift! 🎁" description="Someone sent you a gift from Preeti & You. Add your address to receive it." noindex />;

  if (!gift && !error) return <div className="container gc-page">{head}<div className="gc-card"><p>Opening your gift…</p></div></div>;
  if (!gift) {
    return (
      <div className="container gc-page">{head}
        <div className="gc-card">
          <h1>Gift not found</h1>
          <p>{error}</p>
          <Link className="btn btn-primary" to="/gift">Enter the code again</Link>
        </div>
      </div>
    );
  }

  if (claimed || gift.status === 'claimed') {
    return (
      <div className="container gc-page">{head}
        <div className="gc-card">
          <div className="gl-done-icon"><PartyPopper size={34} /></div>
          <h1>{claimed ? 'Yay! Your gift is on its way to you' : 'This gift has been claimed'}</h1>
          {claimed
            ? <p>We&apos;ll make and send it to {claimed.city}. It usually arrives in 4–7 working days ({eta.from} – {eta.to}). Order <b>{claimed.orderName}</b>.</p>
            : <p>The address for this gift was already added. Questions? Message us on WhatsApp.</p>}
          <p className="small text-muted">Say thank you to {gift.from} 💝</p>
          <div className="gc-btns">
            <Link className="btn btn-primary" to="/shop">Explore Preeti &amp; You</Link>
            <a className="btn btn-outline" href={WHATSAPP} target="_blank" rel="noreferrer">WhatsApp us</a>
          </div>
        </div>
      </div>
    );
  }

  if (gift.status !== 'waiting') {
    return (
      <div className="container gc-page">{head}
        <div className="gc-card">
          <div className="gl-done-icon"><Clock size={34} /></div>
          <h1>This gift link has {gift.status === 'expired' ? 'expired' : 'been closed'}</h1>
          <p>Please ask {gift.from} to message us, and we&apos;ll sort it out.</p>
          <a className="btn btn-primary" href={WHATSAPP} target="_blank" rel="noreferrer">WhatsApp us</a>
        </div>
      </div>
    );
  }

  return (
    <div className="container gc-page">{head}
      <section className="gc-hero">
        <div className="gl-done-icon"><Gift size={34} /></div>
        <p className="gc-eyebrow">A gift for {gift.to}</p>
        <h1>{gift.from} sent you a gift! 🎁</h1>
        {gift.message && <blockquote className="gc-note">“{gift.message}”<span>— {gift.from}</span></blockquote>}
      </section>

      <div className="gc-layout">
        <section className="card card-body gc-items" aria-label="Your gift">
          {gift.surprise ? (
            <div className="gc-mystery">
              <span>🤫</span>
              <b>It&apos;s a surprise!</b>
              <p>{gift.itemCount} {gift.itemCount === 1 ? 'gift' : 'gifts'} inside. You&apos;ll see when it arrives.</p>
            </div>
          ) : gift.items.map((item, i) => (
            <div className="ck-item" key={`${item.title}-${i}`}>
              {item.image ? <img src={item.image} alt="" /> : <span className="gc-noimg"><Gift size={22} /></span>}
              <div><b>{item.title}</b><span className="small text-muted">{item.variant ? `${item.variant} · ` : ''}Qty {item.quantity}</span></div>
            </div>
          ))}
          <p className="ck-eta"><Truck size={13} /> Free delivery · arrives in about 4–7 working days</p>
          <p className="small text-muted gl-private"><ShieldCheck size={13} /> Your address is only used for delivery. {gift.from} will not see it.</p>
        </section>

        <div>
          <AddressForm
            initial={{ ...blankAddress, fullname: gift.to }}
            guest={false}
            canDefault={false}
            showType={false}
            title="Where should we send it?"
            submitLabel="Claim my gift"
            saving={saving}
            onSave={claim}
          />
          {error && <p className="ck-err gc-err" role="alert">{error}</p>}
          <p className="small text-muted">Please claim by {new Date(gift.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.</p>
        </div>
      </div>
    </div>
  );
}
