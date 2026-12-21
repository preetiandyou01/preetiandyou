import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Truck, RefreshCcw, ShieldCheck, Headphones, Mail, Phone, MapPin, Gift, ArrowRight, ChevronDown } from 'lucide-react';

// Footer link groups. On phones each group folds into a tap-to-open list.
const LINK_GROUPS = [
  {
    title: 'Shop',
    links: [
      ['Shop All Gifts', '/shop'],
      ['Photo Frames', '/collections/photo-frames'],
      ['Gift Hampers', '/collections/gift-hampers'],
      ['Build Your Hamper', '/build-your-hamper'],
      ['Personalised Gifts', '/collections/personalised-gifts'],
      ['Jewellery & Accessories', '/collections/jewellery'],
      ['Crochet & Handmade', '/collections/crochet-gifts'],
      ['Portrait Sketches', '/collections/portrait-sketches'],
      ['Cards & Keepsakes', '/shop?category=cards-keepsakes'],
      ['Digital Gifts', '/digital-gifts'],
      ['Best Deals', '/shop?sort=discount'],
    ],
  },
  {
    title: 'By Recipient',
    links: [
      ['Gifts for Her', '/gifts/for-her'],
      ['Gifts for Him', '/gifts/for-him'],
      ['Gifts for Wife', '/gifts/for-wife'],
      ['Gifts for Husband', '/gifts/for-husband'],
      ['Gifts for Girlfriend', '/gifts/for-girlfriend'],
      ['Gifts for Boyfriend', '/gifts/for-boyfriend'],
      ['Gifts for Mother', '/gifts/for-mother'],
      ['Gifts for Couples', '/gifts/for-couple'],
      ['Gifts for Friends', '/gifts/for-friends'],
      ['Gifts under ₹499', '/gifts/under-499'],
    ],
  },
  {
    title: 'By Occasion',
    links: [
      ['Birthday Gifts', '/gifts/birthday'],
      ['Anniversary Gifts', '/gifts/anniversary'],
      ['Valentine\'s Day Gifts', '/gifts/valentines-day'],
      ['Wedding Gifts', '/gifts/wedding'],
      ['Rakhi Gifts', '/gifts/rakhi'],
      ['Festive Gifts', '/shop?category=festive-gifts'],
      ['Thank You Gifts', '/shop?category=thank-you-gifts'],
      ['Surprise Gifts', '/shop?category=surprise-gifts'],
      ['All Gift Ideas', '/gifts'],
      ['Gift Guides', '/guides'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['Track Order', '/track-order'],
      ['Claim a Gift', '/gift'],
      ['Returns & Exchange', '/returns'],
      ['FAQ', '/faq'],
      ['Contact Us', '/contact'],
      ['Browse Categories', '/categories'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['Our Story', '/about'],
      ['Blog', '/blog'],
      ['Careers & Internship', '/careers'],
      ['Our Artists', '/artists'],
      ['Become a Vendor', '/artist'],
      ['Creator Program', '/creators'],
      ['New Joinee Kits', '/corporate/new-joinee-kits'],
      ['Company Login', '/corporate/account'],
    ],
  },
];

// Local gift pages (src/data/localPages.js), linked from every page.
const deliveryAreas = [
  ['Delhi NCR', '/gifts/delhi-ncr'],
  ['Delhi', '/gifts/delhi'],
  ['Noida', '/gifts/noida'],
  ['Gurgaon', '/gifts/gurgaon'],
  ['Ghaziabad', '/gifts/ghaziabad'],
  ['Faridabad', '/gifts/faridabad'],
  ['South Delhi', '/gifts/south-delhi'],
  ['North Delhi', '/gifts/north-delhi'],
  ['East Delhi', '/gifts/east-delhi'],
  ['West Delhi', '/gifts/west-delhi'],
  ['Central Delhi', '/gifts/central-delhi'],
];

// Open on wide screens; folded on phones until tapped.
const WIDE = '(min-width: 761px)';
function useWide() {
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

const trustBadges = [
  { icon: Truck, title: 'Free Delivery ₹500+', text: 'Below ₹500, delivery is ₹100' },
  { icon: RefreshCcw, title: '2 Design Options', text: 'Personalized just for you' },
  { icon: ShieldCheck, title: 'Secure Payments', text: '100% protected checkout' },
  { icon: Headphones, title: 'DM ‘GIFT’ to Order', text: 'WhatsApp +91 73037 57736' },
];

const YEAR = new Date().getFullYear();

export default function Footer() {
  const wide = useWide();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="fr-loop">
          <div className="fr-loop-art" aria-hidden="true"><Gift size={64} strokeWidth={1.1} /></div>
          <div className="fr-loop-copy">
            <h2>Stay in the <span className="fr-accent">gifting loop</span></h2>
            <p>New drops, festive hampers and gift ideas, first on our Instagram and WhatsApp.</p>
          </div>
          <div className="fr-loop-cta">
            <a className="btn btn-primary" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">Follow @preetiandyou <ArrowRight size={15} /></a>
            <a className="btn btn-glass" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp us</a>
          </div>
        </div>

        <div className="footer-badges">
          {trustBadges.map(({ icon: Icon, title, text }) => (
            <div className="footer-badge" key={title}>
              <span className="footer-badge-icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              <div>
                <b>{title}</b>
                <span>{text}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="footer-top">
          <div className="footer-brand">
            <Link to="/" className="footer-logo" aria-label="Preeti & You home">
              <img src="/images/brand/logo.png" alt="Preeti & You" width="116" height="72" loading="lazy" />
            </Link>
            <p>
              Where Every Gift Tells a Story. Personalized gifts for your people — photo frames,
              polaroids, gift hampers and trendy jewellery, delivered free across India on orders of ₹500+.
            </p>
            <div className="footer-contact">
              <a href="tel:+917303757736"><Phone size={14} /> +91 73037 57736</a>
              <a href="mailto:preetiandyou01@gmail.com"><Mail size={14} /> preetiandyou01@gmail.com</a>
              <span><MapPin size={14} /> Delhi NCR, India</span>
            </div>
            <div className="socials">
              <a href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer" aria-label="Instagram @preetiandyou" title="@preetiandyou">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a href="https://wa.me/917303757736" target="_blank" rel="noreferrer" aria-label="WhatsApp" title="Chat on WhatsApp">
                <MessageCircle size={16} />
              </a>
              <a href="mailto:preetiandyou01@gmail.com" aria-label="Email Preeti & You" title="preetiandyou01@gmail.com">
                <Mail size={16} />
              </a>
            </div>
          </div>

          {LINK_GROUPS.map(({ title, links }) => (
            // key on `wide` so the lists open again when the screen grows.
            <details className="footer-col" key={`${title}-${wide}`} open={wide || undefined}>
              <summary><h4>{title}</h4><ChevronDown size={16} aria-hidden="true" /></summary>
              <ul className="footer-links">
                {links.map(([label, href]) => (
                  <li key={label}><Link to={href}>{label}</Link></li>
                ))}
              </ul>
              {title === 'Help' && (
                <a className="footer-cta" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">
                  <MessageCircle size={15} /> DM ‘GIFT’ on WhatsApp
                </a>
              )}
            </details>
          ))}
        </div>

        <nav className="footer-areas" aria-label="Gift delivery areas">
          <b><MapPin size={14} aria-hidden="true" /> Gift delivery in:</b>
          {deliveryAreas.map(([label, href]) => <Link key={href} to={href}>{label}</Link>)}
        </nav>

        <div className="footer-bottom">
          <span>© {YEAR} Preeti &amp; You. All rights reserved.</span>
          <div className="footer-bottom-links">
            <a href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">@preetiandyou</a>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/contact">Contact Us</Link>
          </div>
        </div>
      </div>

    </footer>
  );
}
