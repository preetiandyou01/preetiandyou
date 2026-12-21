/*
 * Gift landing pages: /gifts/for-<recipient>, /gifts/<occasion>, /gifts/under-<price>,
 * /gifts/<occasion>-for-<recipient> and /collections/<category>.
 *
 * Each page opens with a short, direct answer (what to gift and why), then a
 * list of popular picks, the matching products, FAQs and links to related
 * pages. The same data feeds the React page (pages/GiftLanding.jsx) and the
 * build-time HTML for search engines and AI assistants (scripts/prerender-seo.mjs),
 * so this file must stay plain JavaScript with no browser-only imports.
 *
 * Copy here never names a fixed price: prices come live from Shopify.
 */
import { findGift, productsForGift, nextDate } from './giftFinder.js';
import { LOCAL_PAGES } from './localPages.js';

// Questions every gift page answers; page-specific FAQs come first.
export const COMMON_FAQS = [
  ['Is delivery free?', 'Delivery is free across India on orders of ₹500+ on orders of ₹500 or more; below ₹500 it is ₹100. Most orders arrive in 4–7 business days; personalised gifts can take 1–2 extra days to make.'],
  ['How do I personalise the gift?', 'Place the order, then send your photos, names or message on WhatsApp at +91 73037 57736 (DM ‘GIFT’). We share 2 design options and print only after you approve one.'],
];

const recipient = (slug, data) => ({ kind: 'recipient', path: `/gifts/for-${slug}`, match: { gift: slug }, hamperFor: slug, ...data });
const occasion = (slug, data) => ({ kind: 'occasion', path: `/gifts/${slug}`, match: { gift: slug }, occasion: slug, ...data });
const collection = (slug, data) => ({ kind: 'collection', path: `/collections/${slug}`, ...data });
const combo = (occasionSlug, recipientSlug, data) => ({
  kind: 'combo',
  path: `/gifts/${occasionSlug}-for-${recipientSlug}`,
  match: { gift: recipientSlug, boost: data.boost },
  occasion: occasionSlug,
  hamperFor: recipientSlug,
  ...data,
});

