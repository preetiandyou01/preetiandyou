import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Phone, MessageCircle, MapPin, Clock, PackageCheck, Truck, ChevronDown, ArrowRight, Heart, Gift } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs } from '../components/Common';
import { slugify } from '../lib/format';
import { Seo, STORE_FAQS, faqSchema, breadcrumbSchema } from '../lib/seo';

function InfoPage({ title, eyebrow, children, hero = true, description, schema, noindex, path, pageType, crumb }) {
  const location = useLocation();
  const pagePath = path || location.pathname;
  const schemas = [
    ...(Array.isArray(schema) ? schema : [schema]),
    noindex ? null : breadcrumbSchema([{ name: 'Home', path: '/' }, { name: crumb || title, path: pagePath }]),
  ].filter(Boolean);
  return (
    <div className="container">
      <Seo title={title} description={description || `${title} — ${eyebrow || 'Preeti & You'}. Personalised gifts, photo frames, hampers and jewellery with free delivery across India.`} noindex={noindex} schema={schemas} path={pagePath} pageType={pageType} />
      <Breadcrumbs items={[{ label: title }]} />
      {hero && (
        <div className="info-hero">
          {eyebrow && <span className="badge badge-dark" style={{ marginBottom: 12 }}>{eyebrow}</span>}
          <h1>{title}</h1>
        </div>
      )}
      <div className="info-page" style={hero ? { marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 } : {}}>
        {!hero && <h1>{title}</h1>}
        {children}
      </div>
    </div>
  );
}

const FOUNDER = { name: 'Preeti', role: 'Founder, Preeti & You', photo: '/images/about/founder.webp' };
const WHY = [
  ['Made with love', 'Every gift is chosen, printed and packed with care.'],
  ['Personal touch', 'Your photos, names and words on every piece.'],
  ['Beautiful packaging', 'Premium boxes that feel special to open.'],
  ['Affordable luxury', 'Lovely gifts without overspending, from ₹299.'],
];
const OCCASIONS = [
  ['Birthday', '/gifts/birthday'], ['Anniversary', '/gifts/anniversary'], ["Valentine's Day", '/gifts/valentines-day'],
  ['Rakhi', '/gifts/rakhi'], ['Friendship', '/gifts/friendship-day'], ['Festive', '/gifts/diwali'], ['Just because', '/shop'],
];

