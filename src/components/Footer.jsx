import { Link } from 'react-router-dom';
import { MessageCircle, Truck, RefreshCcw, ShieldCheck, Headphones, Mail, Phone } from 'lucide-react';

const shopLinks = [
  ['All Products', '/shop'],
  ['Women', '/shop?category=women'],
  ['Dresses', '/shop?category=dresses'],
  ['Co-ord Sets', '/shop?category=co-ord-sets'],
  ['Accessories', '/shop?category=accessories'],
  ['Best Offers', '/shop?sort=discount'],
];

const customerService = [
  ['Contact Us', '/contact'],
  ['Track Order', '/track-order'],
  ['Returns & Exchange', '/returns'],
  ['Cancel Order', '/cancel-order'],
  ['FAQ', '/faq'],
  ['My Account', '/account'],
];

const companyLinks = [
  ['About Us', '/about'],
  ['Blog', '/blog'],
  ['Careers', '/hiring'],
  ['Dropshipping', '/dropshipping'],
  ['Terms & Conditions', '/terms'],
  ['Privacy Policy', '/privacy'],
];

const trustBadges = [
  { icon: Truck, title: 'Free Delivery', text: 'On orders above ₹499' },
  { icon: RefreshCcw, title: 'Easy Exchange', text: 'Hassle-free within 14 days' },
  { icon: ShieldCheck, title: 'Secure Payments', text: '100% protected checkout' },
  { icon: Headphones, title: 'Customer Support', text: 'Mon–Sat, 10 AM – 7 PM IST' },
];

const YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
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
            <Link to="/" className="footer-logo" aria-label="preetiandyou home">
              preeti<span>andyou</span>
            </Link>
            <p>
              Contemporary fashion designed for effortless everyday style. Thoughtful silhouettes,
              comfortable fabrics, and honest prices delivered across India.
            </p>
            <div className="footer-contact">
              <a href="tel:+918796187569"><Phone size={14} /> +91 87961 87569</a>
              <a href="mailto:support@greyoca.com"><Mail size={14} /> support@greyoca.com</a>
            </div>
            <div className="socials">
              <a href="https://www.instagram.com/greyoca" target="_blank" rel="noreferrer" aria-label="Instagram">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a href="https://www.facebook.com/greyoca" target="_blank" rel="noreferrer" aria-label="Facebook">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
              <a href="https://www.youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                  <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
                </svg>
              </a>
              <a href="https://wa.me/918796187569" target="_blank" rel="noreferrer" aria-label="WhatsApp">
                <MessageCircle size={16} />
              </a>
            </div>
          </div>

          <div className="footer-col">
            <h4>Shop</h4>
            <ul className="footer-links">
              {shopLinks.map(([label, href]) => (
                <li key={label}><Link to={href}>{label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h4>Customer Care</h4>
            <ul className="footer-links">
              {customerService.map(([label, href]) => (
                <li key={label}><Link to={href}>{label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h4>Company</h4>
            <ul className="footer-links">
              {companyLinks.map(([label, href]) => (
                <li key={label}><Link to={href}>{label}</Link></li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h4>Insider Club</h4>
            <p className="footer-note">
              Join our WhatsApp community for early access to new drops, styling updates, and exclusive offers.
            </p>
            <a
              className="footer-cta"
              href="https://wa.me/918796187569?text=Hi%20preetiandyou%2C%20I%27d%20like%20to%20join%20the%20Insider%20Club"
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={15} /> Join on WhatsApp
            </a>
            <div className="footer-payments" aria-label="Accepted payment methods">
              <span>UPI</span>
              <span>Cards</span>
              <span>NetBanking</span>
              <span>Wallets</span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {YEAR} preetiandyou. All rights reserved.</span>
          <div className="footer-bottom-links">
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <Link to="/contact">Contact Us</Link>
          </div>
        </div>
      </div>

      <a
        className="whatsapp-float"
        href="https://wa.me/918796187569?text=Hi%20preetiandyou%2C%20I%20need%20help%20with%20my%20order"
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
      >
        <MessageCircle />
      </a>
    </footer>
  );
}