export const LANDING_PAGES = [
  /* ----------------------------- recipients ----------------------------- */
  recipient('her', {
    name: 'Gifts for Her',
    h1: 'Personalised Gifts for Her',
    title: 'Personalised Gifts for Her Online – Free Delivery ₹500+',
    description: 'Personalised gifts for her: photo frames with your memories, pendants, crochet flowers, sketches and hampers. Free delivery across India on orders of ₹500+.',
    intro: 'The best gifts for her are the ones made around your story: a photo frame of your favourite memories, a dainty pendant, a hand-made crochet bouquet or a portrait sketch. Pick one, send us your photos or names on WhatsApp, and we make it, pack it and deliver it free anywhere in India.',
    picks: [
      ['Photo frame or collage', 'Your favourite pictures together, ready to hang or keep on her desk.'],
      ['Jewellery', 'A pendant, bracelet or earring set she can wear every day.'],
      ['Crochet flowers', 'Hand-made roses and tulips that never wilt.'],
      ['Portrait sketch', 'A hand-drawn sketch from your photo.'],
      ['Gift hamper', 'A ready-to-gift box with a teddy, flowers and little treats.'],
    ],
    faqs: [
      ['What is a good gift for her that feels personal?', 'A custom photo frame or collage with your memories is the most personal choice. A portrait sketch from a favourite photo, or a hamper you build yourself, also feel made just for her.'],
      ['What can I gift her on a small budget?', 'Crochet flowers, jewellery pieces and small photo frames are pocket-friendly. See our gifts under ₹499 for the full list.'],
    ],
    related: ['/gifts/for-girlfriend', '/gifts/for-wife', '/gifts/for-mother', '/gifts/for-sister', '/gifts/under-499'],
  }),
  recipient('him', {
    name: 'Gifts for Him',
    h1: 'Personalised Gifts for Him',
    title: 'Personalised Gifts for Him Online – Free Delivery ₹500+',
    description: 'Gifts for him that he will actually keep: photo frames, portrait sketches, hampers for him and keepsakes. Free delivery across India on orders of ₹500+.',
    intro: 'Men often say they want nothing, yet they keep the gifts that hold a memory. A wooden photo frame of a trip together, a hand-drawn portrait sketch or a hamper picked for him works for a boyfriend, husband, brother or father. Every order ships free across India.',
    picks: [
      ['Wooden photo frame', 'A clean, classic frame for his desk or wall.'],
      ['Portrait sketch', 'A hand-drawn sketch from your favourite photo of him.'],
      ['Hamper for him', 'Snacks, chocolates and keepsakes packed together.'],
      ['Build your own hamper', 'Choose each item yourself.'],
    ],
    faqs: [
      ['What do you gift a man who has everything?', 'Something he cannot buy for himself: a photo frame of a shared memory, a portrait sketch, or a hamper you put together around what he loves.'],
      ['Are there gifts for him for every relationship?', 'Yes. See our pages for boyfriend, husband, father and brother; each one is picked for that relationship.'],
    ],
    related: ['/gifts/for-boyfriend', '/gifts/for-husband', '/gifts/for-father', '/gifts/for-brother', '/gifts/under-999'],
  }),
  recipient('wife', {
    name: 'Gifts for Wife',
    h1: 'Gifts for Wife',
    title: 'Romantic Gifts for Wife – Personalised, Free Delivery ₹500+',
    description: 'Romantic, personalised gifts for your wife: memory photo frames, jewellery, crochet roses and couple hampers. Free delivery across India on orders of ₹500+.',
    intro: 'For your wife, the most loved gifts bring back your shared moments: a collage frame of your wedding and travels, a pendant she can wear daily, crochet roses that last forever, or a couple hamper for a quiet evening together. We make them with your photos and deliver free across India.',
    picks: [
      ['Collage photo frame', 'Your wedding, travels and everyday moments in one frame.'],
      ['Pendant or bracelet', 'Jewellery she will wear every day.'],
      ['Crochet rose bouquet', 'Roses that never wilt, made by hand.'],
      ['Couple hamper', 'A box made for the two of you.'],
    ],
    faqs: [
      ['What is the best anniversary gift for a wife?', 'A collage or wall photo frame with photos from each year together is a favourite. Pair it with jewellery or crochet roses for a bigger surprise. See our anniversary gifts for wife page.'],
      ['Can I add a message for my wife?', 'Yes. Send the message with your photos on WhatsApp after ordering and we add it to the design.'],
    ],
    related: ['/gifts/anniversary-for-wife', '/gifts/birthday-for-wife', '/gifts/karwa-chauth', '/gifts/for-couple', '/collections/jewellery'],
  }),
  recipient('husband', {
    name: 'Gifts for Husband',
    h1: 'Gifts for Husband',
    title: 'Personalised Gifts for Husband – Free Delivery ₹500+',
    description: 'Personalised gifts for your husband: wooden photo frames, portrait sketches, hampers for him and couple gifts. Free delivery across India on orders of ₹500+.',
    intro: 'For your husband, choose a gift that says “us”: a wooden photo frame of your best day together, a portrait sketch of the two of you, or a hamper filled with things he enjoys. Each one is made with your photos and delivered anywhere in India, free on orders of ₹500+.',
    picks: [
      ['Wooden photo frame', 'Your best day together, framed for his desk.'],
      ['Couple portrait sketch', 'A hand-drawn sketch of the two of you.'],
      ['Hamper for him', 'Treats and keepsakes packed in one box.'],
      ['Couple gifts', 'Gifts made for both of you.'],
    ],
    faqs: [
      ['What should I gift my husband on our anniversary?', 'A photo frame or sketch of the two of you is the most personal choice. See our anniversary gifts for husband page for the full list.'],
      ['What can I gift my husband on his birthday?', 'A hamper for him or a wooden frame with photos from his year works well. You can also build your own hamper.'],
    ],
    related: ['/gifts/anniversary-for-husband', '/gifts/birthday-for-husband', '/gifts/for-him', '/gifts/for-couple', '/collections/portrait-sketches'],
  }),
  recipient('girlfriend', {
    name: 'Gifts for Girlfriend',
    h1: 'Gifts for Girlfriend',
    title: 'Cute Gifts for Girlfriend – Personalised, Free Delivery ₹500+',
    description: 'Cute, personalised gifts for your girlfriend: teddy hampers, crochet flowers, jewellery and photo frames of your memories. Free delivery in India on orders of ₹500+.',
    intro: 'Girlfriends love gifts that feel thoughtful and a little cute: a teddy hamper, a crochet rose bouquet, a pendant, or a photo frame of your first trip together. Choose one, send your photos on WhatsApp, and we deliver it free anywhere in India.',
    picks: [
      ['Teddy gift hamper', 'Soft toy, flowers and treats in one box.'],
      ['Crochet flowers', 'A bouquet that lasts forever.'],
      ['Jewellery', 'A pendant or bracelet she can wear daily.'],
      ['Photo frame', 'Your memories together, ready to gift.'],
    ],
    faqs: [
      ['What is a good gift for a girlfriend on a budget?', 'Crochet flowers, a jewellery piece or a small photo frame all feel special without costing much. See gifts under ₹499.'],
      ['What should I gift my girlfriend on Valentine’s Day?', 'A teddy hamper or crochet roses with a photo frame is a classic combination. See our Valentine’s gifts for girlfriend page.'],
    ],
    related: ['/gifts/valentines-day-for-girlfriend', '/gifts/birthday-for-girlfriend', '/gifts/for-her', '/collections/crochet-gifts', '/gifts/under-499'],
  }),
  recipient('boyfriend', {
    name: 'Gifts for Boyfriend',
    h1: 'Gifts for Boyfriend',
    title: 'Personalised Gifts for Boyfriend – Free Delivery ₹500+',
    description: 'Personalised gifts for your boyfriend: photo frames of your memories, portrait sketches and hampers for him. Free delivery across India on orders of ₹500+.',
    intro: 'A great gift for your boyfriend mixes memories with something he will use: a wooden photo frame of your favourite moment, a portrait sketch of the two of you, or a hamper for him. We make it with your photos and deliver it free anywhere in India.',
    picks: [
      ['Photo frame', 'Your favourite moment together.'],
      ['Portrait sketch', 'A hand-drawn sketch from your photo.'],
      ['Hamper for him', 'Snacks, chocolates and keepsakes.'],
      ['Build your own hamper', 'Pick every item yourself.'],
    ],
    faqs: [
      ['What can I gift my boyfriend that is not boring?', 'A portrait sketch of the two of you or a frame with your trips together is personal and memorable. A hamper you build yourself also shows the effort.'],
      ['What should I gift my boyfriend on his birthday?', 'See our birthday gifts for boyfriend page: frames, sketches and hampers picked for him.'],
    ],
    related: ['/gifts/birthday-for-boyfriend', '/gifts/valentines-day-for-boyfriend', '/gifts/for-him', '/collections/portrait-sketches', '/gifts/under-999'],
  }),
  recipient('couple', {
    name: 'Gifts for Couples',
    h1: 'Gifts for Couples',
    title: 'Gifts for Couples – Personalised, Free Delivery ₹500+',
    description: 'Gifts for couples and newly-weds: photo frames, couple sketches and couple hampers, personalised with their photos. Free delivery in India on orders of ₹500+.',
    intro: 'For a couple, the best gift celebrates the two of them: a frame with their photos, a sketch of them together, or a couple hamper. It works for anniversaries, weddings and housewarmings, and every order ships free across India.',
    picks: [
      ['Couple photo frame', 'Their best photos together.'],
      ['Couple sketch', 'Hand-drawn from a photo of them.'],
      ['Couple hamper', 'A ready-to-gift box made for two.'],
    ],
    faqs: [
      ['What is a good gift for a married couple?', 'A photo frame or sketch of them together is personal and lasts for years. A couple hamper is a good choice when you want something ready to gift.'],
      ['Do you have wedding gifts for couples?', 'Yes. See our wedding gifts page for frames, sketches and hampers suited to newly-weds.'],
    ],
    related: ['/gifts/wedding', '/gifts/anniversary', '/gifts/for-parents', '/collections/photo-frames'],
  }),
  recipient('mother', {
    name: 'Gifts for Mother',
    h1: 'Gifts for Mother',
    title: 'Personalised Gifts for Mother (Mom) – Free Delivery ₹500+',
    description: 'Personalised gifts for your mother: family photo frames, sketches, crochet flowers and hampers she will treasure. Free delivery in India on orders of ₹500+.',
    intro: 'Mothers treasure gifts that hold family memories: a frame with photos of the whole family, a portrait sketch, crochet flowers that last, or a hamper of little comforts. We make each one with your photos and deliver free across India.',
    picks: [
      ['Family photo frame', 'Everyone she loves, in one frame.'],
      ['Portrait sketch', 'A hand-drawn keepsake from a family photo.'],
      ['Crochet flowers', 'Flowers that stay fresh forever.'],
      ['Gift hamper', 'Small comforts packed with care.'],
    ],
    faqs: [
      ['What is the best gift for a mother?', 'A family photo frame or collage is the gift most mothers keep on display for years. Pair it with crochet flowers for something extra.'],
      ['When is Mother’s Day in India?', 'Mother’s Day is celebrated on the second Sunday of May. See our Mother’s Day gifts page; order a week early so personalised gifts arrive on time.'],
    ],
    related: ['/gifts/mothers-day', '/gifts/birthday-for-mother', '/gifts/for-parents', '/gifts/for-father', '/collections/photo-frames'],
  }),
  recipient('father', {
    name: 'Gifts for Father',
    h1: 'Gifts for Father',
    title: 'Personalised Gifts for Father (Dad) – Free Delivery ₹500+',
    description: 'Gifts for your father: wooden photo frames, portrait sketches and hampers for dad, personalised and delivered free across India on orders of ₹500+.',
    intro: 'Dads rarely ask for anything, which is why a gift with a family memory means so much: a wooden photo frame for his desk, a portrait sketch from an old photo, or a hamper made for him. Delivery is free anywhere in India on orders of ₹500+.',
    picks: [
      ['Wooden photo frame', 'A family photo for his desk.'],
      ['Portrait sketch', 'An old favourite photo turned into art.'],
      ['Hamper for dad', 'Treats and keepsakes in one box.'],
    ],
    faqs: [
      ['What should I gift my father?', 'A photo frame or portrait sketch from a family photo is personal and practical. A hamper is a good ready-to-gift option.'],
      ['When is Father’s Day in India?', 'Father’s Day is the third Sunday of June. See our Father’s Day gifts page.'],
    ],
    related: ['/gifts/fathers-day', '/gifts/for-parents', '/gifts/for-mother', '/gifts/for-him'],
  }),
  recipient('parents', {
    name: 'Gifts for Parents',
    h1: 'Gifts for Parents',
    title: 'Gifts for Parents – Anniversary & Family, Free Delivery ₹500+',
    description: 'Gifts for your parents: family collage frames, sketches and hampers for their anniversary or any day. Free delivery across India on orders of ₹500+.',
    intro: 'For your parents, a family collage frame or a sketch of the two of them makes a gift they will show to every guest. It suits their anniversary, a housewarming or just a visit home, and delivery is free across India on orders of ₹500+.',
    picks: [
      ['Family collage frame', 'Years of photos in one frame.'],
      ['Couple sketch', 'Your parents, hand-drawn from a photo.'],
      ['Gift hamper', 'Treats for both of them.'],
    ],
    faqs: [
      ['What can I gift my parents on their anniversary?', 'A collage frame with photos from their wedding to today, or a sketch of them together. Both are made with your photos.'],
    ],
    related: ['/gifts/anniversary', '/gifts/for-mother', '/gifts/for-father', '/gifts/for-couple'],
  }),
  recipient('sister', {
    name: 'Gifts for Sister',
    h1: 'Gifts for Sister',
    title: 'Gifts for Sister – Cute & Personalised, Free Delivery ₹500+',
    description: 'Cute gifts for your sister: jewellery, crochet gifts, photo frames and hampers for Rakhi, birthdays or any day. Free delivery in India on orders of ₹500+.',
    intro: 'Sisters love gifts that are cute and personal: a jewellery piece, a crochet gift, a frame of your childhood photos, or a hamper you build for her. Perfect for Rakhi, Bhai Dooj or her birthday, with free delivery across India on orders of ₹500+.',
    picks: [
      ['Jewellery', 'Earrings, pendants or bracelets.'],
      ['Crochet gifts', 'Cute, hand-made and long-lasting.'],
      ['Photo frame', 'Your childhood photos together.'],
      ['Build your own hamper', 'Pick everything she likes.'],
    ],
    faqs: [
      ['What should I gift my sister on Rakhi?', 'Jewellery, a crochet gift or a photo frame of you two are popular Rakhi gifts. See our Rakhi gifts page.'],
    ],
    related: ['/gifts/rakhi', '/gifts/birthday-for-sister', '/gifts/for-brother', '/collections/jewellery'],
  }),
  recipient('brother', {
    name: 'Gifts for Brother',
    h1: 'Gifts for Brother',
    title: 'Gifts for Brother – Personalised, Free Delivery ₹500+',
    description: 'Gifts for your brother: photo frames, sketches and hampers for Rakhi, Bhai Dooj or his birthday. Free delivery across India on orders of ₹500+.',
    intro: 'For your brother, pick something with a shared memory: a frame of your childhood photos, a portrait sketch, or a hamper with his favourite things. Great for Rakhi, Bhai Dooj and birthdays, delivered free across India on orders of ₹500+.',
    picks: [
      ['Photo frame', 'Your childhood photos together.'],
      ['Portrait sketch', 'Hand-drawn from his favourite photo.'],
      ['Hamper for him', 'Snacks and treats he will enjoy.'],
    ],
    faqs: [
      ['What can a sister gift her brother on Rakhi?', 'A photo frame of you two, a portrait sketch or a hamper for him. See our Rakhi gifts page.'],
    ],
    related: ['/gifts/rakhi', '/gifts/for-sister', '/gifts/for-him'],
  }),
  recipient('friends', {
    name: 'Gifts for Friends',
    h1: 'Gifts for Best Friends',
    title: 'Gifts for Best Friend – Personalised, Free Delivery ₹500+',
    description: 'Gifts for your best friend: photo frames of your memories, crochet gifts, keepsakes and hampers. Free delivery across India on orders of ₹500+.',
    intro: 'For a best friend, the gift should be full of inside jokes and memories: a photo frame of your trips, a crochet keepsake, or a small hamper. It works for Friendship Day, birthdays or just because, with free delivery across India on orders of ₹500+.',
    picks: [
      ['Photo frame', 'Your trips and memories together.'],
      ['Crochet keepsake', 'Cute, hand-made and long-lasting.'],
      ['Small hamper', 'Treats and keepsakes in one box.'],
    ],
    faqs: [
      ['What is a good gift for a best friend?', 'A photo frame of your best memories together is the most loved choice. For a small budget, see gifts under ₹299.'],
    ],
    related: ['/gifts/friendship-day', '/gifts/birthday', '/gifts/under-299', '/collections/crochet-gifts'],
  }),
  recipient('colleagues', {
    name: 'Gifts for Colleagues',
    h1: 'Gifts for Colleagues & Teachers',
    title: 'Thank You Gifts for Colleagues – Free Delivery ₹500+',
    description: 'Thoughtful thank-you gifts for colleagues, teachers and clients: keepsakes, small hampers and frames. Free delivery across India on orders of ₹500+.',
    intro: 'For colleagues, teachers and clients, choose a gift that says thank you without being too personal: a small hamper, a desk-friendly frame or a keepsake. Every order ships free across India.',
    picks: [
      ['Small hamper', 'Treats packed neatly, ready to hand over.'],
      ['Desk photo frame', 'A team photo or a thank-you note.'],
      ['Keepsakes', 'Small, useful and thoughtful.'],
    ],
    faqs: [
      ['Can I order several gifts for a team?', 'Yes. Message us on WhatsApp at +91 73037 57736 with the number of gifts and we will help you plan them.'],
    ],
    related: ['/gifts/under-499', '/gifts/diwali', '/gifts/new-year'],
  }),

  /* ------------------------------ occasions ----------------------------- */
  occasion('valentines-day', {
    name: "Valentine's Day Gifts",
    h1: "Valentine's Day Gifts",
    title: "Valentine's Day Gifts – Personalised, Free Delivery ₹500+",
    description: "Personalised Valentine's Day gifts for him and her: teddy hampers, crochet roses, photo frames and jewellery. Free delivery across India on orders of ₹500+.",
    intro: "Valentine's Day is on 14 February, and the week before it (Rose Day to Kiss Day) is a reason to gift every day. The most loved Valentine's gifts are personal: a photo frame of your memories, crochet roses that never wilt, a teddy hamper or jewellery. Order early, since personalised gifts take a few days to make.",
    picks: [
      ['Crochet roses', 'For Rose Day, and they last forever.'],
      ['Teddy hamper', 'For Teddy Day or the big day.'],
      ['Photo frame', 'Your story in one frame.'],
      ['Jewellery', 'A pendant or bracelet to wear daily.'],
    ],
    faqs: [
      ['When should I order Valentine’s gifts?', 'Order by the first week of February. Delivery takes 4–7 business days and personalised gifts need 1–2 extra days.'],
      ['What are the days of Valentine’s week?', 'Rose Day (7 Feb), Propose Day (8), Chocolate Day (9), Teddy Day (10), Promise Day (11), Hug Day (12), Kiss Day (13) and Valentine’s Day (14 Feb).'],
    ],
    related: ['/gifts/valentines-day-for-girlfriend', '/gifts/valentines-day-for-boyfriend', '/gifts/for-wife', '/guides/valentines-week-gift-ideas'],
  }),
  occasion('birthday', {
    name: 'Birthday Gifts',
    h1: 'Personalised Birthday Gifts',
    title: 'Personalised Birthday Gifts Online – Free Delivery ₹500+',
    description: 'Personalised birthday gifts for him, her, friends and family: photo frames, hampers, sketches and jewellery. Free delivery across India on orders of ₹500+.',
    intro: 'The birthday gifts people remember are made around them: a photo frame of their year, a hamper of their favourite things, a portrait sketch, or jewellery. Choose by person below, add your photos on WhatsApp, and we deliver free across India.',
    picks: [
      ['Photo frame or collage', 'Their best moments of the year.'],
      ['Birthday hamper', 'Build one with a birthday box and fairy lights.'],
      ['Portrait sketch', 'Hand-drawn from a favourite photo.'],
      ['Jewellery', 'A pendant, bracelet or earrings.'],
    ],
    faqs: [
      ['What is the best birthday gift?', 'A personalised photo frame suits almost anyone because it is built around your shared memories. Hampers you build yourself and portrait sketches are great too.'],
      ['Can I send a birthday gift to another city?', 'Yes. Enter their address at checkout; delivery is free anywhere in India on orders of ₹500+.'],
    ],
    related: ['/gifts/birthday-for-girlfriend', '/gifts/birthday-for-boyfriend', '/gifts/birthday-for-mother', '/gifts/birthday-for-sister', '/guides/birthday-gift-ideas'],
  }),
  occasion('anniversary', {
    name: 'Anniversary Gifts',
    h1: 'Anniversary Gifts',
    title: 'Personalised Anniversary Gifts – Free Delivery ₹500+',
    description: 'Personalised anniversary gifts for wife, husband and parents: memory frames, couple sketches and hampers. Free delivery across India on orders of ₹500+.',
    intro: 'An anniversary gift should look back at the years together: a collage frame from the wedding to today, a sketch of the couple, or a couple hamper. It works for your partner or your parents, and delivery is free across India on orders of ₹500+.',
    picks: [
      ['Collage photo frame', 'Every year together in one frame.'],
      ['Couple sketch', 'Hand-drawn from their photo.'],
      ['Couple hamper', 'A box made for two.'],
    ],
    faqs: [
      ['What is a good anniversary gift?', 'A collage frame or couple sketch made from their photos is the most personal anniversary gift.'],
    ],
    related: ['/gifts/anniversary-for-wife', '/gifts/anniversary-for-husband', '/gifts/for-parents', '/guides/anniversary-gift-ideas'],
  }),
  occasion('mothers-day', {
    name: "Mother's Day Gifts",
    h1: "Mother's Day Gifts",
    title: "Mother's Day Gifts – Personalised, Free Delivery ₹500+",
    description: "Mother's Day gifts she will treasure: family photo frames, sketches, crochet flowers and hampers. Free delivery across India on orders of ₹500+.",
    intro: "Mother's Day in India falls on the second Sunday of May. Give her something she will keep on display: a family photo frame, a portrait sketch, crochet flowers or a hamper of little comforts.",
    picks: [
      ['Family photo frame', 'Everyone she loves in one frame.'],
      ['Crochet flowers', 'Flowers that never wilt.'],
      ['Portrait sketch', 'A hand-drawn family keepsake.'],
    ],
    faqs: [
      ['When should I order for Mother’s Day?', 'At least 7–10 days before, so personalised gifts arrive in time.'],
    ],
    related: ['/gifts/for-mother', '/gifts/for-parents', '/collections/crochet-gifts'],
  }),
  occasion('fathers-day', {
    name: "Father's Day Gifts",
    h1: "Father's Day Gifts",
    title: "Father's Day Gifts – Personalised, Free Delivery ₹500+",
    description: "Father's Day gifts for dad: wooden photo frames, portrait sketches and hampers, personalised and delivered free across India on orders of ₹500+.",
    intro: "Father's Day in India is the third Sunday of June. A wooden photo frame for his desk, a portrait sketch from an old family photo, or a hamper made for him are gifts dads quietly treasure.",
    picks: [
      ['Wooden photo frame', 'A family photo for his desk.'],
      ['Portrait sketch', 'An old photo turned into art.'],
      ['Hamper for dad', 'Treats and keepsakes in one box.'],
    ],
    faqs: [
      ['When should I order for Father’s Day?', 'Order 7–10 days before the third Sunday of June.'],
    ],
    related: ['/gifts/for-father', '/gifts/for-parents', '/gifts/for-him'],
  }),
  occasion('rakhi', {
    name: 'Rakhi Gifts',
    h1: 'Rakhi Gifts for Sister & Brother',
    title: 'Rakhi Gifts for Sister & Brother – Free Delivery ₹500+',
    description: 'Rakhi gifts for your sister or brother: jewellery, photo frames, crochet gifts and Raksha Bandhan hampers. Free delivery across India on orders of ₹500+.',
    intro: 'For Raksha Bandhan, brothers often gift jewellery, a crochet gift or a frame of childhood photos, and sisters send a hamper or a sketch. Order early: Rakhi is one of the busiest weeks for delivery in India.',
    picks: [
      ['Jewellery for sister', 'Earrings, pendants or bracelets.'],
      ['Photo frame', 'Your childhood photos together.'],
      ['Rakhi hamper', 'A ready-to-gift box.'],
    ],
    faqs: [
      ['Can I send a Rakhi gift to my sister in another city?', 'Yes. Enter her address at checkout; delivery is free anywhere in India on orders of ₹500+.'],
    ],
    related: ['/gifts/for-sister', '/gifts/for-brother', '/collections/jewellery'],
  }),
  occasion('friendship-day', {
    name: 'Friendship Day Gifts',
    h1: 'Friendship Day Gifts',
    title: 'Friendship Day Gifts for Best Friends – Free Delivery ₹500+',
    description: 'Friendship Day gifts for your best friend: photo frames, crochet keepsakes and small hampers. Free delivery across India on orders of ₹500+.',
    intro: 'Friendship Day in India is the first Sunday of August. Celebrate your best friend with a frame of your trips together, a crochet keepsake or a small hamper.',
    picks: [
      ['Photo frame', 'Your memories together.'],
      ['Crochet keepsake', 'Cute and hand-made.'],
      ['Small hamper', 'Treats in one box.'],
    ],
    faqs: [
      ['When is Friendship Day in India?', 'The first Sunday of August.'],
    ],
    related: ['/gifts/for-friends', '/gifts/under-299', '/gifts/under-499'],
  }),
  occasion('karwa-chauth', {
    name: 'Karwa Chauth Gifts',
    h1: 'Karwa Chauth Gifts for Wife',
    title: 'Karwa Chauth Gifts for Wife – Free Delivery ₹500+',
    description: 'Karwa Chauth gifts for your wife: jewellery, memory photo frames, crochet roses and hampers. Free delivery across India on orders of ₹500+.',
    intro: 'On Karwa Chauth, husbands traditionally gift their wife something special at the end of her fast. Jewellery, a photo frame of your wedding, crochet roses or a hamper are loved choices.',
    picks: [
      ['Jewellery', 'A pendant or earrings.'],
      ['Wedding photo frame', 'Your wedding memories, framed.'],
      ['Crochet roses', 'Roses that last forever.'],
    ],
    faqs: [
      ['What should a husband gift on Karwa Chauth?', 'Jewellery is the traditional gift. A wedding photo frame or a hamper makes it more personal.'],
    ],
    related: ['/gifts/for-wife', '/gifts/anniversary-for-wife', '/collections/jewellery'],
  }),
  occasion('diwali', {
    name: 'Diwali Gifts',
    h1: 'Diwali Gifts',
    title: 'Diwali Gifts for Family & Friends – Free Delivery ₹500+',
    description: 'Diwali gifts for family, friends and colleagues: festive hampers, photo frames and keepsakes. Free delivery across India on orders of ₹500+.',
    intro: 'For Diwali, festive hampers are the classic gift for family, friends and colleagues, and a family photo frame makes it personal. Order 10 days ahead: delivery is busy in the festive season.',
    picks: [
      ['Festive hamper', 'Ready to gift, packed with care.'],
      ['Family photo frame', 'A gift for the whole home.'],
      ['Build your own hamper', 'Choose every item.'],
    ],
    faqs: [
      ['Do you take bulk Diwali orders?', 'Yes. Message us on WhatsApp at +91 73037 57736 with the number of gifts.'],
    ],
    related: ['/gifts/for-colleagues', '/gifts/for-parents', '/collections/gift-hampers'],
  }),
  occasion('christmas', {
    name: 'Christmas Gifts',
    h1: 'Christmas Gifts',
    title: 'Christmas Gifts – Ornaments, Cards & Hampers',
    description: 'Christmas gifts: personalised photo ornaments, pop-up cards, frames and hampers. Free delivery across India on orders of ₹500+.',
    intro: 'For Christmas, personalised photo ornaments, a pop-up Christmas card or a festive hamper make the season feel special. Add your photos on WhatsApp and we deliver free across India.',
    picks: [
      ['Photo bauble ornaments', 'Your photos on the tree.'],
      ['Pop-up Christmas card', 'A card that opens into a tree.'],
      ['Christmas hamper', 'Build one in our Christmas box.'],
    ],
    faqs: [
      ['When should I order Christmas gifts?', 'Order by mid-December so personalised gifts arrive before 25 December.'],
    ],
    related: ['/gifts/new-year', '/build-your-hamper', '/collections/gift-hampers'],
  }),
  occasion('new-year', {
    name: 'New Year Gifts',
    h1: 'New Year Gifts',
    title: 'New Year Gifts – Personalised, Free Delivery ₹500+',
    description: 'New Year gifts for loved ones and colleagues: memory frames, hampers and keepsakes. Free delivery across India on orders of ₹500+.',
    intro: 'A New Year gift can look back at the year gone by: a collage frame of its best moments, a hamper to start the year sweet, or a keepsake. Delivery is free across India on orders of ₹500+.',
    picks: [
      ['Year-in-photos frame', 'The best moments of the year.'],
      ['Hamper', 'Start the year with treats.'],
      ['Keepsake', 'Small and thoughtful.'],
    ],
    faqs: [
      ['Can I gift colleagues for New Year?', 'Yes. See our thank-you gifts for colleagues, or message us for several gifts.'],
    ],
    related: ['/gifts/christmas', '/gifts/for-colleagues', '/gifts/under-499'],
  }),
  occasion('wedding', {
    name: 'Wedding Gifts',
    h1: 'Wedding Gifts for Couples',
    title: 'Personalised Wedding Gifts for Couples – Free Delivery ₹500+',
    description: 'Personalised wedding gifts for the couple: photo frames, couple sketches and hampers. Free delivery across India on orders of ₹500+.',
    intro: 'A personalised wedding gift stands out among the envelopes and boxes: a frame of the couple, a sketch from their engagement photo, or a couple hamper. Delivery is free across India on orders of ₹500+.',
    picks: [
      ['Couple photo frame', 'Their photos, beautifully framed.'],
      ['Couple sketch', 'Hand-drawn from their photo.'],
      ['Couple hamper', 'A box for the newly-weds.'],
    ],
    faqs: [
      ['Can I deliver straight to the couple?', 'Yes. Enter their address at checkout. Tell us on WhatsApp if you want a message added.'],
    ],
    related: ['/gifts/for-couple', '/gifts/anniversary', '/collections/portrait-sketches'],
  }),

  /* ------------------------------- combos ------------------------------- */
  combo('valentines-day', 'girlfriend', {
    name: "Valentine's Gifts for Girlfriend",
    h1: "Valentine's Day Gifts for Girlfriend",
    title: "Valentine's Day Gifts for Girlfriend – Free Delivery ₹500+",
    description: "Valentine's gifts for your girlfriend: teddy hampers, crochet roses, jewellery and photo frames. Free delivery across India on orders of ₹500+.",
    boost: 'valentin|love|rose|teddy|heart|crochet',
    intro: "For your girlfriend this Valentine's Day, combine something cute with something personal: crochet roses or a teddy hamper, plus a photo frame of your memories or a pendant. Order by early February for on-time delivery.",
    picks: [['Crochet roses', 'For Rose Day and beyond.'], ['Teddy hamper', 'Cute and ready to gift.'], ['Pendant', 'Something she wears daily.'], ['Photo frame', 'Your story together.']],
    faqs: [['What is the most romantic gift for a girlfriend?', 'A photo frame of your memories with crochet roses is a romantic, lasting combination.']],
    related: ['/gifts/valentines-day', '/gifts/for-girlfriend', '/gifts/valentines-day-for-boyfriend'],
  }),
  combo('valentines-day', 'boyfriend', {
    name: "Valentine's Gifts for Boyfriend",
    h1: "Valentine's Day Gifts for Boyfriend",
    title: "Valentine's Day Gifts for Boyfriend – Free Delivery ₹500+",
    description: "Valentine's gifts for your boyfriend: photo frames, portrait sketches and hampers for him. Free delivery across India on orders of ₹500+.",
    boost: 'valentin|love|couple|heart',
    intro: "For your boyfriend this Valentine's Day, a frame of your favourite moment, a portrait sketch of the two of you or a hamper for him show real thought. Order by early February.",
    picks: [['Photo frame', 'Your favourite moment.'], ['Couple sketch', 'Hand-drawn from your photo.'], ['Hamper for him', 'Treats he enjoys.']],
    faqs: [['What can I gift my boyfriend on Valentine’s Day?', 'A couple sketch or photo frame is personal; add a hamper for him for a bigger surprise.']],
    related: ['/gifts/valentines-day', '/gifts/for-boyfriend', '/gifts/valentines-day-for-girlfriend'],
  }),
  combo('anniversary', 'wife', {
    name: 'Anniversary Gifts for Wife',
    h1: 'Anniversary Gifts for Wife',
    title: 'Anniversary Gifts for Wife – Free Delivery ₹500+',
    description: 'Anniversary gifts for your wife: collage frames of your years together, jewellery, crochet roses and couple hampers.',
    boost: 'anniversary|couple|love|collage|necklace|pendant',
    intro: 'For your anniversary, give your wife a look back at your years together: a collage frame from the wedding to today, with jewellery or crochet roses alongside.',
    picks: [['Collage frame', 'Every year together.'], ['Jewellery', 'A pendant or bracelet.'], ['Crochet roses', 'Forever flowers.']],
    faqs: [['What is a good 1st anniversary gift for a wife?', 'A collage frame of your first year together is a lovely keepsake to start a tradition.']],
    related: ['/gifts/anniversary', '/gifts/for-wife', '/gifts/anniversary-for-husband'],
  }),
  combo('anniversary', 'husband', {
    name: 'Anniversary Gifts for Husband',
    h1: 'Anniversary Gifts for Husband',
    title: 'Anniversary Gifts for Husband – Free Delivery ₹500+',
    description: 'Anniversary gifts for your husband: wooden photo frames, couple sketches and hampers for him.',
    boost: 'anniversary|couple|love|wooden',
    intro: 'For your anniversary, your husband will treasure a wooden frame of your best day together or a sketch of the two of you, with a hamper for him alongside.',
    picks: [['Wooden photo frame', 'Your best day together.'], ['Couple sketch', 'The two of you, hand-drawn.'], ['Hamper for him', 'Treats he enjoys.']],
    faqs: [['What is a good anniversary gift for a husband?', 'A couple sketch or a wooden photo frame of your wedding is personal and lasts for years.']],
    related: ['/gifts/anniversary', '/gifts/for-husband', '/gifts/anniversary-for-wife'],
  }),
  combo('birthday', 'girlfriend', {
    name: 'Birthday Gifts for Girlfriend',
    h1: 'Birthday Gifts for Girlfriend',
    title: 'Birthday Gifts for Girlfriend – Free Delivery ₹500+',
    description: 'Birthday gifts for your girlfriend: teddy hampers, jewellery, crochet flowers and photo frames.',
    boost: 'birthday|teddy|crochet|pendant|necklace',
    intro: 'For her birthday, pair something cute with something personal: a teddy hamper or crochet flowers, with a frame of your memories or a pendant.',
    picks: [['Teddy hamper', 'Cute and ready to gift.'], ['Jewellery', 'Something she wears daily.'], ['Photo frame', 'Your memories together.']],
    faqs: [['Can it arrive on her birthday?', 'Order at least 7–9 days before so personalised gifts arrive on time.']],
    related: ['/gifts/birthday', '/gifts/for-girlfriend', '/gifts/birthday-for-boyfriend'],
  }),
  combo('birthday', 'boyfriend', {
    name: 'Birthday Gifts for Boyfriend',
    h1: 'Birthday Gifts for Boyfriend',
    title: 'Birthday Gifts for Boyfriend – Free Delivery ₹500+',
    description: 'Birthday gifts for your boyfriend: photo frames, portrait sketches and hampers for him.',
    boost: 'birthday|him|wooden',
    intro: 'For his birthday, a frame of your favourite moments, a portrait sketch or a hamper for him show that you put thought into it.',
    picks: [['Photo frame', 'Your favourite moments.'], ['Portrait sketch', 'Hand-drawn from his photo.'], ['Hamper for him', 'Treats he enjoys.']],
    faqs: [['Can it arrive on his birthday?', 'Order at least 7–9 days before so personalised gifts arrive on time.']],
    related: ['/gifts/birthday', '/gifts/for-boyfriend', '/gifts/birthday-for-girlfriend'],
  }),
  combo('birthday', 'wife', {
    name: 'Birthday Gifts for Wife',
    h1: 'Birthday Gifts for Wife',
    title: 'Birthday Gifts for Wife – Personalised, Free Delivery ₹500+',
    description: 'Birthday gifts for your wife: jewellery, memory frames, crochet roses and hampers.',
    boost: 'birthday|necklace|pendant|crochet|collage',
    intro: 'For your wife’s birthday, a collage frame of her year, jewellery or crochet roses make a gift she will keep.',
    picks: [['Collage frame', 'Her year in photos.'], ['Jewellery', 'A pendant or bracelet.'], ['Crochet roses', 'Forever flowers.']],
    faqs: [['What should I gift my wife on her birthday?', 'Jewellery with a collage frame of her year is a thoughtful combination.']],
    related: ['/gifts/birthday', '/gifts/for-wife', '/gifts/anniversary-for-wife'],
  }),
  combo('birthday', 'husband', {
    name: 'Birthday Gifts for Husband',
    h1: 'Birthday Gifts for Husband',
    title: 'Birthday Gifts for Husband – Free Delivery ₹500+',
    description: 'Birthday gifts for your husband: wooden photo frames, sketches and hampers for him.',
    boost: 'birthday|him|wooden',
    intro: 'For your husband’s birthday, a wooden frame of your memories, a portrait sketch or a hamper for him are gifts he will keep.',
    picks: [['Wooden photo frame', 'Your memories together.'], ['Portrait sketch', 'Hand-drawn from his photo.'], ['Hamper for him', 'Treats he enjoys.']],
    faqs: [['What should I gift my husband on his birthday?', 'A portrait sketch or photo frame plus a hamper for him is a thoughtful combination.']],
    related: ['/gifts/birthday', '/gifts/for-husband', '/gifts/anniversary-for-husband'],
  }),
  combo('birthday', 'mother', {
    name: 'Birthday Gifts for Mother',
    h1: 'Birthday Gifts for Mom',
    title: 'Birthday Gifts for Mother – Personalised, Free Delivery ₹500+',
    description: 'Birthday gifts for your mother: family photo frames, crochet flowers, sketches and hampers.',
    boost: 'birthday|family|crochet|collage',
    intro: 'For your mother’s birthday, a family photo frame, crochet flowers or a portrait sketch are gifts she will keep on display for years.',
    picks: [['Family photo frame', 'Everyone she loves.'], ['Crochet flowers', 'Forever fresh.'], ['Portrait sketch', 'A family keepsake.']],
    faqs: [['What is a good birthday gift for mom?', 'A family photo frame with crochet flowers is a loved combination.']],
    related: ['/gifts/birthday', '/gifts/for-mother', '/gifts/mothers-day'],
  }),
  combo('birthday', 'sister', {
    name: 'Birthday Gifts for Sister',
    h1: 'Birthday Gifts for Sister',
    title: 'Birthday Gifts for Sister – Cute & Personalised',
    description: 'Birthday gifts for your sister: jewellery, crochet gifts, photo frames and hampers.',
    boost: 'birthday|crochet|earring|pendant',
    intro: 'For your sister’s birthday, jewellery, a crochet gift or a frame of your childhood photos are cute and personal.',
    picks: [['Jewellery', 'Earrings or a pendant.'], ['Crochet gift', 'Cute and hand-made.'], ['Photo frame', 'Your childhood together.']],
    faqs: [['What can I gift my sister on her birthday?', 'Jewellery or a crochet gift with a photo frame of you two.']],
    related: ['/gifts/birthday', '/gifts/for-sister', '/gifts/rakhi'],
  }),

  /* --------------------------- budget pages ---------------------------- */
  ...[299, 499, 999, 1999].map((max) => ({
    kind: 'budget',
    path: `/gifts/under-${max}`,
    match: { maxPrice: max },
    name: `Gifts under ₹${max.toLocaleString('en-IN')}`,
    h1: `Gifts under ₹${max.toLocaleString('en-IN')}`,
    title: `Personalised Gifts under ₹${max.toLocaleString('en-IN')} – Free Delivery ₹500+`,
    description: `Thoughtful gifts under ₹${max.toLocaleString('en-IN')}, with free delivery across India on orders of ₹500+ and no hidden charges. Updated live with prices.`,
    intro: {
      299: 'Small budget, big feelings: these gifts cost ₹299 or less, with taxes included. Delivery is free on orders of ₹500+. Good for friends, colleagues, Secret Santa and just-because surprises.',
      499: 'Gifts under ₹499 that still feel personal: crochet pieces, jewellery, small frames and keepsakes. Delivery is free across India on orders of ₹500+, with no hidden charges.',
      999: 'Under ₹999 you can gift something truly personal: photo frames, portrait sketches, jewellery and hampers. Free delivery across India on orders of ₹500+.',
      1999: 'Under ₹1,999 you get our bigger gifts: collage and wall frames, large hampers and sketch combos. Free delivery across India on orders of ₹500+.',
    }[max],
    picks: [],
    faqs: [
      [`Is delivery included under ₹${max}?`, 'Yes. Prices include taxes, and delivery is free on orders of ₹500 or more (₹100 below that).'],
    ],
    related: [299, 499, 999, 1999].filter((m) => m !== max).map((m) => `/gifts/under-${m}`).concat('/build-your-hamper'),
  })),

  /* ----------------------------- collections ---------------------------- */
  collection('photo-frames', {
    name: 'Photo Frames',
    h1: 'Personalised Photo Frames',
    title: 'Personalised Photo Frames Online – Free Delivery ₹500+',
    description: 'Personalised photo frames: wooden frames, collage frames and wall sets printed with your photos. 2 design options, free delivery on orders of ₹500+.',
    match: { tag: 'cat-photo-frames' },
    intro: 'Our personalised photo frames are printed with your photos and come in wooden, collage and wall-set styles. After you order, send your photos on WhatsApp; we share 2 design options and print only after you approve. Free delivery across India on orders of ₹500+.',
    picks: [['Wooden frames', 'Classic and warm, for a desk or shelf.'], ['Collage frames', 'Many memories in one frame.'], ['Wall sets', 'A gallery wall in one order.']],
    faqs: [
      ['What photo quality do I need?', 'Clear phone photos work well. Send the original images on WhatsApp, not screenshots, for the sharpest print.'],
      ['Can I see the design before printing?', 'Yes. We share 2 design options and print only after you approve one.'],
    ],
    related: ['/gifts/anniversary', '/gifts/for-parents', '/collections/portrait-sketches', '/guides/how-to-choose-a-photo-frame'],
  }),
  collection('gift-hampers', {
    name: 'Gift Hampers',
    h1: 'Gift Hampers',
    title: 'Gift Hampers Online – Ready to Gift, Free Delivery ₹500+',
    description: 'Gift hampers for every occasion: teddy hampers, couple hampers, festive boxes, or build your own. Free delivery across India on orders of ₹500+.',
    match: { tag: 'cat-gift-hampers' },
    intro: 'Our gift hampers arrive packed and ready to hand over: teddy hampers, couple hampers and festive boxes. Want to choose every item? Build your own hamper in an occasion box with fairy lights.',
    picks: [['Ready hampers', 'Packed and ready to gift.'], ['Couple hampers', 'Made for two.'], ['Build your own', 'Pick every item.']],
    faqs: [['Can I add a message to a hamper?', 'Yes. Send it on WhatsApp after ordering and we add a card.']],
    related: ['/build-your-hamper', '/gifts/for-couple', '/gifts/diwali', '/guides/build-the-perfect-gift-hamper'],
  }),
  collection('personalised-gifts', {
    name: 'Personalised Gifts',
    h1: 'Personalised Gifts',
    title: 'Personalised Gifts Online India – Free Delivery ₹500+',
    description: 'Personalised gifts made with your photos, names and words: frames, sketches, polaroids, keepsakes. Free delivery across India on orders of ₹500+.',
    match: { tag: 'cat-personalised-gifts' },
    intro: 'Personalised gifts are made with your photos, names and words, so no two are the same. Order, send your details on WhatsApp, approve one of 2 designs, and we deliver free across India.',
    picks: [['Photo frames', 'Your memories, printed.'], ['Portrait sketches', 'Hand-drawn from a photo.'], ['Keepsakes', 'Names, dates and messages.']],
    faqs: [['How long does a personalised gift take?', 'Making takes 1–2 days after you approve the design, then 4–7 business days for delivery.']],
    related: ['/collections/photo-frames', '/collections/portrait-sketches', '/gifts/birthday'],
  }),
  collection('jewellery', {
    name: 'Jewellery',
    h1: 'Jewellery Gifts',
    title: 'Jewellery Gifts for Her – Pendants, Bracelets, Earrings',
    description: 'Jewellery gifts for her: pendants, charm bracelets and earring sets at pocket-friendly prices. Free delivery across India on orders of ₹500+.',
    match: { tag: 'cat-jewellery-accessories' },
    intro: 'Pendants, charm bracelets and earring sets make easy gifts that she can wear every day. Prices are pocket-friendly and delivery is free across India on orders of ₹500+.',
    picks: [['Pendants', 'Dainty, everyday wear.'], ['Bracelets', 'Charm bracelets she can stack.'], ['Earrings', 'Sets for every outfit.']],
    faqs: [['Is jewellery gift-wrapped?', 'Yes, it comes packed and ready to gift.']],
    related: ['/gifts/for-her', '/gifts/for-girlfriend', '/gifts/karwa-chauth'],
  }),
  collection('crochet-gifts', {
    name: 'Crochet Gifts',
    h1: 'Crochet Gifts & Flowers',
    title: 'Crochet Flowers & Gifts – Hand-made, Free Delivery ₹500+',
    description: 'Hand-made crochet gifts: rose bouquets, tulips and cute keepsakes that last forever. Free delivery across India on orders of ₹500+.',
    match: { tag: 'cat-crochet-gifts' },
    intro: 'Our crochet gifts are made by hand, stitch by stitch: rose bouquets, tulips and cute keepsakes that never wilt. A lovely gift for Rose Day, birthdays or just because.',
    picks: [['Crochet rose bouquet', 'Forever roses.'], ['Crochet tulips', 'Bright and cheerful.'], ['Crochet keepsakes', 'Small and cute.']],
    faqs: [['Do crochet flowers last?', 'Yes. They never wilt; dust them gently to keep them fresh.']],
    related: ['/gifts/valentines-day', '/gifts/for-girlfriend', '/gifts/for-mother'],
  }),
  collection('portrait-sketches', {
    name: 'Portrait Sketches',
    h1: 'Portrait Sketches from Photo',
    title: 'Hand-Drawn Portrait Sketch from Photo – Free Delivery ₹500+',
    description: 'Hand-drawn portrait sketches from your photo: single, couple and family sketches by our artists. Free delivery across India on orders of ₹500+.',
    match: { tag: 'cat-portrait-sketches' },
    intro: 'Our artists draw your portrait by hand from any clear photo: single, couple or family. Send the photo on WhatsApp after ordering, and we deliver the finished sketch free across India.',
    picks: [['Single portrait', 'One person, hand-drawn.'], ['Couple sketch', 'The two of you.'], ['Family sketch', 'Everyone together.']],
    faqs: [['Which photo works best for a sketch?', 'A clear, well-lit photo where faces are visible. Send the original image, not a screenshot.']],
    related: ['/gifts/for-couple', '/gifts/anniversary', '/collections/photo-frames'],
  }),

  /* ------------------ Delhi NCR pages (localPages.js) ------------------ */
  ...LOCAL_PAGES,
];