/** /about: founder story with photo, in the style of a personal letter. */
export function About() {
  return (
    <div className="container about-page">
      <Seo
        title="Our Story – About Preeti & You"
        description="Preeti & You is a Delhi NCR gift brand making personalised photo frames, polaroids, gift hampers and jewellery, delivered free across India. Read our founder's story."
        path="/about"
        pageType="AboutPage"
        schema={[breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }])]}
      />
      <Breadcrumbs items={[{ label: 'Our Story' }]} />

      <h1 className="about-title">The Preeti &amp; You Story</h1>

      <figure className="about-photo">
        <div className="about-card">
          <img src={FOUNDER.photo} alt={`${FOUNDER.name}, ${FOUNDER.role}, holding a personalised birthday hamper`} width="900" height="1033" />
        </div>
        <span className="about-sticker about-vibes" aria-hidden="true">Good<br />Vibes</span>
        <span className="about-sticker about-heart" aria-hidden="true"><Heart size={26} fill="currentColor" /></span>
        <span className="about-sticker about-gift" aria-hidden="true"><Gift size={30} /></span>
        <span className="about-sticker about-made" aria-hidden="true">Made with ♥</span>
        <svg className="about-lines" viewBox="0 0 120 40" aria-hidden="true">
          <path d="M2 8c15-6 25 6 40 0s25-6 40 0 25 6 36 0M2 20c15-6 25 6 40 0s25-6 40 0 25 6 36 0M2 32c15-6 25 6 40 0s25-6 40 0 25 6 36 0" />
        </svg>
      </figure>

      <article className="about-letter">
        <h2>Our Story..</h2>
        <p className="about-hi">Hi, 👋</p>
        <p>I started Preeti &amp; You with one simple thought: a gift should not just be given, it should be <b>felt</b>.</p>
        <p>Every hamper you see here is put together with care. We choose each item, print your photos, add your little notes and pack every box by hand, so that the moment your loved one opens it, they know how much you care.</p>
        <p>From personalised photo frames and polaroids to curated gift hampers and trendy jewellery, everything we make has one goal: to make someone smile, on a birthday, an anniversary, a festival or just a random day.</p>
        <p>Thank you for trusting us with your special moments. Every order, every message and every happy photo you send us is the reason we keep doing this.</p>
        <p className="about-sign">With Love ❤️<br /><b>{FOUNDER.name}</b><br /><span>({FOUNDER.role})</span></p>
      </article>

      <section className="about-section" aria-labelledby="about-why">
        <h2 id="about-why">Why Preeti &amp; You?</h2>
        <div className="about-why">
          {WHY.map(([t, d]) => <div key={t}><b>{t}</b><p>{d}</p></div>)}
        </div>
      </section>

      <section className="about-section" aria-labelledby="about-occ">
        <h2 id="about-occ">Gifts for every occasion</h2>
        <div className="about-occ">
          {OCCASIONS.map(([t, to]) => <Link key={t} to={to}>{t}</Link>)}
        </div>
      </section>

      <section className="about-cta">
        <h2>Let&apos;s make someone smile!</h2>
        <p>
          Want something custom? Email <a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a>, DM <b>‘GIFT’</b> on WhatsApp at{' '}
          <a className="link" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">+91 73037 57736</a>, or follow{' '}
          <a className="link" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">@preetiandyou</a> on Instagram.
        </p>
        <div className="about-cta-btns">
          <Link className="btn btn-primary" to="/shop">Shop Now <ArrowRight size={14} /></Link>
          <Link className="btn btn-outline" to="/shop?category=gift-hampers">Explore Gift Hampers</Link>
          <a className="btn btn-outline" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">Customize Your Gift</a>
        </div>
      </section>
    </div>
  );
}

export function Contact() {
  return (
    <InfoPage title="Contact Preeti & You – WhatsApp, Phone & Email" crumb="Contact" eyebrow="Let's Make Someone Smile!" pageType="ContactPage" description="Contact Preeti & You for custom gifts and order help: WhatsApp or call +91 73037 57736, email preetiandyou01@gmail.com. Monday–Saturday, 10 AM–7 PM IST.">
      <p>Looking for a special gift or want to customize something unique? We would love to help you find the perfect gift.</p>
      <div className="contact-grid" style={{ margin: '24px 0' }}>
        <div className="contact-tile">
          <Mail size={20} style={{ color: 'var(--primary-dark)' }} />
          <b>Email Us</b>
          <span><a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a></span>
        </div>
        <div className="contact-tile">
          <Phone size={20} style={{ color: 'var(--primary-dark)' }} />
          <b>Call Us</b>
          <span><a className="link" href="tel:+917303757736">+91 73037 57736</a></span>
        </div>
        <div className="contact-tile">
          <MessageCircle size={20} style={{ color: 'var(--primary-dark)' }} />
          <b>WhatsApp (DM ‘GIFT’)</b>
          <span><a className="link" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">Connect with us on WhatsApp</a></span>
        </div>
        <div className="contact-tile">
          <MapPin size={20} style={{ color: 'var(--primary-dark)' }} />
          <b>Location &amp; Social</b>
          <span>Delhi NCR, India · Instagram: <a className="link" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">@preetiandyou</a></span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
        <a className="btn btn-primary" href="mailto:preetiandyou01@gmail.com">Contact Us</a>
        <a className="btn btn-outline" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp Us</a>
        <a className="btn btn-outline" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">Follow Us on Instagram</a>
      </div>
      <h2>Business hours</h2>
      <p><Clock size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Monday – Saturday, 10:00 AM – 7:00 PM IST</p>
      <h2>Frequently asked questions</h2>
      <p>For quick answers about customization, delivery, returns and payments, visit our <Link className="link" to="/faq">FAQ page</Link>.</p>
    </InfoPage>
  );
}

