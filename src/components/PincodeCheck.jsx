import { useState } from 'react';
import { Truck, MapPin } from 'lucide-react';
import { deliveryEstimate, validPincode, MAKING_DAYS } from '../lib/pincode';
import { read, write } from '../lib/storage';

// Remembered on this device only, so the next product shows dates straight away.
export const PINCODE_KEY = 'preetiandyou.pincode';

/** "Check delivery": type a PIN code, see the standard delivery dates for it. */
export default function PincodeCheck({ personalised = false }) {
  const saved = read(PINCODE_KEY, '');
  const [pin, setPin] = useState(saved);
  const [checked, setChecked] = useState(validPincode(saved) ? saved : '');
  const [editing, setEditing] = useState(!validPincode(saved));
  const [error, setError] = useState('');

  const check = (e) => {
    e.preventDefault();
    if (!validPincode(pin)) { setError('Enter a valid 6-digit PIN code.'); return; }
    setError('');
    setChecked(pin);
    setEditing(false);
    write(PINCODE_KEY, pin);
  };

  const eta = checked ? deliveryEstimate(checked, { personalised }) : null;

  return (
    <div className="pin-check">
      <div className="pin-check-head"><MapPin size={16} strokeWidth={1.8} /><b>Check delivery date</b></div>
      {editing || !eta ? (
        <form className="pin-check-form" onSubmit={check} noValidate>
          <input
            className="input"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            placeholder="Enter PIN code"
            aria-label="PIN code"
            value={pin}
            onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
          />
          <button type="submit" className="btn btn-outline">Check</button>
        </form>
      ) : (
        <div className="pin-check-result">
          <Truck size={18} strokeWidth={1.6} />
          <span>
            Delivery by <b>{eta.from} – {eta.to}</b>
            <small>
              To {eta.info.pin} ({eta.info.city}) · Standard delivery, {eta.minDays}–{eta.maxDays} days
              {personalised && ` incl. ${MAKING_DAYS} days to make your gift`}
            </small>
          </span>
          <button type="button" className="pin-check-change" onClick={() => setEditing(true)}>Change</button>
        </div>
      )}
      {error && <p className="pin-check-error" role="alert">{error}</p>}
      {!eta && !error && <p className="pin-check-note">We ship from Delhi NCR. Delhi NCR in 2–3 days, most of India in 4–7 days.</p>}
    </div>
  );
}
