/*
 * Delhi NCR gift pages: one hub (/gifts/delhi-ncr), the NCR cities, the five
 * Delhi zones, and Delhi pages for each gift type. Each page has its own
 * intro, localities, picks and FAQs, so none is a copy with the place name
 * swapped. Kept deliberately small: one strong page per real search, not a
 * page for every area × gift × recipient (Google treats those as doorway pages).
 *
 * Delivery copy stays true to what the store promises: orders ship from
 * Delhi NCR, so local orders usually arrive sooner than the 4–7 business days
 * quoted for the rest of India. No same-day or fixed local times are claimed.
 *
 * Plain JavaScript: read by landingPages.js, the React page and
 * scripts/prerender-seo.mjs. Delhi localities come from delhiAreas.js.
 */
import { DELHI_AREAS } from './delhiAreas.js';

export const HUB_PATH = '/gifts/delhi-ncr';

/** One line used on every local page. */
export const localDeliveryLine = (place) =>
  `We pack and ship from Delhi NCR, so gifts to ${place} usually arrive sooner than the 4–7 business days we quote for the rest of India. Delivery is always free.`;

const STATE = {
  delhi: { '@type': 'State', name: 'Delhi' },
  up: { '@type': 'State', name: 'Uttar Pradesh' },
  haryana: { '@type': 'State', name: 'Haryana' },
};

const local = (slug, data) => ({ kind: 'local', path: `/gifts/${slug}`, parent: { name: 'Gifts in Delhi NCR', path: HUB_PATH }, ...data });

const deliveryFaq = (place) => [`How fast is gift delivery in ${place}?`, localDeliveryLine(place)];
const shopFaq = (place) => [`Is there a Preeti & You shop in ${place}?`, `Preeti & You is an online gift store based in Delhi NCR. You order on the website or on WhatsApp (+91 73037 57736) and we deliver to the door anywhere in ${place}.`];
const sendFaq = (place) => [`Can I send a gift to ${place} from another city or from abroad?`, `Yes. Place the order online, enter the ${place} delivery address at checkout and add your message on WhatsApp. We pack it as a gift and deliver free.`];

const CITY_RELATED = ['/gifts/delhi', '/gifts/noida', '/gifts/gurgaon', '/gifts/ghaziabad', '/gifts/faridabad'];
const ZONE_RELATED = ['/gifts/south-delhi', '/gifts/north-delhi', '/gifts/east-delhi', '/gifts/west-delhi', '/gifts/central-delhi'];
const TYPE_RELATED = ['/gifts/photo-frames-delhi', '/gifts/gift-hampers-delhi', '/gifts/personalised-gifts-delhi', '/gifts/jewellery-delhi', '/gifts/crochet-gifts-delhi', '/gifts/portrait-sketches-delhi'];
const others = (list, self) => list.filter((p) => p !== `/gifts/${self}`);