const faqs = [
  ...STORE_FAQS,
  ['Can I cancel my order?', 'You can cancel an order before it is customised or shipped. Message us on WhatsApp (+91 73037 57736) with your order number.'],
];

export function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <InfoPage title="Frequently Asked Questions" crumb="FAQ" eyebrow="Quick Answers" description="Answers about Preeti & You gifts: prices, free delivery across India, delivery time, personalisation, returns and payment." schema={[faqSchema(faqs)]}>
      <p>Everything you need to know about gifting with Preeti &amp; You. Can&apos;t find your answer? <Link className="link" to="/contact">Get in touch</Link>.</p>
      <div style={{ marginTop: 24 }}>
        {faqs.map(([question, answer], index) => (
          <div className="faq-item" key={question}>
            <button onClick={() => setOpen(open === index ? -1 : index)}>{question}<ChevronDown size={15} style={{ transform: open === index ? 'rotate(180deg)' : 'none' }} /></button>
            {/* Kept in the page when closed so search engines can read the answers. */}
            <div className="faq-body" hidden={open !== index}>{answer}</div>
          </div>
        ))}
      </div>
    </InfoPage>
  );
}

export function TrackOrder() {
  return (
    <InfoPage noindex title="Track Your Order" eyebrow="Order Tracking">
      <p>Once your gift is packed and shipped, we share a tracking link by email and WhatsApp. You can also use the steps below to check your delivery status.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, margin: '24px 0' }}>
        <div className="card card-body"><PackageCheck size={22} style={{ color: 'var(--amber-dark)' }} /><h3 style={{ fontSize: 14, margin: '10px 0 6px' }}>1. Order Placed &amp; Crafted</h3><p className="small text-muted">We confirm your order and prepare your gift with care.</p></div>
        <div className="card card-body"><Truck size={22} style={{ color: 'var(--amber-dark)' }} /><h3 style={{ fontSize: 14, margin: '10px 0 6px' }}>2. Shipped</h3><p className="small text-muted">Your parcel leaves our Delhi NCR studio with a tracking ID.</p></div>
        <div className="card card-body"><MapPin size={22} style={{ color: 'var(--amber-dark)' }} /><h3 style={{ fontSize: 14, margin: '10px 0 6px' }}>3. Delivered</h3><p className="small text-muted">Your gift arrives ready to make someone smile.</p></div>
      </div>
      <p>Need the tracking number for your order? Check <Link className="link" to="/account/orders">My Orders</Link> or message us on <a className="link" href="https://wa.me/917303757736" target="_blank" rel="noreferrer">WhatsApp</a>.</p>
      <a className="btn btn-primary" href="https://www.indiapost.gov.in/VAS/Pages/TrackIt.aspx" target="_blank" rel="noreferrer">Track on India Post <ArrowRight size={14} /></a>
    </InfoPage>
  );
}

export function ReturnOrder() {
  return (
    <InfoPage title="Returns & Refunds Policy" crumb="Returns" path="/returns" eyebrow="Return Policy" description="Preeti & You return policy: unused items that are not personalised can be returned within 14 days of delivery; damaged personalised gifts are replaced. Refunds in 5–7 business days.">
      <p>We want you and your loved ones to love every gift. If something isn&apos;t right, uncustomized items can be returned within 14 days of delivery.</p>
      <h2>Return eligibility</h2>
      <ul><li>Item must be unused and in original packaging with tags.</li><li>Return request must be raised within 14 days of delivery.</li><li>Personalized photo frames and custom-made gifts are non-returnable unless damaged or defective on arrival (please share an unboxing video within 48 hours).</li></ul>
      <h2>How to return</h2>
      <ol style={{ paddingLeft: 20, color: '#555', fontSize: 13, lineHeight: 1.9 }}><li>Go to <Link className="link" to="/account/orders">My Orders</Link> and choose your order.</li><li>Select “Return / Exchange” and tell us the reason.</li><li>Our team will arrange a pickup or replacement and confirm the refund method.</li></ol>
      <h2>Refunds</h2>
      <p>Refunds are processed to the original payment method after we receive and inspect the product. It usually takes 5–7 business days to reflect.</p>
      <p className="small text-muted">Need help? <a className="link" href="https://wa.me/917303757736?text=Hi%20Preeti%20%26%20You%2C%20I%20need%20to%20return%20an%20order" target="_blank" rel="noreferrer">Chat with us on WhatsApp</a>.</p>
    </InfoPage>
  );
}

