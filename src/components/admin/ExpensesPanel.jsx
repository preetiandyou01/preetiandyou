import { useMemo, useState } from 'react';
import { Download, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { Empty, LoadError, Loading, Notice, PanelHead } from './BizCommon';
import { adminApi, inr } from '../../lib/adminApi';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const monthOf = (date) => String(date).slice(0, 7);
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

export default function ExpensesPanel() {
  const { data, error, loading, reload, setData } = useAdminQuery('expenses.list');
  const sales = useAdminQuery('dashboard');
  const [form, setForm] = useState({ date: today(), category: '', amount: '', note: '' });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [month, setMonth] = useState(monthOf(today()));

  const expenses = useMemo(() => data?.expenses || [], [data]);
  const categories = data?.categories || [];
  const months = useMemo(() => [...new Set([monthOf(today()), ...expenses.map((e) => monthOf(e.date))])].sort().reverse(), [expenses]);
  const inMonth = expenses.filter((e) => monthOf(e.date) === month);
  const total = inMonth.reduce((a, e) => a + e.amount, 0);
  const byCat = categories
    .map((c) => ({ c, amount: inMonth.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0) }))
    .filter((x) => x.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const max = Math.max(1, ...byCat.map((x) => x.amount));
  const s = sales.data?.summary;
  const isThisMonth = month === monthOf(today());

  const add = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { expense } = await adminApi('expenses.add', { ...form, amount: Number(form.amount) });
      setData((d) => ({ ...d, expenses: [expense, ...(d?.expenses || [])] }));
      setForm((f) => ({ ...f, amount: '', note: '' }));
      setMonth(monthOf(expense.date));
      setNotice({ type: 'success', text: `Saved ${inr(expense.amount)} for ${expense.category}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e) => {
    if (!window.confirm(`Delete ${inr(e.amount)} (${e.category}) from ${e.date}?`)) return;
    try {
      await adminApi('expenses.delete', { id: e.id });
      setData((d) => ({ ...d, expenses: d.expenses.filter((x) => x.id !== e.id) }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const exportCsv = () => {
    const rows = [['Date', 'Category', 'Amount', 'Note'], ...inMonth.map((e) => [e.date, e.category, e.amount, e.note])];
    const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kharcha-${month}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="biz-panel">
      <PanelHead title="Kharcha & Profit" hint="Write down every business expense. Profit = sales − product cost − kharcha.">
        <button type="button" className="btn btn-outline" onClick={() => { reload(); sales.reload(); }} disabled={loading}><RefreshCw size={15} /> Refresh</button>
      </PanelHead>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      <LoadError error={error} onRetry={reload} />

      <div className="biz-grid-2">
        <form className="biz-card biz-form" onSubmit={add}>
          <h2>Add kharcha</h2>
          <div className="biz-fields">
            <label className="admin-field"><span>Date</span><input className="input" type="date" required value={form.date} max={today()} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            <label className="admin-field"><span>Amount ₹</span><input className="input" type="number" min="1" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="500" /></label>
            <div className="admin-field biz-wide">
              <span>Category</span>
              <div className="biz-chips">
                {categories.map((c) => (
                  <button key={c} type="button" className={form.category === c ? 'on' : ''} onClick={() => setForm({ ...form, category: c })}>{c}</button>
                ))}
              </div>
            </div>
            <label className="admin-field biz-wide"><span>Note (optional)</span><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. 50 gift boxes" /></label>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving || !form.category || !form.amount}><Plus size={15} /> {saving ? 'Saving…' : 'Save kharcha'}</button>
        </form>

        <section className="biz-card">
          <div className="biz-card-head">
            <h2>Month summary</h2>
            <select className="input biz-month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </div>
          {isThisMonth && s ? (
            <table className="biz-money">
              <tbody>
                <tr><td>Sales</td><td>{inr(s.monthSales)}</td></tr>
                <tr><td>Product cost</td><td>− {inr(s.monthProductCost)}</td></tr>
                <tr><td>Kharcha</td><td>− {inr(total)}</td></tr>
                <tr className={s.monthSales - s.monthProductCost - total < 0 ? 'loss' : 'profit'}><td>Profit</td><td>{inr(s.monthSales - s.monthProductCost - total)}</td></tr>
              </tbody>
            </table>
          ) : (
            <p className="biz-big">{inr(total)} <small>kharcha in {monthLabel(month)}</small></p>
          )}
          {byCat.length > 0 && (
            <ul className="biz-bars">
              {byCat.map(({ c, amount }) => (
                <li key={c}>
                  <span>{c}</span>
                  <div><i style={{ width: `${(amount / max) * 100}%` }} /></div>
                  <b>{inr(amount)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="biz-card">
        <div className="biz-card-head">
          <h2>{monthLabel(month)} · {inMonth.length} entries</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={!inMonth.length}><Download size={14} /> Excel (CSV)</button>
        </div>
        {loading && !data && <Loading />}
        {data && !inMonth.length && <Empty icon={<Wallet size={22} />} title="No kharcha this month">Add your first expense above.</Empty>}
        {inMonth.length > 0 && (
          <ul className="biz-list">
            {inMonth.map((e) => (
              <li key={e.id}>
                <div>
                  <b>{e.category}</b>
                  <span>{new Date(`${e.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{e.note ? ` · ${e.note}` : ''}</span>
                </div>
                <div className="biz-list-end row">
                  <b>{inr(e.amount)}</b>
                  <button type="button" className="biz-icon-btn" onClick={() => remove(e)} aria-label={`Delete ${e.category} ${e.amount}`}><Trash2 size={15} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
