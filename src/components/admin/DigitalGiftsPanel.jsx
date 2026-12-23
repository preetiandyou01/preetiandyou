import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Power, RefreshCw, Search, Send, Smartphone } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi, inr } from '../../lib/adminApi';

const LABEL = { preview: 'Waiting for payment', live: 'Live', off: 'Switched off', expired: 'Expired' };
const giftLink = (code) => `${window.location.origin}/m/${code}`;
/** WhatsApp message to the customer (the sender) with the link to pass on. */
function customerMessage(m) {
  const wedding = m.occasion === 'wedding';
  const lines = [
    `Hi ${m.fromName || ''}! Your ${m.name} for ${m.toName} is live 🎉`,
    wedding ? 'Your invitation:' : `Send this link to ${m.toName}:`,
    giftLink(m.code),
  ];
  if (m.opensAt && new Date(m.opensAt) > new Date()) lines.push(`It opens on ${new Date(m.opensAt).toLocaleString('en-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}; before that they see a countdown.`);
  if (m.password) lines.push(m.passcode ? `It is locked with your password "${m.passcode}". Tell them the password separately.` : 'It is locked with your password, so tell them the password separately.');
  lines.push(`${wedding ? 'Add your guests and send each one their own link from the private link you got when you made it. It works until a month after the wedding.' : 'It stays live for 90 days.'} Thank you for choosing Preeti & You!`);
  return lines.join('\n');
}
const sendToCustomer = (m) => `https://wa.me/91${m.sender.phone}?text=${encodeURIComponent(customerMessage(m))}`;

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