export function CancelOrder() {
  return (
    <InfoPage noindex title="Cancel Order" eyebrow="Order Help">
      <p>Orders can be cancelled before they are customized or shipped. Once dispatched, uncustomized items can instead be returned under our return policy after delivery.</p>
      <h2>How to cancel</h2>
      <p>Message us on WhatsApp or email <a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a> with your order number. Our team will confirm the cancellation and initiate a refund to your original payment method.</p>
      <div className="contact-grid" style={{ marginTop: 20 }}>
        <div className="contact-tile"><MessageCircle size={20} style={{ color: 'var(--primary-dark)' }} /><b>WhatsApp</b><span><a className="link" href="https://wa.me/917303757736" target="_blank" rel="noreferrer">+91 73037 57736</a></span></div>
        <div className="contact-tile"><Mail size={20} style={{ color: 'var(--primary-dark)' }} /><b>Email</b><span><a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a></span></div>
      </div>
    </InfoPage>
  );
}

export function Terms() {
  return (
    <InfoPage title="Terms & Conditions" eyebrow="Legal" description="Terms for shopping at Preeti & You: orders, payments, prices inclusive of taxes, and returns.">
      <h2>Using this store</h2>
      <p>By browsing or placing an order on Preeti &amp; You, you agree to these terms. Product descriptions, images and prices are provided for guidance and may change without notice.</p>
      <h2>Orders and payments</h2>
      <p>Orders are confirmed only after successful payment. Prices are inclusive of applicable taxes unless stated otherwise. Delivery charges, if any, are displayed at checkout.</p>
      <h2>Returns and exchanges</h2>
      <p>Returns are handled as described in our <Link className="link" to="/returns">Returns &amp; Refunds</Link> policy.</p>
      <h2>Contact</h2><p>Questions about these terms? Email <a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a>.</p>
    </InfoPage>
  );
}

export function Privacy() {
  return (
    <InfoPage title="Privacy Policy" eyebrow="Your Data" description="How Preeti & You collects and uses your name, contact details and address to make and deliver your gifts. Payments are handled securely by Shopify.">
      <p>We collect only the information needed to process your gift orders, personalization details and delivery updates — such as your name, contact details, delivery address and order history.</p>
      <h2>How we use your information</h2>
      <ul><li>To customize, pack and deliver your gifts, and to provide support.</li><li>To send order updates and design previews on WhatsApp or email.</li><li>To improve our gift collections and website experience.</li></ul>
      <h2>Payments</h2>
      <p>Payment details are processed securely by Shopify. We do not store your card, UPI or wallet credentials on our systems.</p>
      <h2>Your choices</h2>
      <p>You can update your account details in <Link className="link" to="/account/profile">Profile Settings</Link> or email <a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a> to request data removal.</p>
    </InfoPage>
  );
}

export function Hiring() {
  return (
    <InfoPage title="Careers at Preeti & You" eyebrow="Join the Team">
      <p>We&apos;re a creative gifting studio based in Delhi NCR that loves thoughtful design, celebrations and making people smile.</p>
      <h2>Open roles</h2>
      <ul><li>Gift &amp; Frame Designer — personalized layouts and keepsakes</li><li>Hamper Curation &amp; Packaging Specialist</li><li>Customer Experience Specialist — WhatsApp custom orders &amp; support</li><li>Social Media &amp; Content Creator (@preetiandyou)</li></ul>
      <p>Send your portfolio and a short note to <a className="link" href="mailto:preetiandyou01@gmail.com?subject=Careers%20at%20Preeti%20%26%20You">preetiandyou01@gmail.com</a> with the role in the subject line.</p>
    </InfoPage>
  );
}

