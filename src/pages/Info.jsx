import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MessageCircle, MapPin, Clock, PackageCheck, Truck, ChevronDown, ArrowRight, Heart, Gift } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Breadcrumbs } from '../components/Common';
import { slugify } from '../lib/format';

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
    <InfoPage title="Our Story – About Preeti & You" eyebrow="Where Every Gift Tells a Story">
      <p>At Preeti &amp; You, we believe that every gift carries a feeling, every surprise creates a memory, and every little gesture tells a beautiful story.</p>
      <p>We started with a simple thought – making gifting more personal, beautiful and meaningful.</p>
      <p>From personalized photo frames to thoughtfully curated gift hampers and trendy jewellery, we bring together everything you need to make your loved ones feel special.</p>
      <p>Whether it&apos;s a birthday, anniversary, festival or just a random day to make someone smile, we are here to make every moment memorable.</p>
      <p><b>Because the best gifts aren&apos;t just given, they&apos;re felt.</b></p>
      <p className="text-amber bold">Preeti &amp; You – Where Every Gift Tells a Story.</p>

      <h2>Why Preeti &amp; You?</h2>
      <ul>
        <li><b>Made With Love:</b> Every gift is selected with care.</li>
        <li><b>Personalized Touch:</b> Make your gifts unique and memorable (with 2 design options).</li>
        <li><b>Beautiful Packaging:</b> Premium presentation for every special moment.</li>
        <li><b>Affordable Luxury:</b> Beautiful gifting without overspending (including curated gifts under ₹299).</li>
        <li><b>Perfect For Every Occasion:</b> Birthdays, anniversaries, festivals and surprises.</li>
      </ul>
      <p><b>Your happiness is our favourite gift!</b></p>

      <h2>Gifts For Every Occasion</h2>
      <p>Every occasion deserves a special celebration. Make someone&apos;s ordinary day extraordinary with Preeti &amp; You.</p>
      <ul>
        <li>Birthday Gifts</li>
        <li>Anniversary Gifts</li>
        <li>Valentine&apos;s Day Gifts</li>
        <li>Rakhi Gifts</li>
        <li>Friendship Gifts</li>
        <li>Festive Gifts</li>
        <li>Just Because Gifts</li>
      </ul>

      <h2>Let&apos;s Make Someone Smile!</h2>
      <p>
        Looking for a special gift or want to customize something unique? Reach us at{' '}
        <a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a>, DM <b>‘GIFT’</b> on WhatsApp at{' '}
        <a className="link" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">+91 73037 57736</a>, or follow us on Instagram{' '}
        <a className="link" href="https://www.instagram.com/preetiandyou" target="_blank" rel="noreferrer">@preetiandyou</a>.
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
        <Link className="btn btn-primary" to="/shop">Shop Now <ArrowRight size={14} /></Link>
        <Link className="btn btn-outline" to="/shop?category=gift-hampers">Explore Gift Hampers</Link>
        <a className="btn btn-outline" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">Customize Your Gift</a>
      </div>
    </InfoPage>
  );
}

