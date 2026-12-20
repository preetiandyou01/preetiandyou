import { useState } from 'react';
import { X, Home, Briefcase } from 'lucide-react';
import { INDIAN_STATES, validateAddress, tidyAddress, cleanMobile } from '../lib/checkoutAddress';

// Delivery address form with checks under each field. Used by checkout and by
// the gift link page, where the receiver adds their own address.
const FIELDS = [
  { key: 'fullname', label: 'Name *', auto: 'name', section: 'contact' },
  { key: 'mobile', label: 'Mobile No *', auto: 'tel-national', inputMode: 'numeric', maxLength: 14, prefix: '+91', section: 'contact' },
  { key: 'email', label: 'Email *', auto: 'email', type: 'email', section: 'contact', guestOnly: true },
  { key: 'pincode', label: 'Pin Code *', auto: 'postal-code', inputMode: 'numeric', maxLength: 6, section: 'address' },
  { key: 'flatno', label: 'House / Flat No, Building *', auto: 'address-line1', section: 'address' },
  { key: 'area', label: 'Area, Street, Locality *', auto: 'address-line2', section: 'address' },
  { key: 'landmark', label: 'Landmark (optional)', section: 'address' },
  { key: 'city_district', label: 'City / District *', auto: 'address-level2', section: 'address', half: true },
];

export default function AddressForm({ initial, guest, canDefault, onCancel, onSave, saving, title, submitLabel = 'Save address', showType = true }) {
  const [form, setForm] = useState(initial);
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const errors = validateAddress(form, { needEmail: guest });
  const show = (key) => (tried || touched[key]) && errors[key];
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = (event) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) {
      document.querySelector('.ck-form .is-bad input, .ck-form .is-bad select')?.focus();
      return;
    }
    onSave(tidyAddress(form));
  };

  const input = (f) => (
    <div className={`ck-field ${f.half ? 'half' : ''} ${show(f.key) ? 'is-bad' : ''}`} key={f.key}>
      <label htmlFor={`ck-${f.key}`}>{f.label}</label>
      <div className={f.prefix ? 'ck-prefixed' : ''}>
        {f.prefix && <span>{f.prefix}</span>}
        <input
          id={`ck-${f.key}`}
          className="input"
          type={f.type || 'text'}
          inputMode={f.inputMode}
          maxLength={f.maxLength}
          autoComplete={f.auto}
          value={form[f.key]}
          onChange={(e) => set(f.key, f.key === 'pincode' ? e.target.value.replace(/\D/g, '') : e.target.value)}
          onBlur={() => {
            setTouched((t) => ({ ...t, [f.key]: true }));
            if (f.key === 'mobile') set('mobile', cleanMobile(form.mobile) || form.mobile);
          }}
          aria-invalid={Boolean(show(f.key))}
        />
      </div>
      {show(f.key) && <small className="ck-err">{errors[f.key]}</small>}
    </div>
  );

  return (
    <form className="ck-form card card-body" onSubmit={submit} noValidate>
      <div className="ck-form-head">
        <h2>{title || (initial.id ? 'Edit address' : 'Add new address')}</h2>
        {onCancel && <button type="button" className="ck-icon-btn" onClick={onCancel} aria-label="Close"><X size={18} /></button>}
      </div>
      <p className="ck-form-label">Contact details</p>
      {FIELDS.filter((f) => f.section === 'contact' && (guest || !f.guestOnly)).map(input)}
      <p className="ck-form-label">Address</p>
      <div className="ck-row">
        {FIELDS.filter((f) => f.section === 'address').map(input)}
        <div className={`ck-field half ${show('state') ? 'is-bad' : ''}`}>
          <label htmlFor="ck-state">State *</label>
          <select id="ck-state" className="input" autoComplete="address-level1" value={form.state} onChange={(e) => set('state', e.target.value)} onBlur={() => setTouched((t) => ({ ...t, state: true }))}>
            <option value="">Choose state</option>
            {INDIAN_STATES.map(([name]) => <option key={name} value={name}>{name}</option>)}
          </select>
          {show('state') && <small className="ck-err">{errors.state}</small>}
        </div>
      </div>
      {showType && <p className="ck-form-label">Save address as</p>}
      {showType && <div className="ck-types">
        {[['Home', <Home size={14} key="h" />], ['Work', <Briefcase size={14} key="w" />]].map(([type, icon]) => (
          <button type="button" key={type} className={form.type === type ? 'on' : ''} onClick={() => set('type', type)}>{icon} {type}</button>
        ))}
      </div>}
      {canDefault && (
        <label className="ck-check">
          <input type="checkbox" checked={Boolean(form.makeDefault)} onChange={(e) => set('makeDefault', e.target.checked)} /> Make this my default address
        </label>
      )}
      {tried && Object.keys(errors).length > 0 && <p className="ck-err" role="alert">Please fix the {Object.keys(errors).length === 1 ? 'field' : `${Object.keys(errors).length} fields`} marked in red.</p>}
      <div className="ck-form-btns">
        {onCancel && <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Please wait…' : submitLabel}</button>
      </div>
    </form>
  );
}