export function Dropshipping() {
  return (
    <InfoPage title="Corporate & Bulk Gifting" eyebrow="Grow With Us" description="Corporate and bulk gifting from Preeti & You: festive hampers, return favours and personalised gifts for events, weddings and teams, delivered across India.">
      <p>Looking for festive hampers, return favours or bulk personalized gifts? Partner with Preeti &amp; You for curated hampers, photo frames and keepsakes tailored to your occasion.</p>
      <h2>Why partner with us</h2>
      <p><b>Hiring?</b> See our <Link className="link" to="/corporate/new-joinee-kits">new joinee kits and employee welcome hampers</Link> and get a quote in a minute.</p>
      <ul><li>Curated, personalized gifting catalogue with 2 design options</li><li>Premium gift packaging ready for events, weddings and festivals</li><li>Dedicated support from Delhi NCR across India</li><li>Flexible bulk &amp; custom pricing</li></ul>
      <p>Enquire by emailing <a className="link" href="mailto:preetiandyou01@gmail.com?subject=Bulk%20Gifting%20Enquiry">preetiandyou01@gmail.com</a>, or DM <b>‘GIFT’</b> on <a className="link" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">WhatsApp</a>.</p>
    </InfoPage>
  );
}

export function Categories() {
  const { categories, products } = useStore();
  const roots = categories.filter((c) => !c.parentId);
  const countFor = (cat) => products.filter((p) => {
    if (cat.slug === 'under-299-gifts' && p.price > 0 && p.price <= 299) return true;
    if (p.categoryId === cat.id || p.categoryIds?.includes(cat.id)) return true;
    const tags = (p.tags || []).map((t) => String(t).trim().toLowerCase());
    if (slugify(p.productType || '') === cat.slug) return true;
    return tags.includes(cat.slug) || tags.includes(`cat-${cat.slug}`);
  }).length;

  return (
    <div className="container">
      <Seo title="Gift Categories" description="Browse Preeti & You gifts by recipient, occasion, gift type and budget: photo frames, hampers, jewellery and gifts under ₹299." />
      <Breadcrumbs items={[{ label: 'Categories' }]} />
      <div className="page-head">
        <h1>Browse Gift Categories</h1>
        <p>Explore Preeti &amp; You by recipient, occasion, gift type, and budget.</p>
      </div>
      {roots.map((root) => {
        const children = categories.filter((c) => c.parentId === root.id);
        if (!children.length) return null;
        return (
          <section className="section-sm" key={root.id}>
            <h2 style={{ fontSize: 20, marginBottom: 14 }}>{root.name}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {children.map((child) => {
                const count = countFor(child);
                return (
                  <Link className="card card-body" to={`/shop?category=${child.slug}`} key={child.id}>
                    <b style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Gift size={14} style={{ color: 'var(--primary)' }} /> {child.name}
                    </b>
                    <div className="small text-muted" style={{ marginTop: 6 }}>
                      {count > 0 ? `${count} gift${count === 1 ? '' : 's'}` : 'Explore gifts'} <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
      <div className="card card-body" style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <b style={{ fontSize: 15 }}><Heart size={14} style={{ color: 'var(--primary)', verticalAlign: 'middle', marginRight: 6 }} /> Want a custom gift or hamper?</b>
          <div className="small text-muted">DM ‘GIFT’ on WhatsApp (+91 73037 57736) — 2 design options available.</div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link className="btn btn-primary btn-sm" to="/shop">Shop All Gifts</Link>
          <Link className="btn btn-outline btn-sm" to="/shop?sort=discount">Best Deals</Link>
        </div>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="container">
      <Seo title="Page not found" noindex />
      <div className="empty-state" style={{ padding: '100px 20px' }}>
        <div style={{ fontSize: 60, fontWeight: 800, color: 'var(--amber)' }}>404</div>
        <h3>We couldn&apos;t find that page</h3>
        <p>The page you&apos;re looking for may have moved or no longer exists.</p>
        <Link className="btn btn-primary" to="/">Back to Home</Link>
      </div>
    </div>
  );
}