export const LOCAL_PAGES = [
  /* ------------------------------- hub ------------------------------- */
  {
    kind: 'local',
    path: HUB_PATH,
    parent: { name: 'Gift ideas', path: '/gifts' },
    place: { name: 'Delhi NCR', type: 'AdministrativeArea' },
    name: 'Gifts in Delhi NCR',
    h1: 'Personalised Gifts in Delhi NCR',
    title: 'Online Gift Delivery in Delhi NCR – Personalised Gifts, Free Delivery ₹500+',
    description: 'Personalised gifts delivered across Delhi NCR: photo frames, hampers, jewellery, crochet and sketches to Delhi, Noida, Gurgaon, Ghaziabad and Faridabad. Free delivery on orders of ₹500+.',
    intro: 'Preeti & You is a Delhi NCR gift brand, so this is home ground. We make personalised photo frames, portrait sketches, crochet flowers, jewellery and gift hampers, and deliver them free to every part of Delhi, Noida, Gurgaon, Ghaziabad and Faridabad. Order online, send your photos or names on WhatsApp, approve one of 2 designs, and we do the rest.',
    picks: [
      ['Personalised photo frame', 'The most-gifted item across NCR: your photos, printed and framed.'],
      ['Gift hamper', 'Ready-to-gift boxes, or build your own in an occasion box with fairy lights.'],
      ['Portrait sketch', 'Hand-drawn from a photo by our artists.'],
      ['Crochet bouquet', 'Hand-made roses and tulips that never wilt.'],
      ['Jewellery', 'Pendants, bracelets and earrings at pocket-friendly prices.'],
    ],
    faqs: [
      ['Which areas of Delhi NCR do you deliver to?', 'All of them: every zone of Delhi (South, North, East, West and Central), plus Noida, Greater Noida, Gurgaon (Gurugram), Ghaziabad and Faridabad.'],
      deliveryFaq('Delhi NCR'),
      ['What is the best gift to send in Delhi NCR?', 'Personalised photo frames and gift hampers are the most popular. For something hand-made, choose a portrait sketch or a crochet bouquet.'],
      shopFaq('Delhi NCR'),
      sendFaq('Delhi NCR'),
    ],
    related: [...CITY_RELATED, ...ZONE_RELATED, ...TYPE_RELATED],
  },

  /* ------------------------------ cities ----------------------------- */
  local('delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    name: 'Gifts in Delhi',
    h1: 'Online Gift Delivery in Delhi',
    title: 'Online Gift Delivery in Delhi – Personalised Gifts, Free Delivery ₹500+',
    description: 'Send personalised gifts anywhere in Delhi: photo frames, hampers, jewellery, crochet flowers and portrait sketches. Made in Delhi NCR, free delivery on ₹500+.',
    intro: 'Sending a gift to someone in Delhi? From Dwarka to Mayur Vihar and Rohini to Saket, we deliver personalised photo frames, gift hampers, portrait sketches, crochet flowers and jewellery free to every part of the city. Because we make and ship from Delhi NCR, Delhi orders are among the quickest we send.',
    picks: [
      ['Collage photo frame', 'Birthdays and anniversaries: many memories in one frame.'],
      ['Couple portrait sketch', 'A hand-drawn sketch of the two of you.'],
      ['Teddy gift hamper', 'A ready hamper with a teddy, flowers and treats.'],
      ['Crochet rose bouquet', 'Flowers that last long after the day.'],
    ],
    faqs: [
      deliveryFaq('Delhi'),
      ['Do you deliver to every part of Delhi?', 'Yes: South, North, East, West and Central Delhi, including Dwarka, Rohini, Janakpuri, Laxmi Nagar, Saket, Karol Bagh and everywhere in between.'],
      ['What gifts are popular in Delhi for birthdays?', 'Collage photo frames, portrait sketches and teddy hampers. For a small budget, see our gifts under ₹499.'],
      shopFaq('Delhi'),
      sendFaq('Delhi'),
    ],
    related: [...ZONE_RELATED, ...TYPE_RELATED.slice(0, 3), HUB_PATH],
  }),
  local('noida', {
    place: { name: 'Noida', type: 'City', containedIn: STATE.up },
    name: 'Gifts in Noida',
    h1: 'Online Gift Delivery in Noida & Greater Noida',
    title: 'Gift Delivery in Noida & Greater Noida – Personalised Gifts',
    description: 'Personalised gifts delivered in Noida and Greater Noida: photo frames, hampers, jewellery and sketches for homes, offices and campuses. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across Noida and Greater Noida: to homes in the sectors, to offices on the expressway and to students on campus. Photo frames and hampers are the favourites for birthdays and anniversaries, and our gifts under ₹499 suit hostel and office surprises.',
    picks: [
      ['Photo frame for a new home', 'A frame of family photos for a housewarming.'],
      ['Office or team gifts', 'Small personalised keepsakes; ask us about bulk orders.'],
      ['Gifts for students', 'Crochet flowers, polaroids and jewellery under ₹499.'],
      ['Couple hamper', 'For anniversaries and Valentine’s Day.'],
    ],
    faqs: [
      deliveryFaq('Noida'),
      ['Do you deliver to Greater Noida and Greater Noida West?', 'Yes. We deliver across Noida, Greater Noida and Greater Noida West, including societies, offices and university campuses.'],
      ['Can I order gifts in bulk for my Noida office?', 'Yes. Message us on WhatsApp (+91 73037 57736) or see our corporate and bulk gifting page for team and festive orders.'],
      shopFaq('Noida'),
      sendFaq('Noida'),
    ],
    related: [...others(CITY_RELATED, 'noida'), '/gifts/under-499', HUB_PATH],
  }),
  local('gurgaon', {
    place: { name: 'Gurugram', type: 'City', containedIn: STATE.haryana, alternateName: 'Gurgaon' },
    name: 'Gifts in Gurgaon',
    h1: 'Online Gift Delivery in Gurgaon (Gurugram)',
    title: 'Gift Delivery in Gurgaon (Gurugram) – Personalised Gifts',
    description: 'Personalised gifts delivered in Gurgaon (Gurugram): photo frames, hampers, jewellery and sketches for homes and offices. Free delivery on orders of ₹500+.',
    intro: 'From Cyber City offices to homes on Golf Course Road and in Sohna Road societies, we deliver personalised gifts across Gurgaon (Gurugram). Frames and portrait sketches make thoughtful work-anniversary and farewell gifts, and our hampers are made for birthdays and festivals.',
    picks: [
      ['Farewell or work-anniversary frame', 'A team photo, framed with a message.'],
      ['Portrait sketch', 'A personal gift for a boss, colleague or partner.'],
      ['Festive hamper', 'For Diwali, Christmas and New Year.'],
      ['Jewellery set', 'An easy gift for her.'],
    ],
    faqs: [
      deliveryFaq('Gurgaon'),
      ['Do you deliver to offices in Gurgaon?', 'Yes. Add the office address and a contact number at checkout; we deliver to offices and homes across Gurugram.'],
      ['What is a good farewell gift for a colleague in Gurgaon?', 'A personalised frame with a team photo, or a portrait sketch. Both carry a message and stay on their desk.'],
      shopFaq('Gurgaon'),
      sendFaq('Gurgaon'),
    ],
    related: [...others(CITY_RELATED, 'gurgaon'), '/gifts/for-colleagues', HUB_PATH],
  }),
  local('ghaziabad', {
    place: { name: 'Ghaziabad', type: 'City', containedIn: STATE.up },
    name: 'Gifts in Ghaziabad',
    h1: 'Online Gift Delivery in Ghaziabad',
    title: 'Gift Delivery in Ghaziabad – Personalised Gifts, Free Delivery ₹500+',
    description: 'Personalised gifts delivered in Ghaziabad, Indirapuram, Vaishali and Raj Nagar: photo frames, hampers, jewellery and crochet. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across Ghaziabad: Indirapuram, Vaishali, Vasundhara, Kaushambi, Raj Nagar Extension and beyond. Family photo frames, Rakhi and festive hampers and jewellery are the gifts people here order most.',
    picks: [
      ['Family photo frame', 'For parents and grandparents.'],
      ['Rakhi or festive hamper', 'For brothers, sisters and family.'],
      ['Jewellery', 'Pendants and earrings for sisters and mothers.'],
      ['Crochet flowers', 'A small surprise that lasts.'],
    ],
    faqs: [
      deliveryFaq('Ghaziabad'),
      ['Which parts of Ghaziabad do you deliver to?', 'All of Ghaziabad, including Indirapuram, Vaishali, Vasundhara, Kaushambi, Raj Nagar Extension, Crossings Republik and Kavi Nagar.'],
      ['Can I send Rakhi gifts to Ghaziabad?', 'Yes. See our Rakhi gifts and order a week or more before Raksha Bandhan for personalised items.'],
      shopFaq('Ghaziabad'),
      sendFaq('Ghaziabad'),
    ],
    related: [...others(CITY_RELATED, 'ghaziabad'), '/gifts/rakhi', '/gifts/for-parents', HUB_PATH],
  }),
  local('faridabad', {
    place: { name: 'Faridabad', type: 'City', containedIn: STATE.haryana },
    name: 'Gifts in Faridabad',
    h1: 'Online Gift Delivery in Faridabad',
    title: 'Gift Delivery in Faridabad – Personalised Gifts, Free Delivery ₹500+',
    description: 'Personalised gifts delivered in Faridabad and Greater Faridabad: photo frames, hampers, jewellery and portrait sketches. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across Faridabad, from the sectors and NIT to Greater Faridabad and Ballabgarh. Anniversary frames, couple sketches and hampers are the most-ordered gifts here.',
    picks: [
      ['Anniversary photo frame', 'Wedding or couple photos, framed.'],
      ['Couple portrait sketch', 'Drawn by hand from your photo.'],
      ['Gift hamper', 'Ready to gift, or build your own.'],
      ['Gifts under ₹299', 'Small surprises; free delivery on orders of ₹500+.'],
    ],
    faqs: [
      deliveryFaq('Faridabad'),
      ['Do you deliver to Greater Faridabad and Ballabgarh?', 'Yes. We deliver across Faridabad, including the sectors, NIT, Old Faridabad, Greater Faridabad and Ballabgarh.'],
      ['What is a good anniversary gift to send in Faridabad?', 'A personalised photo frame or a couple portrait sketch. Both are made from your photos, with 2 design options before printing.'],
      shopFaq('Faridabad'),
      sendFaq('Faridabad'),
    ],
    related: [...others(CITY_RELATED, 'faridabad'), '/gifts/anniversary', '/gifts/under-299', HUB_PATH],
  }),

  /* ---------------------------- Delhi zones --------------------------- */
  local('south-delhi', {
    place: { name: 'South Delhi', type: 'AdministrativeArea', containedIn: STATE.delhi },
    name: 'Gifts in South Delhi',
    h1: 'Gift Delivery in South Delhi',
    title: 'Gift Delivery in South Delhi – Saket, Hauz Khas, GK, Vasant Kunj',
    description: 'Personalised gifts delivered in South Delhi: Saket, Hauz Khas, Greater Kailash, Vasant Kunj, Malviya Nagar and Lajpat Nagar. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across South Delhi: Saket, Hauz Khas, Greater Kailash, Defence Colony, Vasant Kunj, Malviya Nagar, Lajpat Nagar and Kalkaji. Portrait sketches, couple frames and jewellery are the top picks here for birthdays and anniversaries.',
    picks: [['Portrait sketch', 'Hand-drawn from your photo.'], ['Couple photo frame', 'For anniversaries.'], ['Jewellery', 'Everyday pieces she will wear.']],
    faqs: [
      deliveryFaq('South Delhi'),
      ['Which South Delhi areas do you deliver to?', 'All of them, including Saket, Hauz Khas, Greater Kailash, Defence Colony, Vasant Kunj, Malviya Nagar, Lajpat Nagar, Kalkaji and Mehrauli.'],
      sendFaq('South Delhi'),
    ],
    related: [...others(ZONE_RELATED, 'south-delhi'), '/gifts/delhi', '/collections/portrait-sketches'],
  }),
  local('north-delhi', {
    place: { name: 'North Delhi', type: 'AdministrativeArea', containedIn: STATE.delhi },
    name: 'Gifts in North Delhi',
    h1: 'Gift Delivery in North Delhi',
    title: 'Gift Delivery in North Delhi – Rohini, Pitampura, Model Town',
    description: 'Personalised gifts delivered in North Delhi: Rohini, Pitampura, Model Town, Kamla Nagar and North Campus. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across North Delhi: Rohini, Pitampura, Shalimar Bagh, Model Town, Kamla Nagar, Civil Lines and the North Campus area. Students love our crochet flowers, polaroids and gifts under ₹499; families order photo frames and hampers.',
    picks: [['Gifts under ₹499', 'For friends and classmates.'], ['Crochet flowers', 'Hand-made and long-lasting.'], ['Family photo frame', 'For parents and grandparents.']],
    faqs: [
      deliveryFaq('North Delhi'),
      ['Do you deliver near North Campus?', 'Yes. We deliver to Kamla Nagar, Vijay Nagar, Mukherjee Nagar and the hostels and PGs around North Campus.'],
      sendFaq('North Delhi'),
    ],
    related: [...others(ZONE_RELATED, 'north-delhi'), '/gifts/delhi', '/gifts/under-499', '/gifts/for-friends'],
  }),
  local('east-delhi', {
    place: { name: 'East Delhi', type: 'AdministrativeArea', containedIn: STATE.delhi },
    name: 'Gifts in East Delhi',
    h1: 'Gift Delivery in East Delhi',
    title: 'Gift Delivery in East Delhi – Laxmi Nagar, Preet Vihar, Mayur Vihar',
    description: 'Personalised gifts delivered in East Delhi: Laxmi Nagar, Preet Vihar, Mayur Vihar, Patparganj and Shahdara. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across East Delhi: Laxmi Nagar, Preet Vihar, Mayur Vihar, Patparganj, Anand Vihar and Shahdara. Birthday hampers, photo frames and jewellery for sisters and mothers are the favourites here.',
    picks: [['Birthday hamper', 'Ready to gift.'], ['Photo frame', 'Your memories, printed.'], ['Jewellery for her', 'Pendants and earrings.']],
    faqs: [
      deliveryFaq('East Delhi'),
      ['Which East Delhi areas do you deliver to?', 'All of them, including Laxmi Nagar, Preet Vihar, Mayur Vihar, Patparganj, Anand Vihar, Shahdara and Dilshad Garden.'],
      sendFaq('East Delhi'),
    ],
    related: [...others(ZONE_RELATED, 'east-delhi'), '/gifts/delhi', '/gifts/birthday', '/gifts/for-sister'],
  }),
  local('west-delhi', {
    place: { name: 'West Delhi', type: 'AdministrativeArea', containedIn: STATE.delhi },
    name: 'Gifts in West Delhi',
    h1: 'Gift Delivery in West Delhi & Dwarka',
    title: 'Gift Delivery in West Delhi – Dwarka, Janakpuri, Rajouri Garden',
    description: 'Personalised gifts delivered in West Delhi: Dwarka, Janakpuri, Rajouri Garden, Punjabi Bagh, Tilak Nagar and Vikaspuri. Free delivery on orders of ₹500+.',
    intro: 'We deliver personalised gifts across West Delhi: Dwarka, Janakpuri, Rajouri Garden, Punjabi Bagh, Tilak Nagar, Vikaspuri and Uttam Nagar. Couple hampers, anniversary frames and festive gifts top the list here.',
    picks: [['Couple hamper', 'For anniversaries and Valentine’s Day.'], ['Anniversary frame', 'Wedding photos, framed.'], ['Festive hamper', 'Diwali, Christmas and New Year.']],
    faqs: [
      deliveryFaq('West Delhi'),
      ['Do you deliver to all Dwarka sectors?', 'Yes. We deliver to every Dwarka sector, and across Janakpuri, Rajouri Garden, Punjabi Bagh, Tilak Nagar, Vikaspuri and Uttam Nagar.'],
      sendFaq('West Delhi'),
    ],
    related: [...others(ZONE_RELATED, 'west-delhi'), '/gifts/delhi', '/gifts/anniversary', '/gifts/for-couple'],
  }),
  local('central-delhi', {
    place: { name: 'Central Delhi', type: 'AdministrativeArea', containedIn: STATE.delhi },
    name: 'Gifts in Central Delhi',
    h1: 'Gift Delivery in Central Delhi',
    title: 'Gift Delivery in Central Delhi – Connaught Place, Karol Bagh',
    description: 'Personalised gifts delivered in Central Delhi: Connaught Place, Karol Bagh, Rajendra Place, Paharganj and Daryaganj. Free delivery on orders of ₹500+ to homes and offices.',
    intro: 'We deliver personalised gifts across Central Delhi, to homes and offices in Connaught Place, Karol Bagh, Rajendra Place, Patel Nagar, Paharganj and Daryaganj. Desk-friendly frames and portrait sketches make good office gifts; hampers suit family occasions.',
    picks: [['Desk photo frame', 'For an office or home desk.'], ['Portrait sketch', 'A personal keepsake.'], ['Gift hamper', 'For family occasions.']],
    faqs: [
      deliveryFaq('Central Delhi'),
      ['Do you deliver to offices in Connaught Place?', 'Yes. Add the office address and a contact number at checkout; we deliver to offices and homes across Central Delhi.'],
      sendFaq('Central Delhi'),
    ],
    related: [...others(ZONE_RELATED, 'central-delhi'), '/gifts/delhi', '/gifts/for-colleagues'],
  }),

  /* ------------------------- Delhi × gift type ------------------------ */
  local('photo-frames-delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    parent: { name: 'Gifts in Delhi', path: '/gifts/delhi' },
    match: { tag: 'cat-photo-frames' },
    name: 'Photo Frames in Delhi',
    h1: 'Personalised Photo Frames in Delhi',
    title: 'Personalised Photo Frames in Delhi – Free Delivery ₹500+',
    description: 'Personalised photo frames delivered in Delhi NCR: wooden, collage and wall-set frames printed with your photos. 2 design options, free delivery on ₹500+.',
    intro: 'Want a custom photo frame in Delhi without going to a studio? Order online, send your photos on WhatsApp, and we design, print and frame them in Delhi NCR, then deliver free to your door. You approve one of 2 designs before anything is printed.',
    picks: [['Wooden frame', 'Warm and classic.'], ['Collage frame', 'Many photos in one.'], ['Wall set', 'A gallery wall in one order.']],
    faqs: [
      ['Where can I get a personalised photo frame made in Delhi?', 'Order it online here. We make it in Delhi NCR from the photos you send on WhatsApp and deliver free anywhere in Delhi NCR.'],
      deliveryFaq('Delhi'),
      ['Can I see the frame design before it is printed?', 'Yes. We share 2 design options and print only after you approve one.'],
    ],
    related: [...others(TYPE_RELATED, 'photo-frames-delhi'), '/collections/photo-frames', '/guides/how-to-choose-a-photo-frame'],
  }),
  local('gift-hampers-delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    parent: { name: 'Gifts in Delhi', path: '/gifts/delhi' },
    match: { tag: 'cat-gift-hampers' },
    name: 'Gift Hampers in Delhi',
    h1: 'Gift Hampers Delivered in Delhi',
    title: 'Gift Hamper Delivery in Delhi – Ready or Build Your Own',
    description: 'Gift hampers delivered in Delhi NCR: teddy, couple and festive hampers, or build your own in an occasion box with fairy lights. Free delivery on orders of ₹500+.',
    intro: 'Send a gift hamper anywhere in Delhi: pick a ready teddy, couple or festive hamper, or build your own in a Birthday, Love, Sorry or Christmas box with fairy lights. We pack it in Delhi NCR with your message and deliver free.',
    picks: [['Teddy hamper', 'Soft, sweet and ready.'], ['Couple hamper', 'Made for two.'], ['Build your own', 'Choose every item.']],
    faqs: [
      ['Can I build my own gift hamper for delivery in Delhi?', 'Yes. Use Build Your Hamper: choose the occasion box, add the gifts you like, and we pack it with lights, a ribbon and your message.'],
      deliveryFaq('Delhi'),
      ['Can I add a message card to the hamper?', 'Yes. Send your message on WhatsApp after ordering and we add a card.'],
    ],
    related: [...others(TYPE_RELATED, 'gift-hampers-delhi'), '/build-your-hamper', '/collections/gift-hampers'],
  }),
  local('personalised-gifts-delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    parent: { name: 'Gifts in Delhi', path: '/gifts/delhi' },
    match: { tag: 'cat-personalised-gifts' },
    name: 'Personalised Gifts in Delhi',
    h1: 'Personalised Gifts in Delhi',
    title: 'Personalised Gifts in Delhi – Made in Delhi NCR, Free Delivery ₹500+',
    description: 'Personalised gifts made in Delhi NCR with your photos, names and words: frames, sketches, polaroids and keepsakes. Free delivery in Delhi on orders of ₹500+.',
    intro: 'Our personalised gifts are designed and made in Delhi NCR with your photos, names and words: frames, portrait sketches, polaroids and keepsakes. Order online, send the details on WhatsApp, approve one of 2 designs, and we deliver free in Delhi.',
    picks: [['Photo frames', 'Your memories, printed.'], ['Portrait sketches', 'Hand-drawn from a photo.'], ['Name and date keepsakes', 'For birthdays and anniversaries.']],
    faqs: [
      ['How long does a personalised gift take in Delhi?', 'Making takes 1–2 days after you approve the design. Delhi NCR delivery then usually arrives sooner than our 4–7 business-day estimate for the rest of India.'],
      ['How do I send my photos?', 'On WhatsApp at +91 73037 57736 after you order. Send original photos, not screenshots.'],
      shopFaq('Delhi'),
    ],
    related: [...others(TYPE_RELATED, 'personalised-gifts-delhi'), '/collections/personalised-gifts'],
  }),
  local('jewellery-delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    parent: { name: 'Gifts in Delhi', path: '/gifts/delhi' },
    match: { tag: 'cat-jewellery-accessories' },
    name: 'Jewellery Gifts in Delhi',
    h1: 'Jewellery Gifts Delivered in Delhi',
    title: 'Jewellery Gifts in Delhi – Pendants, Bracelets, Earrings',
    description: 'Jewellery gifts delivered in Delhi NCR: pendants, charm bracelets and earring sets, gift-packed at pocket-friendly prices. Free delivery on orders of ₹500+.',
    intro: 'Pendants, charm bracelets and earring sets, gift-packed and delivered free in Delhi on orders of ₹500+. Jewellery is the easiest gift for a girlfriend, sister, wife or mother: pick a piece, add a message, and we send it ready to hand over.',
    picks: [['Pendant', 'Dainty and everyday.'], ['Charm bracelet', 'She can stack it.'], ['Earring set', 'For every outfit.']],
    faqs: [
      ['Is the jewellery gift-packed?', 'Yes. Every piece arrives packed and ready to gift.'],
      deliveryFaq('Delhi'),
      ['Can I return jewellery?', 'Unused jewellery in its original packaging can be returned or exchanged within 14 days of delivery.'],
    ],
    related: [...others(TYPE_RELATED, 'jewellery-delhi'), '/collections/jewellery', '/gifts/for-her'],
  }),
  local('crochet-gifts-delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    parent: { name: 'Gifts in Delhi', path: '/gifts/delhi' },
    match: { tag: 'cat-crochet-gifts' },
    name: 'Crochet Gifts in Delhi',
    h1: 'Crochet Flowers & Gifts in Delhi',
    title: 'Crochet Flowers & Bouquets in Delhi – Hand-made, Free Delivery ₹500+',
    description: 'Hand-made crochet rose bouquets, tulips and keepsakes delivered in Delhi NCR. Flowers that never wilt, with free delivery on orders of ₹500+.',
    intro: 'Crochet flowers are hand-made, stitch by stitch, by artists who work with us, and they never wilt. Send a crochet rose bouquet or tulips anywhere in Delhi for Rose Day, a birthday or just because; delivery is free on orders of ₹500+.',
    picks: [['Rose bouquet', 'Forever roses.'], ['Tulips', 'Bright and cheerful.'], ['Small keepsakes', 'Cute desk gifts.']],
    faqs: [
      ['Are crochet flowers a good alternative to real flowers in Delhi?', 'Yes. They do not wilt in the heat or need water, so they stay on a desk or shelf for years.'],
      deliveryFaq('Delhi'),
    ],
    related: [...others(TYPE_RELATED, 'crochet-gifts-delhi'), '/collections/crochet-gifts', '/gifts/valentines-day'],
  }),
  local('portrait-sketches-delhi', {
    place: { name: 'Delhi', type: 'City', containedIn: STATE.delhi },
    parent: { name: 'Gifts in Delhi', path: '/gifts/delhi' },
    match: { tag: 'cat-portrait-sketches' },
    name: 'Portrait Sketches in Delhi',
    h1: 'Portrait Sketch from Photo in Delhi',
    title: 'Portrait Sketch Artist in Delhi – Hand-Drawn from Photo',
    description: 'Hand-drawn portrait sketches from your photo by our artists: single, couple and family sketches delivered in Delhi NCR. Free delivery on orders of ₹500+.',
    intro: 'Looking for a sketch artist in Delhi? Our artists draw single, couple and family portraits by hand from any clear photo. Order online, send the photo on WhatsApp, and we deliver the finished sketch free in Delhi.',
    picks: [['Single portrait', 'One person, hand-drawn.'], ['Couple sketch', 'For anniversaries.'], ['Family sketch', 'Everyone together.']],
    faqs: [
      ['Do I need to visit the artist in Delhi?', 'No. Everything happens online: send a clear photo on WhatsApp after ordering and we deliver the finished sketch.'],
      ['Which photo works best?', 'A clear, well-lit photo where faces are visible. Send the original image, not a screenshot.'],
      deliveryFaq('Delhi'),
    ],
    related: [...others(TYPE_RELATED, 'portrait-sketches-delhi'), '/collections/portrait-sketches', '/gifts/for-couple'],
  }),
];

