// The corporate "new joinee kits" page: shared by the React page
// (src/pages/Corporate.jsx) and the build-time prerender, so Google and
// visitors read the same words. Plain JS: no JSX here.

export const KITS_PATH = '/corporate/new-joinee-kits';

export const KITS_PAGE = {
  path: KITS_PATH,
  title: 'New Joinee Kits & Welcome Hampers for Companies',
  h1: 'New joinee kits that make day one feel special',
  description: 'Personalised new joinee (onboarding) kits and welcome hampers for companies: employee name, your logo, useful desk gifts, premium packing. Delhi NCR office delivery and shipping across India. Get a quote.',
  answer: 'Preeti & You makes personalised new joinee kits for companies: a welcome box with each employee’s name, your logo and useful, giftable items, packed in a premium box and delivered to your office in Delhi NCR or to employees’ homes across India. Tell us how many kits, your budget per kit and the date, and we share 2 design options.',
  items: [
    ['Personalised welcome card', 'The joinee’s name and a note from the team or the founder.'],
    ['Mug or sipper', 'With their name, your logo or a line from your culture deck.'],
    ['Notebook or diary and pen', 'Branded stationery they will actually use in the first week.'],
    ['Desk photo frame', 'A personalised frame or polaroid set for the new desk.'],
    ['Keychain or badge holder', 'Small, useful and branded.'],
    ['Crochet desk flower or plant', 'Handmade, never wilts, brightens the workstation.'],
    ['Chocolates and snacks', 'A sweet welcome for the first day.'],
    ['Tote bag', 'Branded, for laptops, lunch and everything in between.'],
  ],
  reasons: [
    ['Personal for every joinee', 'Each kit can carry the employee’s name, so it feels made for them, not picked from a shelf.'],
    ['Your brand, done neatly', 'Your logo and colours on the box, card and selected items.'],
    ['2 design options first', 'You approve the design before we make the full batch.'],
    ['Office or home delivery', 'Bulk delivery to your Delhi NCR office, or kits shipped to remote joinees across India.'],
    ['Any budget', 'We build the kit around your budget per employee, from a simple welcome box to a premium hamper.'],
    ['One contact on WhatsApp', 'Quick answers, photos of samples and updates on the same chat.'],
  ],
  steps: [
    ['Tell us what you need', 'Number of kits, budget per kit, date and whether you want your logo. The form below takes a minute.'],
    ['Get options and a quote', 'We suggest kit contents and share 2 design options with a price per kit.'],
    ['Approve the sample', 'We finalise the design and, where needed, show you a sample.'],
    ['We pack and deliver', 'Kits are personalised, packed and delivered to your office or to each joinee.'],
  ],
  alsoFor: [
    'Diwali and festive hampers for employees',
    'Work anniversary and milestone gifts',
    'Offsite, town hall and event giveaways',
    'Client and partner thank-you gifts',
  ],
  faqs: [
    ['What is a new joinee kit?', 'A new joinee kit (also called an onboarding or welcome kit) is a gift box a company gives to new employees on their first day. It usually has a welcome card, branded stationery, a mug or sipper and a few personal touches, so the joinee feels welcome and part of the team.'],
    ['Can you add our company logo and each employee’s name?', 'Yes. We can put your logo on the box, card and selected items, and personalise each kit with the employee’s name. You see 2 design options before the full batch is made.'],
    ['How many kits can I order?', 'Share how many kits you need, even for a small batch, and we will confirm the options, price and timeline for that quantity.'],
    ['Can you deliver to employees who work from home?', 'Yes. We deliver in bulk to offices in Delhi NCR and can ship kits to individual employees across India.'],
    ['How early should we order?', 'Tell us the date you need the kits in the form. Ordering early leaves time for design approval and samples, especially when your logo is printed on items.'],
    ['What does a kit cost?', 'It depends on the items and the quantity. Pick a budget per kit in the form and we will suggest the best kit for that budget with a clear price.'],
  ],
};

export const KIT_TYPE_OPTIONS = [
  ['new-joinee', 'New joinee / onboarding kits'],
  ['festive', 'Diwali or festive hampers'],
  ['work-anniversary', 'Work anniversary gifts'],
  ['event', 'Event or offsite giveaways'],
  ['other', 'Something else'],
];

export const BUDGET_OPTIONS = [
  ['under-500', 'Under ₹500 per kit'],
  ['500-1000', '₹500 – ₹1,000 per kit'],
  ['1000-2000', '₹1,000 – ₹2,000 per kit'],
  ['2000-3500', '₹2,000 – ₹3,500 per kit'],
  ['3500-plus', '₹3,500+ per kit'],
  ['not-sure', 'Not sure yet'],
];
