import { useEffect, useRef, useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { MOMENT_PRICE } from '../../data/moments';
import { momentApi } from '../../lib/momentApi';
import { openRazorpay } from '../../lib/razorpay';

const ASK = 'https://wa.me/917303757736?text=';

/** Pay for a gift on the page (UPI, card, netbanking). The gift is live as soon as the payment is checked. */
export default function PayForGift({ data, code, k, name, className, onPaid }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [stuck, setStuck] = useState(null); // paid, but not confirmed yet
  const paid = useRef(onPaid);
  useEffect(() => { paid.current = onPaid; }, [onPaid]);

  // They may have paid in their UPI app and lost this page: look for that payment.
  const { payStarted, pay } = data;
  useEffect(() => {
    if (!payStarted || pay !== 'on') return;
    momentApi('paid', { code, key: k }).then((out) => { if (out.paid) paid.current(); }).catch(() => { /* the button is still there */ });
  }, [payStarted, pay, code, k]);

  const confirm = async (proof) => {
    setBusy('Checking your payment…');
    setError('');
    try {
      const out = await momentApi('paid', { code, key: k, ...proof });
      if (!out.paid) throw new Error('We could not find the payment yet. Please try again in a minute.');
      setStuck(null);
      paid.current();
    } catch (err) {
      setStuck(proof);
      setError(`Not switched on yet. ${err.message}`);
    } finally {
      setBusy('');
    }
  };

  const start = async () => {
    setBusy('Opening payment…');
    setError('');
    let proof;
    try {
      const order = await momentApi('payOrder', { code, key: k });
      proof = await openRazorpay({
        keyId: order.keyId, orderId: order.orderId, amount: order.amount, description: name,
        prefill: order.phone ? { contact: `+91${order.phone}` } : {}, onFailed: setError,
      });
    } catch (err) {
      setBusy('');
      if (err.code === 'live') paid.current();
      else if (err.code !== 'cancelled') setError(err.message);
      return;
    }
    await confirm(proof);
  };

  if (pay !== 'on') return <p className="mo-paynote">Online payment opens soon. Your gift is saved: keep this page's link and come back.</p>;
  return (
    <>
      <button type="button" className={className} onClick={() => (stuck ? confirm(stuck) : start())} disabled={Boolean(busy)}>
        {busy ? <><Loader2 className="spin" size={15} /> {busy}</> : stuck ? 'Check my payment again' : <><Lock size={15} /> Pay ₹{MOMENT_PRICE} and switch it on</>}
      </button>
      {error && <p className="mo-paynote" role="alert">{error} {stuck && <a href={`${ASK}${encodeURIComponent(`GIFT I paid for my digital gift ${code} but it is not switched on yet.`)}`} target="_blank" rel="noreferrer">Get help</a>}</p>}
    </>
  );
}