/** schema.org Place for a local page, or null. */
export function placeSchema(page) {
  if (!page.place) return null;
  const { name, type, containedIn, alternateName } = page.place;
  return {
    '@type': type,
    name,
    ...(alternateName ? { alternateName } : {}),
    containedInPlace: containedIn || { '@type': 'Country', name: 'India' },
  };
}

/* --------------------- Delhi localities (delhiAreas.js) --------------------- */
/*
 * /gifts/delhi/<area> for 100+ Delhi localities. Each page uses the area's own
 * landmarks and description, gift picks for the kind of area (families,
 * students, offices, markets), and links to neighbouring localities and its zone.
 */

const ZONES = {
  south: { name: 'South Delhi', path: '/gifts/south-delhi' },
  north: { name: 'North Delhi', path: '/gifts/north-delhi' },
  east: { name: 'East Delhi', path: '/gifts/east-delhi' },
  west: { name: 'West Delhi', path: '/gifts/west-delhi' },
  central: { name: 'Central Delhi', path: '/gifts/central-delhi' },
};

const AREA_KIND = {
  home: {
    picks: [
      ['Family photo frame', 'Collage or wooden frames for parents and grandparents.'],
      ['Gift hamper', 'Ready to hand over, or build your own in an occasion box.'],
      ['Portrait sketch', 'A hand-drawn portrait of the family or a couple.'],
      ['Crochet bouquet', 'Hand-made flowers that never wilt.'],
    ],
    popular: 'Family photo frames, anniversary frames and gift hampers are the most-sent gifts to homes here, with portrait sketches for something hand-made.',
    type: '/gifts/photo-frames-delhi',
  },
  student: {
    picks: [
      ['Gifts under ₹499', 'Pocket-friendly surprises for friends and roommates.'],
      ['Crochet flowers', 'A birthday or Rose Day gift that lasts.'],
      ['Jewellery', 'Pendants, bracelets and earrings she can wear daily.'],
      ['Build your own hamper', 'Chocolates, beauty and little treats in one box.'],
    ],
    popular: 'Students and young professionals here mostly send gifts under ₹499, crochet flowers, jewellery and build-your-own hampers to PGs and hostels.',
    type: '/gifts/crochet-gifts-delhi',
  },
  office: {
    picks: [
      ['Desk photo frame', 'A team or family photo for the office desk.'],
      ['Portrait sketch', 'A thoughtful farewell or work-anniversary gift.'],
      ['Festive hamper', 'For Diwali, Christmas and New Year at work.'],
      ['Bulk gifting', 'Personalised gifts for the whole team; ask us on WhatsApp.'],
    ],
    popular: 'Offices here order desk photo frames, portrait sketches for farewells and festive hampers; we also take bulk orders for teams.',
    type: '/gifts/gift-hampers-delhi',
  },
  market: {
    picks: [
      ['Personalised photo frame', 'Something no market stall can sell: your own photos.'],
      ['Jewellery gift', 'Gift-packed and ready to hand over.'],
      ['Gift hamper', 'A complete gift in one box.'],
      ['Gifts under ₹299', 'Small surprises; free delivery on orders of ₹500+.'],
    ],
    popular: 'People here can buy almost anything nearby, so they come to us for what is personal: photo frames and sketches made from their own photos, plus gift-packed jewellery and hampers.',
    type: '/gifts/personalised-gifts-delhi',
  },
};

