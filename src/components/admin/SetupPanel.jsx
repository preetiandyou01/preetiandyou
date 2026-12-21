import { CheckCircle2, ExternalLink, RefreshCw, XCircle } from 'lucide-react';
import useAdminQuery from './useAdminQuery';
import { PanelHead } from './BizCommon';

const SCOPES = 'read_orders, write_orders, read_customers, write_customers, read_products, write_products, read_inventory, write_inventory, read_locations, read_metaobject_definitions, write_metaobject_definitions, read_metaobjects, write_metaobjects, read_publications, write_publications, read_content, write_content, read_files, write_files, read_discounts, write_discounts';

function SetupStatus() {
  const { data, error, loading, reload } = useAdminQuery('setup');
  const connected = Boolean(data?.shop);
  const missing = data?.missingScopes || [];
  return (
    <>
      <div className="biz-head-actions">
        <button type="button" className="btn btn-outline" onClick={reload} disabled={loading}><RefreshCw size={15} /> Check again</button>
      </div>
      <section className={`biz-card biz-check ${connected && !missing.length ? 'ok' : 'bad'}`}>
        {loading ? (
          <p>Checking…</p>
        ) : connected && !missing.length ? (
          <p><CheckCircle2 size={18} /> Connected to <b>{data.shop.name}</b>. Everything is ready.</p>
        ) : connected ? (
          <p><XCircle size={18} /> Connected to <b>{data.shop.name}</b>, but these permissions are missing: <code>{missing.join(', ')}</code></p>
        ) : (
          <p><XCircle size={18} /> Not connected: {error?.message}</p>
        )}
      </section>
    </>
  );
}

export default function SetupPanel({ local = false }) {
  return (
    <div className="biz-panel">
      <PanelHead title="Setup" hint="One-time steps to connect the admin to your Shopify store." />
      {local ? (
        <section className="biz-card biz-check bad">
          <p><XCircle size={18} /> Orders, customers, stock and kharcha need the Shopify connection. Follow the steps below once — after that they work from any phone or computer. Marketing and Site images already work.</p>
        </section>
      ) : (
        <SetupStatus />
      )}

      <section className="biz-card biz-steps">
        <h2>How to connect (about 10 minutes)</h2>
        <ol>
          <li>
            Open the <a href="https://dev.shopify.com/dashboard" target="_blank" rel="noreferrer">Shopify Dev Dashboard <ExternalLink size={12} /></a> with
            your store login → <b>Create app</b> → name it “Store admin”.
          </li>
          <li>In the app, create a version with these <b>Admin API scopes</b>:<code className="biz-code">{SCOPES}</code></li>
          <li>Under <b>Protected customer data</b>, allow name, email, phone and address (needed to show customers and orders).</li>
          <li>Release the version, then <b>Install</b> the app on your store (y3pxqz-xs).</li>
          <li>From the app’s <b>Settings</b>, copy the <b>Client ID</b> and <b>Client secret</b>.</li>
          <li>
            In <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer">Vercel <ExternalLink size={12} /></a> → your project → Settings → <b>Environment Variables</b>, add:
            <ul>
              <li><code>SHOPIFY_CLIENT_ID</code> = the Client ID</li>
              <li><code>SHOPIFY_CLIENT_SECRET</code> = the Client secret</li>
              <li><code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> = the email and a strong password you will use to sign in here</li>
            </ul>
          </li>
          <li>In Vercel → Deployments, click <b>Redeploy</b> on the latest one. Then come back and press <b>Check again</b>.</li>
        </ol>
        <p className="biz-muted">Keys stay in Vercel only. Never paste them into chat, code or WhatsApp.</p>
      </section>
    </div>
  );
}
