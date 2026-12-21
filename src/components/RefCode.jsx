import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

// A creator's share link, e.g. preetiandyou.com/?code=RIYA10 (or any page with ?code=...):
// put the code on the bag so the follower's discount (and the creator's commission) is
// applied at checkout, then tidy the address bar.
const clean = (value) => {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
  return /^[A-Z][A-Z0-9]{3,14}$/.test(code) ? code : '';
};

export default function RefCode() {
  const { search, pathname, hash } = useLocation();
  const navigate = useNavigate();
  const { holdCoupon, toast, loading } = useStore();
  const done = useRef('');

  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(search);
    const code = clean(params.get('code') || params.get('ref'));
    if (!code || done.current === code) return;
    done.current = code;
    holdCoupon(code).then((ok) => {
      if (ok) toast(`Code ${code} added: your discount is applied at checkout.`, 'success');
    });
    params.delete('code');
    params.delete('ref');
    const rest = params.toString();
    navigate(`${pathname}${rest ? `?${rest}` : ''}${hash}`, { replace: true });
  }, [search, pathname, hash, loading, holdCoupon, toast, navigate]);

  return null;
}