/** Admin > Digital gifts: gifts built on /digital-gifts. Switch one on when its ₹199 arrives. */
export default function DigitalGiftsPanel({ onCount }) {
  const { data, error, loading, reload, setData } = useAdminQuery('moments.list');
  const [filter, setFilter] = useState('preview');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);

  const all = useMemo(() => data?.moments || [], [data]);
  const q = query.trim().toUpperCase();
  const shown = all.filter((m) => (filter === 'all' || m.status === filter)
    && (!q || m.code.includes(q.replace(/[^A-Z0-9]/g, '')) || `${m.toName} ${m.fromName} ${m.sender?.phone}`.toUpperCase().includes(q)));
  const count = (s) => all.filter((m) => m.status === s).length;

  const replace = (moment) => setData((d) => {
    const moments = d.moments.map((m) => (m.code === moment.code ? moment : m));
    onCount?.(moments.filter((m) => m.status === 'preview').length);
    return { ...d, moments };
  });

  const activate = async (m) => {
    if (!window.confirm(`Payment of ${inr(data.price)} received for ${m.code} (${m.name} for ${m.toName})?\n\nThis switches ${m.occasion === 'wedding' ? 'the invitation on until a month after the wedding (at least 90 days)' : 'the gift on for 90 days'} and adds a paid order.`)) return;
    setBusy(m.code);
    try {
      const { moment } = await adminApi('moments.activate', { code: m.code });
      replace(moment);
      setNotice({ type: 'success', text: `${m.code} is live (order ${moment.orderName}). Now send the link to the customer.`, link: m.sender?.phone ? sendToCustomer({ ...m, ...moment }) : '' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy('');
    }
  };

  const copyText = async (text, done) => {
    try { await navigator.clipboard.writeText(text); setNotice({ type: 'success', text: done }); } catch { setNotice({ type: 'success', text }); }
  };

  const copyLink = async (m) => {
    try {
      await navigator.clipboard.writeText(giftLink(m.code));
      setNotice({ type: 'success', text: `Copied: ${giftLink(m.code)}` });
    } catch {
      setNotice({ type: 'success', text: `Gift link: ${giftLink(m.code)}` });
    }
  };

  const setStatus = async (m, status) => {
    setBusy(m.code);
    try {
      const { moment } = await adminApi('moments.status', { code: m.code, status });
      replace(moment);
      setNotice({ type: 'success', text: `${m.code}: ${LABEL[moment.status]}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Digital gifts" hint={`Gifts made on /digital-gifts. When someone pays ${inr(data?.price || 199)} on the website, their gift is switched on by itself. If someone pays you another way, find their gift code here and press "Payment received".`}>
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {notice?.link && <p className="lead-kits"><a className="btn btn-primary btn-sm" href={notice.link} target="_blank" rel="noreferrer"><Send size={14} /> Send the link to the customer on WhatsApp</a></p>}
      <LoadError error={error} onRetry={reload} />

      <label className="dgp-search">
        <Search size={16} />
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Gift code, name or mobile" aria-label="Search digital gifts" />
      </label>
      <div className="biz-chips">
        {[['preview', `Waiting for payment (${count('preview')})`], ['live', `Live (${count('live')})`], ['expired', `Expired (${count('expired')})`], ['off', `Off (${count('off')})`], ['all', `All (${all.length})`]].map(([k, label]) => (
          <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      {loading && !data && <Loading />}
      {data && !shown.length && (
        <section className="biz-card">
          <Empty icon={<Smartphone size={22} />} title={all.length ? 'Nothing here' : 'No digital gifts yet'}>
            {all.length ? 'Try another filter or search.' : 'Share www.preetiandyou.com/digital-gifts on Instagram and WhatsApp.'}
          </Empty>
        </section>
      )}

      <div className="lead-list">
        {shown.map((m) => (
          <article key={m.code} className={`biz-card dgp-card s-${m.status}`}>
            <div className="biz-card-head">
              <div>
                <h2>{m.name} for {m.toName} <span className={`biz-badge dgp-${m.status}`}>{LABEL[m.status]}</span></h2>
                <small className="lead-meta">Code <b>{m.code}</b> · from {m.fromName} · made {when(m.createdAt)}</small>
              </div>
            </div>
            <dl className="lead-facts">
              <div><dt>Mobile</dt><dd>{m.sender?.phone || '—'}</dd></div>
              <div><dt>Photos</dt><dd>{m.photos}</dd></div>
              <div><dt>Opens</dt><dd>{m.opensAt ? when(m.opensAt) : 'Right away'}</dd></div>
              <div><dt>Paid</dt><dd>{m.paidAt ? `${when(m.paidAt)}${m.orderName ? ` · ${m.orderName}` : ''}` : '—'}</dd></div>
              <div><dt>Live until</dt><dd>{m.expiresAt ? when(m.expiresAt) : '—'}</dd></div>
              {m.status === 'live' && <div><dt>Gift link</dt><dd><a className="link" href={`/m/${m.code}`} target="_blank" rel="noreferrer">{giftLink(m.code).replace(/^https?:\/\//, '')}</a></dd></div>}
              {m.password && (
                <div><dt>Password</dt><dd>{m.passcode
                  ? <><b className="dgp-pass">{m.passcode}</b> <button type="button" className="link" onClick={() => copyText(m.passcode, 'Password copied')}>Copy</button></>
                  : 'Set before passwords were saved (ask the customer)'}</dd></div>
              )}
              {m.rsvps > 0 && <div><dt>RSVPs</dt><dd>{m.rsvps}</dd></div>}
              {m.answer && <div><dt>Their answer</dt><dd>{m.answer.value}</dd></div>}
            </dl>
            <div className="lead-actions">
              {m.status === 'preview' && (
                <button type="button" className="btn btn-primary btn-sm" disabled={busy === m.code} onClick={() => activate(m)}><Check size={14} /> Payment received</button>
              )}
              {m.sender?.phone && <a className="btn btn-outline btn-sm" href={`https://wa.me/91${m.sender.phone}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>}
              {m.status === 'live' && m.sender?.phone && <a className="btn btn-primary btn-sm" href={sendToCustomer(m)} target="_blank" rel="noreferrer"><Send size={14} /> Send link on WhatsApp</a>}
              {m.status === 'live' && <button type="button" className="btn btn-outline btn-sm" onClick={() => copyLink(m)}><Copy size={14} /> Copy link</button>}
              {(m.status === 'live' || m.status === 'expired') && <a className="btn btn-outline btn-sm" href={`/m/${m.code}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open</a>}
              {m.status === 'live' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy === m.code} onClick={() => setStatus(m, 'off')}><Power size={14} /> Switch off</button>}
              {m.status === 'off' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy === m.code} onClick={() => setStatus(m, m.paidAt ? 'live' : 'preview')}><Power size={14} /> Switch back on</button>}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
