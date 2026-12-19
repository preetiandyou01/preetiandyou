import { useMemo, useState } from 'react';
import { Briefcase, Download, KeyRound, Mail, MessageCircle, Phone, RefreshCw, Trash2 } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi } from '../../lib/adminApi';
import { KIT_BY_HANDLE } from '../../data/joineeKits';

const STATUSES = [
  ['new', 'New'], ['contacted', 'Contacted'], ['quoted', 'Quote sent'], ['won', 'Won'], ['lost', 'Lost'],
];
const KIT_LABEL = {
  'new-joinee': 'New joinee kits', festive: 'Festive / Diwali', 'work-anniversary': 'Work anniversary', event: 'Event / offsite', other: 'Other',
};
const BUDGET_LABEL = {
  'under-500': 'Under ₹500', '500-1000': '₹500–1,000', '1000-2000': '₹1,000–2,000', '2000-3500': '₹2,000–3,500', '3500-plus': '₹3,500+', 'not-sure': 'Not sure',
};
const kitNames = (kits) => (Array.isArray(kits) ? kits.map((h) => KIT_BY_HANDLE[h]?.short || h) : []);
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const day = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const waNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
};

/** Admin > Leads: corporate and new joinee kit enquiries sent from the website form. */
export default function LeadsPanel({ onCount }) {
  const { data, error, loading, reload, setData } = useAdminQuery('leads.list');
  const [filter, setFilter] = useState('open');
  const [notes, setNotes] = useState({});
  const [notice, setNotice] = useState(null);

  const leads = useMemo(() => data?.leads || [], [data]);
  const shown = leads.filter((l) => (filter === 'all' ? true : filter === 'open' ? !['won', 'lost'].includes(l.status) : l.status === filter));
  const count = (s) => leads.filter((l) => l.status === s).length;

  const replace = (lead) => setData((d) => {
    const next = { ...d, leads: d.leads.map((l) => (l.id === lead.id ? lead : l)) };
    next.newCount = next.leads.filter((l) => l.status === 'new').length;
    onCount?.(next.newCount);
    return next;
  });

  const save = async (lead, patch) => {
    try {
      const { lead: saved } = await adminApi('leads.update', { id: lead.id, ...patch });
      replace(saved);
      if (patch.note !== undefined) setNotes((n) => { const x = { ...n }; delete x[lead.id]; return x; });
      setNotice({ type: 'success', text: `${saved.company}: saved.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  // Company login (set by the company with its enquiry): reset link and on/off.
  const loginLink = async (lead) => {
    try {
      const { url, days } = await adminApi('leads.loginLink', { email: lead.email, origin: window.location.origin });
      const wa = `https://wa.me/${waNumber(lead.phone)}?text=${encodeURIComponent(`Hi ${lead.name}, here is the link to set a new password for your ${lead.company} account on Preeti & You (valid ${days} days): ${url}`)}`;
      try { await navigator.clipboard.writeText(url); } catch { /* clipboard blocked */ }
      setNotice({ type: 'success', text: `${lead.company}: reset link copied (valid ${days} days). Send it only to this company.`, link: wa });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const setLogin = async (lead, disabled) => {
    try {
      await adminApi('leads.loginDisabled', { email: lead.email, disabled });
      setData((d) => ({ ...d, leads: d.leads.map((l) => (l.email === lead.email ? { ...l, login: disabled ? 'off' : 'on' } : l)) }));
      setNotice({ type: 'success', text: `${lead.company}: login turned ${disabled ? 'off' : 'on'}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const remove = async (lead) => {
    if (!window.confirm(`Delete the enquiry from ${lead.company}? This cannot be undone.`)) return;
    try {
      await adminApi('leads.delete', { id: lead.id });
      setData((d) => ({ ...d, leads: d.leads.filter((l) => l.id !== lead.id) }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const exportCsv = () => {
    const head = ['Date', 'Company', 'Name', 'Email', 'Phone', 'City', 'Kit', 'Quantity', 'Budget per kit', 'Needed by', 'Logo', 'Shortlisted kits', 'Status', 'Message', 'Note'];
    const rows = shown.map((l) => [when(l.createdAt), l.company, l.name, l.email, l.phone, l.city, KIT_LABEL[l.kitType] || l.kitType, l.quantity, BUDGET_LABEL[l.budget] || l.budget, l.neededBy, l.branding ? 'Yes' : 'No', kitNames(l.kits).join('; '), l.status, l.message, l.note]);
    const csv = [head, ...rows].map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'corporate-leads.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Leads" hint="Companies that asked for new joinee kits or bulk gifts on the website (/corporate/new-joinee-kits). Reply fast: most companies ask 2–3 vendors.">
        <button type="button" className="btn btn-outline" onClick={exportCsv} disabled={!shown.length}><Download size={15} /> Excel (CSV)</button>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {notice?.link && <p className="lead-kits"><a className="link" href={notice.link} target="_blank" rel="noreferrer">Send the reset link on WhatsApp</a></p>}
      <LoadError error={error} onRetry={reload} />

      <div className="biz-chips">
        {[['open', `Open (${leads.length - count('won') - count('lost')})`], ...STATUSES.map(([k, label]) => [k, `${label} (${count(k)})`]), ['all', `All (${leads.length})`]].map(([k, label]) => (
          <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      {loading && !data && <Loading />}
      {data && !shown.length && (
        <section className="biz-card">
          <Empty icon={<Briefcase size={22} />} title={leads.length ? 'No leads here' : 'No enquiries yet'}>
            {leads.length ? 'Try another filter.' : 'Share www.preetiandyou.com/corporate/new-joinee-kits with HR teams on LinkedIn and WhatsApp.'}
          </Empty>
        </section>
      )}

      <div className="lead-list">
        {shown.map((l) => {
          const wa = `https://wa.me/${waNumber(l.phone)}?text=${encodeURIComponent(`Hi ${l.name}, this is Preeti & You. Thank you for your enquiry about ${l.quantity} ${(KIT_LABEL[l.kitType] || 'gift kits').toLowerCase()} for ${l.company}.`)}`;
          const noteDraft = notes[l.id] ?? l.note;
          return (
            <article key={l.id} className={`biz-card lead-card s-${l.status}`}>
              <div className="biz-card-head">
                <div>
                  <h2>{l.company}</h2>
                  <small className="lead-meta">{l.name}{l.city ? ` · ${l.city}` : ''} · {when(l.createdAt)}</small>
                </div>
                <select className="input lead-status" value={l.status} onChange={(e) => save(l, { status: e.target.value })} aria-label={`Status for ${l.company}`}>
                  {STATUSES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </div>
              <dl className="lead-facts">
                <div><dt>Kit</dt><dd>{KIT_LABEL[l.kitType] || l.kitType}</dd></div>
                <div><dt>Quantity</dt><dd>{l.quantity}</dd></div>
                <div><dt>Budget / kit</dt><dd>{BUDGET_LABEL[l.budget] || l.budget}</dd></div>
                <div><dt>Needed by</dt><dd>{day(l.neededBy) || '—'}</dd></div>
                <div><dt>Company logo</dt><dd>{l.branding ? 'Yes' : 'No'}</dd></div>
                <div><dt>Company login</dt><dd>{l.login === 'on' ? 'Active' : l.login === 'off' ? 'Turned off' : 'None'}</dd></div>
              </dl>
              {kitNames(l.kits).length > 0 && (
                <p className="lead-kits"><strong>Shortlisted:</strong> {kitNames(l.kits).join(', ')}</p>
              )}
              {l.message && <p className="lead-message">{l.message}</p>}
              <div className="lead-actions">
                <a className="btn btn-primary btn-sm" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>
                <a className="btn btn-outline btn-sm" href={`tel:${l.phone}`}><Phone size={14} /> {l.phone}</a>
                <a className="btn btn-outline btn-sm" href={`mailto:${l.email}?subject=${encodeURIComponent(`Your gift kit enquiry – Preeti & You`)}`}><Mail size={14} /> {l.email}</a>
                {l.login && l.login !== 'none' && (
                  <>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => loginLink(l)}><KeyRound size={14} /> Password reset link</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLogin(l, l.login === 'on')}>{l.login === 'on' ? 'Turn off login' : 'Turn on login'}</button>
                  </>
                )}
                <button type="button" className="biz-icon-btn" onClick={() => remove(l)} aria-label={`Delete enquiry from ${l.company}`}><Trash2 size={15} /></button>
              </div>
              <div className="lead-note">
                <textarea className="input" rows={2} value={noteDraft} placeholder="Private note (quote sent, samples, follow-up date…)" onChange={(e) => setNotes((n) => ({ ...n, [l.id]: e.target.value }))} aria-label={`Note for ${l.company}`} />
                {notes[l.id] !== undefined && notes[l.id] !== l.note && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => save(l, { note: notes[l.id] })}>Save note</button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