export function Contact() {
  return (
    <InfoPage title="Let's Make Someone Smile!" eyebrow="Contact Preeti & You">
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
  ['How do I personalize my frame or gift?', 'We offer 2 design options for personalized gifts. Place your order or DM ‘GIFT’ on WhatsApp at +91 73037 57736 with your photos, names or message and we will share a preview before finalizing.'],
  ['What is the delivery time?', 'Orders are usually delivered within 4–7 business days across India. Customised gifts may take 1–2 extra days for preparation.'],
  ['Is delivery free?', 'Yes, delivery is free on all orders above ₹499. Orders below ₹499 attract a flat ₹49 delivery fee.'],
  ['Do you have gifts under ₹299?', 'Yes! Explore our Under ₹299 Gifts collection for affordable keepsakes, cards, jewellery and thoughtful surprises.'],
  ['How do I return or exchange a product?', 'Uncustomized items can be returned or exchanged within 14 days of delivery in unused, original packaging. Personalized items are eligible for replacement if damaged in transit.'],
  ['Can I cancel my order?', 'You can cancel an order before it is customized or shipped. Contact our support team on WhatsApp (+91 73037 57736) with your order number.'],
  ['What payment methods do you accept?', 'When connected to Shopify, checkout supports credit/debit cards, UPI, NetBanking, wallets and other methods enabled on our store.'],
  ['How do I use a coupon code?', 'Enter your coupon code on the cart page or at Shopify checkout. NEW100 gives you ₹100 off your first order.'],
];

export function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <InfoPage title="Frequently Asked Questions" eyebrow="Quick Answers">
      <p>Everything you need to know about gifting with Preeti &amp; You. Can&apos;t find your answer? <Link className="link" to="/contact">Get in touch</Link>.</p>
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
    <InfoPage title="Returns & Refunds" eyebrow="Return Policy">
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
    <InfoPage title="Cancel Order" eyebrow="Order Help">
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
    <InfoPage title="Terms & Conditions" eyebrow="Legal">
      <h2>Using this store</h2>
      <p>By browsing or placing an order on Preeti &amp; You, you agree to these terms. Product descriptions, images and prices are provided for guidance and may change without notice.</p>
      <h2>Orders and payments</h2>
      <p>Orders are confirmed only after successful payment. Prices are inclusive of applicable taxes unless stated otherwise. Delivery charges, if any, are displayed at checkout.</p>
      <h2>Returns and exchanges</h2>
      <p>Returns are handled as described in our <Link className="link" to="/return-order">Returns &amp; Refunds</Link> policy.</p>
      <h2>Contact</h2><p>Questions about these terms? Email <a className="link" href="mailto:preetiandyou01@gmail.com">preetiandyou01@gmail.com</a>.</p>
    </InfoPage>
  );
}

export function Privacy() {
  return (
    <InfoPage title="Privacy Policy" eyebrow="Your Data">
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
    <InfoPage title="Corporate & Bulk Gifting" eyebrow="Grow With Us">
      <p>Looking for festive hampers, return favours or bulk personalized gifts? Partner with Preeti &amp; You for curated hampers, photo frames and keepsakes tailored to your occasion.</p>
      <h2>Why partner with us</h2>
      <ul><li>Curated, personalized gifting catalogue with 2 design options</li><li>Premium gift packaging ready for events, weddings and festivals</li><li>Dedicated support from Delhi NCR across India</li><li>Flexible bulk &amp; custom pricing</li></ul>
      <p>Enquire by emailing <a className="link" href="mailto:preetiandyou01@gmail.com?subject=Bulk%20Gifting%20Enquiry">preetiandyou01@gmail.com</a>, or DM <b>‘GIFT’</b> on <a className="link" href="https://wa.me/917303757736?text=GIFT" target="_blank" rel="noreferrer">WhatsApp</a>.</p>
    </InfoPage>
  );
}

export function Blog() {
  const posts = [
    ['5 ways to make a personalized photo frame unforgettable', 'Photo Frames', 'Turn favourite memories into keepsakes with custom dates, notes and our 2 design options.'],
    ['How to build the perfect birthday gift hamper', 'Gift Hampers', 'Combine trendy jewellery, keepsakes and heartfelt cards for a surprise they will always remember.'],
    ['Thoughtful gifts under ₹299 that still feel special', 'Budget Gifting', 'Affordable luxury ideas for friends, colleagues and just-because surprises.'],
    ['Choosing the right gift for every occasion', 'Occasion Guide', 'From anniversaries and Valentine’s Day to Rakhi and thank-you notes — a quick gifting checklist.'],
  ];
  return (
    <InfoPage title="The Preeti & You Journal" eyebrow="Gifting Notes">
      <p>Gifting ideas, occasion guides and little inspirations to make someone&apos;s day extraordinary.</p>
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
  const countFor = (cat) => products.filter((p) => {
    if (cat.slug === 'under-299-gifts' && p.price > 0 && p.price <= 299) return true;
    if (p.categoryId === cat.id || p.categoryIds?.includes(cat.id)) return true;
    const tags = (p.tags || []).map((t) => String(t).trim().toLowerCase());
    if (slugify(p.productType || '') === cat.slug) return true;
    return tags.includes(cat.slug) || tags.includes(`cat-${cat.slug}`);
  }).length;

  return (
    <div className="container">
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
      <div className="empty-state" style={{ padding: '100px 20px' }}>
        <div style={{ fontSize: 60, fontWeight: 800, color: 'var(--amber)' }}>404</div>
        <h3>We couldn&apos;t find that page</h3>
        <p>The page you&apos;re looking for may have moved or no longer exists.</p>
        <Link className="btn btn-primary" to="/">Back to Home</Link>
      </div>
    </div>
  );
}
