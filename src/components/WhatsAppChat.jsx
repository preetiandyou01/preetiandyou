import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { chatFor, chatLink } from '../lib/whatsappChat';

const SEEN = 'preetiandyou.chatBubble';

function WhatsAppLogo() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.7L3 29l6.9-2.1c1.9 1 4 1.6 6.1 1.6 7 0 12.7-5.7 12.7-12.7C28.7 8.6 23 3 16 3Zm0 23.1c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.1 1.2 1.3-4-.3-.4c-1.1-1.7-1.6-3.6-1.6-5.6C5.5 9.8 10.2 5.2 16 5.2s10.5 4.6 10.5 10.4S21.8 26.1 16 26.1Zm5.8-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.5-1.6-.9-.8-1.6-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5.1-.2.1-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.7 5.1 2.8 1.1 3.4.9 4 .8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4Z" />
    </svg>
  );
}

/**
 * The floating WhatsApp button. Its message fits the page (the product, the
 * hamper builder, the bag...), and once per visit a small bubble says hello.
 */
export default function WhatsAppChat() {
  const { pathname } = useLocation();
  const { getProduct, cart } = useStore();
  const handle = /^\/products\/([^/]+)/.exec(pathname)?.[1];
  const product = handle ? getProduct(decodeURIComponent(handle)) : null;
  const cartCount = (cart?.lines || []).reduce((n, l) => n + (l.quantity || 0), 0);
  const { bubble } = chatFor({ pathname, product });
  const [showBubble, setShowBubble] = useState(false);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN) === '1'; } catch { /* private mode */ }
    if (seen) return undefined;
    const open = setTimeout(() => {
      // Not on top of the welcome offer popup.
      if (document.querySelector('.wo-backdrop')) return;
      setShowBubble(true);
      try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode */ }
    }, 4000);
    return () => clearTimeout(open);
  }, []);
  useEffect(() => {
    if (!showBubble) return undefined;
    const close = setTimeout(() => setShowBubble(false), 9000);
    return () => clearTimeout(close);
  }, [showBubble]);

  // Built on click so the message uses the page the shopper is on right now.
  const openChat = (e) => {
    e.currentTarget.href = chatLink({ pathname, product, title: document.title, cartCount });
    setShowBubble(false);
  };

  return (
    <div className="wa-chat">
      {showBubble && (
        <div className="wa-bubble" role="status">
          <button type="button" className="wa-bubble-x" onClick={() => setShowBubble(false)} aria-label="Close"><X size={13} /></button>
          <b>Preeti &amp; You</b>
          <span>{bubble}</span>
        </div>
      )}
      <a
        className="whatsapp-float"
        href={chatLink({ pathname, product, cartCount })}
        onClick={openChat}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with us on WhatsApp"
        title="Chat with us on WhatsApp"
      >
        <WhatsAppLogo />
        <span className="wa-online" aria-hidden="true" />
      </a>
    </div>
  );
}
