import { Link } from 'react-router-dom';
import { ChevronRight, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Breadcrumbs({ items = [] }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <ChevronRight size={12} />
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span>{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function SectionHead({ title, description, action, actionLabel = 'View All' }) {
  return (
    <div className="section-head">
      <div>
        <h2 className="section-title">{title}</h2>
        {description && <p className="section-desc">{description}</p>}
      </div>
      {(action || actionLabel) && (
        <Link className="link small" to={typeof action === 'string' ? action : '/shop'}>
          {actionLabel} <ChevronRight size={13} style={{ verticalAlign: 'middle' }} />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ icon = <ShoppingBag />, title, description, actionTo = '/shop', actionLabel = 'Continue Shopping' }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      <Link className="btn btn-primary" to={actionTo}>{actionLabel}</Link>
    </div>
  );
}

export function ToastHost() {
  const { toasts, dismissToast } = useStore();
  if (!toasts.length) return null;
  return (
    <div className="toast-host">
      {toasts.map((toast) => (
        <div className={`toast ${toast.type}`} key={toast.id}>
          <span>{toast.message}</span>
          <button onClick={() => dismissToast(toast.id)} aria-label="Dismiss"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function BreadcrumbAndTitle({ items, title, subtitle }) {
  return (
    <>
      <Breadcrumbs items={items} />
      <div className="page-head">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </>
  );
}