export const AREA_PAGES = DELHI_AREAS.map(([slug, name, zone, landmarks, kind, about], _, all) => {
  const z = ZONES[zone];
  const k = AREA_KIND[kind];
  const siblings = all.filter((a) => a[2] === zone);
  const at = siblings.findIndex((a) => a[0] === slug);
  // Up to 4 localities listed next to this one in the same zone.
  const near = [...siblings.slice(Math.max(0, at - 2), at), ...siblings.slice(at + 1, at + 3)];
  // "the area near X" reads as is; a list of landmarks becomes "the area around …".
  const around = landmarks.startsWith('the ') ? landmarks : `the area around ${landmarks}`;
  return {
    kind: 'area',
    path: `/gifts/delhi/${slug}`,
    parent: { name: `Gifts in ${z.name}`, path: z.path },
    place: { name, type: 'Place', containedIn: { '@type': 'AdministrativeArea', name: z.name, containedInPlace: STATE.delhi } },
    name: `Gifts in ${name}`,
    h1: `Gift Delivery in ${name}, Delhi`,
    title: `Gift Delivery in ${name}, Delhi – Personalised Gifts`,
    description: `Personalised photo frames, hampers, jewellery and crochet gifts delivered in ${name} (free delivery on orders of ₹500+), ${z.name}, including ${around}.`,
    intro: `Sending a gift to someone in ${name}? ${about} We deliver personalised photo frames, gift hampers, portrait sketches, crochet flowers and jewellery to homes and offices across ${name}, including ${around}. Order online, send your photos or names on WhatsApp, approve one of 2 designs, and we deliver free.`,
    picks: k.picks,
    faqs: [
      [`Do you deliver gifts in ${name}?`, `Yes. We deliver to every part of ${name} in ${z.name}, including ${around}. Delivery is free on orders of ₹500+.`],
      deliveryFaq(name),
      [`What gifts are popular in ${name}?`, k.popular],
      sendFaq(name),
    ],
    related: [...near.map((a) => `/gifts/delhi/${a[0]}`), z.path, k.type, '/gifts/delhi'],
  };
});

// Each zone page links to all of its localities.
for (const page of LOCAL_PAGES) {
  const zone = Object.entries(ZONES).find(([, z]) => z.path === page.path)?.[0];
  if (zone) page.related = [...page.related, ...AREA_PAGES.filter((a) => a.parent.path === page.path).map((a) => a.path)];
}
LOCAL_PAGES.push(...AREA_PAGES);
