import { AlertTriangle, RefreshCw } from 'lucide-react';

export function PanelHead({ title, hint, children }) {
  return (
    <div className="biz-head">
      <div>
        <h1>{title}</h1>
        {hint && <p>{hint}</p>}
      </div>
      {children && <div className="biz-head-actions">{children}</div>}
    </div>
  );
}

export function LoadError({ error, onRetry }) {
  if (!error) return null;
  const setup = error.code === 'setup_required' || error.code === 'shopify_auth' || error.code === 'missing_scope';
  return (
    <div className="biz-error">
      <AlertTriangle size={18} />
      <div>
        <b>{setup ? 'Shopify is not connected yet' : 'Could not load'}</b>
        <p>{error.message}</p>
        {setup && <p>Open the <b>Setup</b> tab and follow the steps.</p>}
      </div>
      {onRetry && !setup && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}><RefreshCw size={14} /> Try again</button>
      )}
    </div>
  );
}

export function Loading({ label = 'Loading…' }) {
  return <div className="biz-loading"><span className="spinner" /> {label}</div>;
}

export function Notice({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className={`admin-notice ${notice.type === 'error' ? 'error' : 'success'}`} role="status">
      {notice.text}
      <button type="button" onClick={onClose} aria-label="Dismiss message">×</button>
    </div>
  );
}

export function StatusBadge({ status }) {
  const labels = { new: 'New', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
  return <span className={`biz-badge s-${status}`}>{labels[status] || status}</span>;
}

export function PaidBadge({ paid }) {
  return <span className={`biz-badge ${paid ? 'paid' : 'unpaid'}`}>{paid ? 'Paid' : 'Unpaid'}</span>;
}

export function Empty({ icon, title, children }) {
  return (
    <div className="biz-empty">
      {icon}
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  );
}
