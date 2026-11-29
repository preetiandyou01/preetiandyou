import { Link } from 'react-router-dom';
import { MessageCircle, Truck, RefreshCcw, ShieldCheck, Headphones, Mail, MapPin, Phone } from 'lucide-react';

const customerService = [
  ['Contact Us', '/contact'],
  ['Track Order', '/track-order'],
  ['Returns & Exchange', '/returns'],
  ['Cancel Order', '/cancel-order'],
  ['FAQ', '/faq'],
];

const company = [
  ['About Us', '/about'],
  ['Dropshipping', '/dropshipping'],
  ['Careers', '/hiring'],
  ['Blog', '/blog'],
  ['Terms & Conditions', '/terms'],
  ['Privacy Policy', '/privacy'],
];

const seoColumns = [
  { title: "Women's Clothing", links: ['T-Shirts', 'Dresses', 'Co-ord Sets', 'Long Skirts', 'Trousers'] },
  { title: 'Shop by Category', links: ['Top Wear', 'Bottom Wear', 'Party Wear', 'Accessories', 'Bags'] },
  { title: 'Offers', links: ['20% Off', 'New Arrivals', 'Best Sellers', 'Deal of the Week', 'All Products'] },
  { title: 'Help', links: ['Order Status', 'Return Policy', ' Size Guide', 'Payments', 'Support'] },
];

const categoryHref = (label) => {
  const map = {
    'T-Shirts': 'all-t-shirts', Dresses: 'dresses', 'Co-ord Sets': 'co-ord-sets',
    'Long Skirts': 'long-skirts', Trousers: 'trousers', 'Top Wear': 'top-wear',
    'Bottom Wear': 'bottomwear', 'Party Wear': 'party-wear-tops', Accessories: 'accessories',
    Bags: 'bags',
  };
  return map[label] ? `/shop?category=${map[label]}` : '/shop';
};

const YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <img src="/images/greyoca_logo.png" alt="Greyoca" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <p>
              Greyoca is a modern fashion destination for women who love expressive,
              everyday style. Thoughtful designs, honest prices and a shopping
              experience made for you.
            </p>
            <div className="socials">
              <a href="https://www.facebook.com/greyoca" target="_blank" rel="noreferrer" aria-label="Facebook"><b style={{ fontSize: 14 }}>f</b></a>
              <a href="https://www.instagram.com/greyoca" target="_blank" rel="noreferrer" aria-label="Instagram"><b style={{ fontSize: 14 }}>◎</b></a>
              <a href="https://www.youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube"><b style={{ fontSize: 13 }}>▶</b></a>
              <a href="https://wa.me/918796187569" target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={16} /></a>
            </div>
          </div>
          <div className="footer-col">
            <h4>Customer Service</h4>
            {customerService.map(([label, href]) => <Link key={label} to={href}>{label}</Link>)}
          </div>
          <div className="footer-col">
            <h4>Company</h4>
            {company.map(([label, href]) => <Link key={label} to={href}>{label}</Link>)}
          </div>
          <div className="footer-col">
            <h4>Shop</h4>
            <Link to="/shop?category=women">Women</Link>
            <Link to="/shop?category=accessories">Accessories</Link>
            <Link to="/shop?sort=discount">Offers</Link>
            <Link to="/shop?section=new-arrivals">New Arrivals</Link>
            <Link to="/wishlist">My Wishlist</Link>
          </div>
          <div className="footer-col">
            <h4>Greyoca Insider Club</h4>
            <p className="small" style={{ color: '#a8a8a8' }}>
              Join our WhatsApp community for early access, exclusive drops and offers.
            </p>
            <a className="btn btn-primary btn-sm" style={{ marginTop: 10 }} href="https://wa.me/918796187569?text=Hi%20Greyoca%2C%20I%27d%20like%20to%20join%20the%20Insider%20Club" target="_blank" rel="noreferrer">
              <MessageCircle size={14} /> Join Now
            </a>
          </div>
        </div>

        <div className="footer-badges">
          <div className="footer-badge"><Truck /><span><b>Free Delivery</b>On orders above ₹499</span></div>
          <div className="footer-badge"><RefreshCcw /><span><b>Easy Exchange</b>Within 14 days</span></div>
          <div className="footer-badge"><ShieldCheck /><span><b>Secure Payments</b>100% protected checkout</span></div>
          <div className="footer-badge"><Headphones /><span><b>24/7 Support</b>We're here to help</span></div>
        </div>

        <div className="footer-seo">
          {seoColumns.map((col) => (
            <div key={col.title}>
              <h5>{col.title}</h5>
              {col.links.map((link) => <Link key={link} to={categoryHref(link.trim())}>{link}</Link>)}
            </div>
          ))}
        </div>

        <p className="footer-about">
          ABOUT GREYOCA — Greyoca brings contemporary fashion to your doorstep with a
          focus on quality fabrics, confident silhouettes and everyday comfort. From
          statement dresses to the perfect graphic tee, discover pieces designed to
          make getting dressed the best part of your day.
        </p>

        <div className="footer-bottom">
          <span>© {YEAR} Greyoca. All rights reserved.</span>
          <span>
            <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> · <Link to="/contact">Contact</Link>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <a href="tel:+918796187569" aria-label="Call"><Phone size={13} /></a>
            <a href="mailto:support@greyoca.com" aria-label="Email"><Mail size={13} /></a>
            <a href="https://maps.google.com" target="_blank" rel="noreferrer" aria-label="Location"><MapPin size={13} /></a>
          </span>
        </div>
      </div>

      <a className="whatsapp-float" href="https://wa.me/918796187569?text=Hi%20Greyoca%2C%20I%20need%20help%20with%20my%20order" target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
        <MessageCircle />
      </a>
    </footer>
  );
}
