import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MessageCircle, MapPin, Clock, PackageCheck, Truck, ChevronDown, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs } from '../components/Common';

function InfoPage({ title, eyebrow, children, hero = true }) {
  return (
    <div className="container">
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

export function About() {
  return (
    <InfoPage title="About preetiandyou" eyebrow="Our Story">
      <p>preetiandyou was born from a simple idea: great fashion should feel effortless, expressive and accessible. We bring together contemporary silhouettes, thoughtful details and everyday comfort so you can dress like yourself — wherever the day takes you.</p>
      <p>From statement dresses and co-ord sets to the perfect graphic tee, every piece in our collection is chosen with care. We believe style is personal, and our job is to make finding your favourites easy and fun.</p>
      <h2>What we stand for</h2>
      <ul>
        <li><b>Design with intention:</b> pieces that look good and feel good to wear.</li>
        <li><b>Honest pricing:</b> quality fashion without the inflated price tag.</li>
        <li><b>Customer first:</b> real people ready to help with orders, returns and everything in between.</li>
        <li><b>Responsible shopping:</b> thoughtful packaging and a focus on longer-lasting wardrobes.</li>
      </ul>
      <h2>Come say hello</h2>
      <p>We'd love to hear from you. Reach us at <a className="link" href="mailto:support@greyoca.com">support@greyoca.com</a> or on WhatsApp at <a className="link" href="https://wa.me/918796187569">+91 8796187569</a>.</p>
      <Link className="btn btn-primary" to="/shop">Explore the Collection <ArrowRight size={14} /></Link>
    </InfoPage>
  );
}

export function Contact() {
  return (
    <InfoPage title="Contact Us" eyebrow="We're Here to Help">
      <p>Have a question about an order, a product or a return? Our team typically responds within a few hours during business hours.</p>
      <div className="contact-grid" style={{ margin: '24px 0' }}>
        <div className="contact-tile"><Mail /><b>Email Us</b><span><a className="link" href="mailto:support@greyoca.com">support@greyoca.com</a></span></div>
        <div className="contact-tile"><Phone /><b>Call Us</b><span><a className="link" href="tel:+918796187569">+91 8796187569</a></span></div>
        <div className="contact-tile"><MessageCircle /><b>WhatsApp</b><span><a className="link" href="https://wa.me/918796187569?text=Hi%20preetiandyou%2C%20I%20need%20help">Chat with us instantly</a></span></div>
        <div className="contact-tile"><Clock /><b>Business Hours</b><span>Monday – Saturday, 10:00 AM – 7:00 PM IST</span></div>
      </div>
      <h2>Frequently asked questions</h2>
      <p>For quick answers about delivery, returns and payments, visit our <Link className="link" to="/faq">FAQ page</Link>.</p>
    </InfoPage>
  );
}

const faqs = [
  ['What is the delivery time?', 'Orders are usually delivered within 4–7 business days. You will receive tracking details as soon as your order ships.'],
  ['Is delivery free?', 'Yes, delivery is free on all orders above ₹499. Orders below ₹499 attract a flat ₹49 delivery fee.'],
  ['How do I return or exchange a product?', 'Returns and exchanges are accepted within 14 days of delivery, provided the item is unused and in its original packaging. Raise a request from My Orders or contact us on WhatsApp.'],
  ['Can I cancel my order?', 'You can cancel an order before it is shipped. Contact our support team with your order number and we will help you out.'],
  ['What payment methods do you accept?', 'When connected to Shopify, checkout supports credit/debit cards, UPI, wallets and other methods enabled on your Shopify store.'],
  ['How do I use a coupon code?', 'Enter your coupon code on the cart page or at Shopify checkout. NEW100 gives you ₹100 off your first order.'],
  ['Do you ship internationally?', 'We currently ship within India. Contact us for bulk or special requests.'],
];

export function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <InfoPage title="Frequently Asked Questions" eyebrow="Quick Answers">
      <p>Everything you need to know about shopping with preetiandyou. Can't find your answer? <Link className="link" to="/contact">Get in touch</Link>.</p>
      <div style={{ marginTop: 24 }}>
        {faqs.map(([question, answer], index) => (
          <div className="faq-item" key={question}>
            <button onClick={() => setOpen(open === index ? -1 : index)}>{question}<ChevronDown size={15} style={{ transform: open === index ? 'rotate(180deg)' : 'none' }} /></button>
            {open === index && <div className="faq-body">{answer}</div>}
          </div>
        ))}
      </div>
    </InfoPage>
  );
}