export const PAGE_BY_PATH = Object.fromEntries(LANDING_PAGES.map((p) => [p.path, p]));

/** Products a buyer should not see on gift pages (hamper parts and add-ons). */
export const isGiftProduct = (p) => {
  const tags = p.tags || [];
  return !tags.includes('hamper-item') && !tags.includes('hamper-box') && !/add-on/i.test(p.productType || '');
};

/** Products for a landing page, best match first, in stock first. */
export function productsForLanding(products, page) {
  const pool = products.filter(isGiftProduct);
  const { gift, boost, tag, maxPrice } = page.match || {};
  let list = pool;
  if (gift) {
    const entry = findGift(gift);
    list = entry ? productsForGift(pool, entry) : pool;
    if (boost) {
      const re = new RegExp(boost, 'i');
      const text = (p) => `${p.title} ${(p.tags || []).join(' ')}`;
      list = [...list.filter((p) => re.test(text(p))), ...list.filter((p) => !re.test(text(p)))];
    }
  } else if (tag) {
    list = pool.filter((p) => (p.tags || []).includes(tag));
  } else if (maxPrice) {
    list = pool.filter((p) => Number(p.price) > 0 && Number(p.price) <= maxPrice).sort((a, b) => b.price - a.price);
  }
  return [...list.filter((p) => p.available !== false), ...list.filter((p) => p.available === false)];
}

/** "Valentine’s Day is on Sunday, 14 February 2027." for dated occasions, else null. */
export function occasionDateLine(page, today = new Date()) {
  if (!page.occasion) return null;
  const entry = findGift(page.occasion);
  const when = entry && nextDate(entry, today);
  if (!when) return null;
  const date = when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `${entry.name} is on ${date}.`;
}

/** All FAQs for a page: its own first, then the common ones. */
export const pageFaqs = (page) => [...(page.faqs || []), ...COMMON_FAQS];

/** Index of pages by kind, for the /gifts hub and the footer. */
export const PAGE_GROUPS = [
  ['By person', 'recipient'],
  ['By occasion', 'occasion'],
  ['Popular combinations', 'combo'],
  ['By budget', 'budget'],
  ['By gift type', 'collection'],
  ['In Delhi NCR', 'local'],
].map(([label, kind]) => ({ label, kind, pages: LANDING_PAGES.filter((p) => p.kind === kind) }));
