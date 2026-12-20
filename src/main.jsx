import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/revamp.css';
import './styles/luxe.css';
import './styles/navbar.css';
import './styles/hamper.css';
import './styles/fresh.css';
import './styles/festive.css';
import './styles/landing.css';
import './styles/moments.css';

// index.html (and the pre-rendered product pages) carry fallback tags for crawlers
// that skip JavaScript. Remove them so each page's <Seo /> tags are the only ones.
document.querySelectorAll('[data-static-seo]').forEach((node) => node.remove());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