export function TrackOrder() {
  return (
    <InfoPage title="Track Your Order" eyebrow="Order Tracking">
      <p>Once your order is shipped, we share a tracking link by email and WhatsApp. You can also use the steps below to check your delivery status.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, margin: '24px 0' }}>
        <div className="card card-body"><PackageCheck size={22} style={{ color: 'var(--amber-dark)' }} /><h3 style={{ fontSize: 14, margin: '10px 0 6px' }}>1. Order Placed</h3><p className="small text-muted">We confirm your order and start preparing it.</p></div>
        <div className="card card-body"><Truck size={22} style={{ color: 'var(--amber-dark)' }} /><h3 style={{ fontSize: 14, margin: '10px 0 6px' }}>2. Shipped</h3><p className="small text-muted">Your parcel leaves our warehouse with a tracking ID.</p></div>
        <div className="card card-body"><MapPin size={22} style={{ color: 'var(--amber-dark)' }} /><h3 style={{ fontSize: 14, margin: '10px 0 6px' }}>3. Delivered</h3><p className="small text-muted">Your order arrives at your doorstep.</p></div>
      </div>
      <p>Need the tracking number for your order? Check <Link className="link" to="/account/orders">My Orders</Link> or message us on <a className="link" href="https://wa.me/918796187569">WhatsApp</a>.</p>
      <a className="btn btn-primary" href="https://www.indiapost.gov.in/VAS/Pages/TrackIt.aspx" target="_blank" rel="noreferrer">Track on India Post <ArrowRight size={14} /></a>
    </InfoPage>
  );
}

export function ReturnOrder() {
  return (
    <InfoPage title="Returns & Refunds" eyebrow="Return Policy">
      <p>We want you to love what you buy. If something isn't right, you can return it within 14 days of delivery.</p>
      <h2>Return eligibility</h2>
      <ul><li>Item must be unused, unwashed and in original packaging with tags.</li><li>Return request must be raised within 14 days of delivery.</li><li>Certain customised or final-sale items may not be eligible.</li></ul>
      <h2>How to return</h2>
      <ol style={{ paddingLeft: 20, color: '#555', fontSize: 13, lineHeight: 1.9 }}><li>Go to <Link className="link" to="/account/orders">My Orders</Link> and choose your order.</li><li>Select “Return / Exchange” and tell us the reason.</li><li>Our team will arrange a pickup and confirm the refund method.</li></ol>
      <h2>Refunds</h2>
      <p>Refunds are processed to the original payment method after we receive and inspect the product. It usually takes 5–7 business days to reflect.</p>
      <p className="small text-muted">Need help? <a className="link" href="https://wa.me/918796187569?text=Hi%20preetiandyou%2C%20I%20need%20to%20return%20an%20order">Chat with us on WhatsApp</a>.</p>
    </InfoPage>
  );
}

export function CancelOrder() {
  return (
    <InfoPage title="Cancel Order" eyebrow="Order Help">
      <p>Orders can be cancelled before they are shipped. Once dispatched, the item can instead be returned under our return policy after delivery.</p>
      <h2>How to cancel</h2>
      <p>Message us on WhatsApp or email <a className="link" href="mailto:support@greyoca.com">support@greyoca.com</a> with your order number. Our team will confirm the cancellation and initiate a refund to your original payment method.</p>
      <div className="contact-grid" style={{ marginTop: 20 }}>
        <div className="contact-tile"><MessageCircle /><b>WhatsApp</b><span><a className="link" href="https://wa.me/918796187569">+91 8796187569</a></span></div>
        <div className="contact-tile"><Mail /><b>Email</b><span><a className="link" href="mailto:support@greyoca.com">support@greyoca.com</a></span></div>
      </div>
    </InfoPage>
  );
}

export function Terms() {
  return (
    <InfoPage title="Terms & Conditions" eyebrow="Legal">
      <h2>Using this store</h2>
      <p>By browsing or placing an order on preetiandyou, you agree to these terms. Product descriptions, images and prices are provided for guidance and may change without notice.</p>
      <h2>Orders and payments</h2>
      <p>Orders are confirmed only after successful payment. Prices are inclusive of applicable taxes unless stated otherwise. Delivery charges, if any, are displayed at checkout.</p>
      <h2>Returns and exchanges</h2>
      <p>Returns are handled as described in our <Link className="link" to="/return-order">Returns &amp; Refunds</Link> policy.</p>
      <h2>Contact</h2><p>Questions about these terms? Email <a className="link" href="mailto:support@greyoca.com">support@greyoca.com</a>.</p>
    </InfoPage>
  );
}

export function Privacy() {
  return (
    <InfoPage title="Privacy Policy" eyebrow="Your Data">
      <p>We collect only the information needed to process your orders and improve your shopping experience — such as your name, contact details, delivery address and order history.</p>
      <h2>How we use your information</h2>
      <ul><li>To fulfil and deliver orders, and to provide support.</li><li>To send order updates and, if you opt in, occasional offers.</li><li>To improve our products and website experience.</li></ul>
      <h2>Payments</h2>
      <p>Payment details are processed securely by Shopify. We do not store your card, UPI or wallet credentials on our systems.</p>
      <h2>Your choices</h2>
      <p>You can update your account details in <Link className="link" to="/account/profile">Profile Settings</Link> or contact us to request data removal.</p>
    </InfoPage>
  );
}

export function Hiring() {
  return (
    <InfoPage title="Careers at preetiandyou" eyebrow="Join the Team">
      <p>We're a small, curious team that loves fashion, technology and building things people enjoy using. If that sounds like you, we'd love to hear from you.</p>
      <h2>Open roles</h2>
      <ul><li>Fashion Designer — apparel silhouettes and prints</li><li>Frontend Developer — React and Shopify storefronts</li><li>Customer Experience Specialist — order support and returns</li><li>Social Media &amp; Content Creator</li></ul>
      <p>Send your portfolio and a short note to <a className="link" href="mailto:support@greyoca.com?subject=Careers%20at%20preetiandyou">support@greyoca.com</a> with the role in the subject line.</p>
    </InfoPage>
  );
}

export function Dropshipping() {
  return (
    <InfoPage title="Dropshipping Partnerships" eyebrow="Grow With Us">
      <p>Interested in selling preetiandyou fashion through your own store? Join our partner programme and get access to our catalogue, imagery and fulfilment support.</p>
      <h2>Why partner with us</h2>
      <ul><li>Curated, trend-led catalogue with regular new drops</li><li>High-quality product imagery and descriptions</li><li>Support with orders, returns and customer queries</li><li>Flexible partnership terms</li></ul>
      <p>Apply by emailing <a className="link" href="mailto:support@greyoca.com?subject=Dropshipping%20Application">support@greyoca.com</a> with your store details, or message us on <a className="link" href="https://wa.me/918796187569">WhatsApp</a>.</p>
    </InfoPage>
  );
}

export function Blog() {
  const posts = [
    ['5 ways to style a co-ord set this season', 'Style Guide', 'Co-ord sets are the easiest way to look put together. Here are five fresh ways to wear them.'],
    ['The returning trend: statement skirts', 'Trends', 'From tulle to script prints, statement skirts are having a moment.'],
    ['Building a capsule wardrobe you actually love', 'Tips', 'A few considered pieces can make getting dressed the easiest part of your day.'],
    ['How to care for your favourite fabrics', 'Care', 'Simple habits that keep your clothes looking new for longer.'],
  ];
  return (
    <InfoPage title="The preetiandyou Journal" eyebrow="Style Notes">
      <p>Styling tips, trend notes and a little inspiration for your next outfit.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16, marginTop: 24 }}>
        {posts.map(([title, tag, excerpt]) => (
          <div className="card card-body" key={title}><span className="badge">{tag}</span><h3 style={{ fontSize: 16, margin: '12px 0 8px' }}>{title}</h3><p className="small text-muted">{excerpt}</p></div>
        ))}
      </div>
    </InfoPage>
  );
}

export function Categories() {
  const { categories, products } = useStore();
  const roots = categories.filter((c) => !c.parentId);
  return (
    <div className="container">
      <Breadcrumbs items={[{ label: 'Categories' }]} />
      <div className="page-head"><h1>Shop by Category</h1><p>Explore every corner of the preetiandyou collection.</p></div>
      {roots.map((root) => {
        const children = categories.filter((c) => c.parentId === root.id);
        if (!children.length) return null;
        return (
          <section className="section-sm" key={root.id}>
            <h2 style={{ fontSize: 20, marginBottom: 14 }}>{root.name}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {children.map((child) => {
                const count = products.filter((p) => p.categoryId === child.id || p.categoryIds?.includes(child.id)).length;
                return (
                  <Link className="card card-body" to={`/shop?category=${child.slug}`} key={child.id}>
                    <b style={{ fontSize: 13 }}>{child.name}</b>
                    <div className="small text-muted">{count} products <ArrowRight size={12} /></div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function NotFound() {
  return (
    <div className="container">
      <div className="empty-state" style={{ padding: '100px 20px' }}>
        <div style={{ fontSize: 60, fontWeight: 800, color: 'var(--amber)' }}>404</div>
        <h3>We couldn't find that page</h3>
        <p>The page you're looking for may have moved or no longer exists.</p>
        <Link className="btn btn-primary" to="/">Back to Home</Link>
      </div>
    </div>
  );
}
