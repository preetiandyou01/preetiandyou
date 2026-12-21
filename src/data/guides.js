/*
 * Gift guides at /guides/<slug>. Each one answers a real question first, then
 * explains, then links to the matching gift page and its products.
 * Plain JavaScript: also read by scripts/prerender-seo.mjs.
 */

export const GUIDE_AUTHOR = 'Team Preeti & You';

export const GUIDES = [
  {
    slug: 'valentines-week-gift-ideas',
    title: "Valentine's Week Gift Ideas: What to Gift on Each Day (7–14 Feb)",
    description: "A day-by-day Valentine's Week gift plan, from Rose Day to Valentine's Day, with ideas for every budget and tips on ordering in time.",
    published: '2026-12-19',
    updated: '2026-12-19',
    productsFrom: '/gifts/valentines-day',
    answer: "Valentine's Week runs from 7 to 14 February: Rose Day, Propose Day, Chocolate Day, Teddy Day, Promise Day, Hug Day, Kiss Day and Valentine's Day. You don't need a gift every day. Pick two or three days that suit your partner, like crochet roses for Rose Day, a teddy hamper for Teddy Day and a personalised photo frame for the 14th, and order by the first week of February.",
    sections: [
      {
        h2: 'The 8 days of Valentine’s Week',
        list: [
          ['7 Feb – Rose Day', 'Roses are the classic start. Crochet roses last forever, so the gift stays on their desk long after real flowers fade.'],
          ['8 Feb – Propose Day', 'A handwritten note or card is enough. If you are actually proposing, a couple sketch or photo frame makes the moment keepable.'],
          ['9 Feb – Chocolate Day', 'Chocolates, or a hamper with chocolates and small treats.'],
          ['10 Feb – Teddy Day', 'A teddy, or a teddy hamper with flowers and a card.'],
          ['11 Feb – Promise Day', 'Write down a promise you will keep. Pair it with jewellery they can wear as a reminder.'],
          ['12 Feb – Hug Day', 'No gift needed: plan time together.'],
          ['13 Feb – Kiss Day', 'Keep it simple and sweet.'],
          ['14 Feb – Valentine’s Day', 'The day for your main gift: something personal, like a frame of your memories or a portrait sketch of the two of you.'],
        ],
      },
      {
        h2: 'Choosing the main gift',
        paras: [
          'The gifts people keep are the ones about your story. A photo frame or collage of your trips, your first date or ordinary days together will mean more than anything generic.',
          'If your partner prefers practical gifts, choose jewellery (for her) or a hamper of their favourite things (for him). If they love surprises, build your own hamper and pick every item yourself.',
        ],
      },
      {
        h2: 'When to order',
        paras: [
          'Delivery in India usually takes 4–7 business days, and personalised gifts need 1–2 extra days to make after you approve the design. To be safe, order by 1–3 February. Couriers are busy in the week before Valentine’s Day, so earlier is always better.',
        ],
      },
    ],
    faqs: [
      ['Do I need to give a gift on every day of Valentine’s Week?', 'No. Most couples choose two or three days, usually Rose Day, Teddy Day and Valentine’s Day itself.'],
      ['What is a good Valentine’s gift on a small budget?', 'Crochet roses or a small photo frame cost little and still feel personal. See our gifts under ₹499.'],
    ],
    related: ['/gifts/valentines-day-for-girlfriend', '/gifts/valentines-day-for-boyfriend', '/collections/crochet-gifts', '/gifts/under-499'],
  },
  {
    slug: 'birthday-gift-ideas',
    title: 'Birthday Gift Ideas for Everyone: How to Pick a Gift They Will Keep',
    description: 'Birthday gift ideas for partners, parents, siblings and friends, plus a simple 3-question method to choose the right one.',
    published: '2026-12-19',
    updated: '2026-12-19',
    productsFrom: '/gifts/birthday',
    answer: 'The best birthday gift depends on who it is for. For a partner, choose something personal like a photo frame of your memories or jewellery. For parents, a family photo frame or a portrait sketch. For siblings and friends, something cute like a crochet gift, or a hamper of their favourite things. When unsure, a personalised photo gift is the safest choice: it can’t be bought anywhere else.',
    sections: [
      {
        h2: 'Ask yourself 3 questions',
        list: [
          ['Will they display it, wear it or use it?', 'Displayers love frames and sketches; wearers love jewellery; users love hampers.'],
          ['What is a memory only the two of you share?', 'Build the gift around it: a trip, a photo, an inside joke.'],
          ['How far away are they?', 'If they live in another city, choose something that travels well and order a week ahead.'],
        ],
      },
      {
        h2: 'Ideas by person',
        list: [
          ['Girlfriend or wife', 'Teddy hamper, crochet flowers, a pendant, or a collage frame of your year.'],
          ['Boyfriend or husband', 'A wooden photo frame, a portrait sketch or a hamper for him.'],
          ['Mother or father', 'A family photo frame or a sketch from an old family photo.'],
          ['Sister or brother', 'Jewellery, a crochet gift, or a frame of your childhood photos.'],
          ['Best friend', 'A frame of your trips together, or a small hamper.'],
        ],
      },
      {
        h2: 'Make it arrive on the day',
        paras: ['Order 7–9 days before the birthday. Delivery is free across India on orders of ₹500+ and takes 4–7 business days; personalised gifts need 1–2 extra days.'],
      },
    ],
    faqs: [
      ['What is a safe birthday gift when I am not sure what they like?', 'A personalised photo frame: it is about your shared memories, so it suits almost anyone, and it cannot be bought anywhere else.'],
    ],
    related: ['/gifts/birthday-for-girlfriend', '/gifts/birthday-for-boyfriend', '/gifts/birthday-for-mother', '/gifts/birthday-for-sister'],
  },
  {
    slug: 'anniversary-gift-ideas',
    title: 'Anniversary Gift Ideas for Wife, Husband and Parents',
    description: 'Anniversary gift ideas that celebrate your years together, for your wife, husband or parents, with timing tips.',
    published: '2026-12-19',
    updated: '2026-12-19',
    productsFrom: '/gifts/anniversary',
    answer: 'A good anniversary gift looks back at the years together. A collage photo frame from the wedding to today, a couple sketch or a couple hamper works for your partner and for your parents. For your wife, add jewellery or crochet roses; for your husband, a hamper for him.',
    sections: [
      {
        h2: 'Ideas that celebrate the years',
        list: [
          ['Collage frame of every year', 'Pick one photo from each year together. It gets more meaningful with every anniversary.'],
          ['Couple sketch', 'Hand-drawn from a wedding or recent photo.'],
          ['Couple hamper', 'A box for a quiet evening together.'],
        ],
      },
      {
        h2: 'For your parents',
        paras: ['Collect old photos from relatives and make a collage from their wedding to today. It is often the gift that makes parents emotional in the best way.'],
      },
    ],
    faqs: [
      ['What is a good first anniversary gift?', 'A collage frame of your first year together starts a tradition you can add to every year.'],
    ],
    related: ['/gifts/anniversary-for-wife', '/gifts/anniversary-for-husband', '/gifts/for-parents', '/collections/portrait-sketches'],
  },
  {
    slug: 'how-to-choose-a-photo-frame',
    title: 'How to Choose a Personalised Photo Frame (Style, Photos and Placement)',
    description: 'Wooden, collage or wall set? How to pick the right personalised photo frame, which photos print best, and how the design process works.',
    published: '2026-12-19',
    updated: '2026-12-19',
    productsFrom: '/collections/photo-frames',
    answer: 'Choose a wooden frame for one special photo on a desk or shelf, a collage frame to tell a story with several photos, and a wall set to fill a wall. Use clear, original photos (not screenshots or WhatsApp-compressed copies where possible). We share 2 design options before printing, so you can see the result first.',
    sections: [
      {
        h2: 'Which style suits which gift',
        list: [
          ['Wooden frame', 'Warm and classic. Best for one favourite photo, such as a wedding picture or a parent’s portrait.'],
          ['Collage frame', 'Tells a story: a year together, a trip, or a family over the years.'],
          ['Wall set', 'Several frames that make a gallery wall, for a new home or a couple’s room.'],
        ],
      },
      {
        h2: 'Getting the best print',
        list: [
          ['Send originals', 'Share photos as documents on WhatsApp if you can, so they are not compressed.'],
          ['Faces in focus', 'Well-lit photos with clear faces print best.'],
          ['Mix close-ups and wide shots', 'In a collage, variety makes it look designed rather than crowded.'],
        ],
      },
      {
        h2: 'How ordering works',
        paras: ['Order the frame, then send your photos and any message on WhatsApp at +91 73037 57736. We share 2 design options, print after you approve, and deliver free across India.'],
      },
    ],
    faqs: [
      ['Can I add text or dates to the frame?', 'Yes. Send the text with your photos and we add it to the design.'],
    ],
    related: ['/collections/photo-frames', '/gifts/for-parents', '/gifts/anniversary', '/collections/personalised-gifts'],
  },
  {
    slug: 'build-the-perfect-gift-hamper',
    title: 'How to Build the Perfect Gift Hamper (Step by Step)',
    description: 'A step-by-step guide to building your own gift hamper: choosing the box, the hero gift and the fillers, with ideas by occasion.',
    published: '2026-12-19',
    updated: '2026-12-19',
    productsFrom: '/collections/gift-hampers',
    answer: 'To build a great gift hamper, start with an occasion box, add one hero gift (like jewellery or a photo frame), then two or three small fillers they will enjoy (chocolates, a hair accessory, a beauty item) and finish with a message card. Keep it around one theme, such as birthday, love or sorry, so it feels planned.',
    sections: [
      {
        h2: 'Step by step',
        list: [
          ['1. Pick the occasion box', 'Birthday, Love & Anniversary, Sorry, or Christmas & New Year.'],
          ['2. Choose one hero gift', 'The item they will remember: jewellery, a frame, or something they have wanted.'],
          ['3. Add 2–3 fillers', 'Chocolates, beauty items, hair accessories or snacks.'],
          ['4. Write the message', 'Send it with your order on WhatsApp and we add a card.'],
        ],
      },
      {
        h2: 'Ideas by person',
        list: [
          ['For her', 'Earrings or a pendant as the hero, plus beauty items and chocolates.'],
          ['For him', 'A keepsake as the hero, plus snacks and chocolates.'],
          ['For a couple', 'Something for the home, plus treats for two.'],
        ],
      },
    ],
    faqs: [
      ['Is the hamper packed with lights and a ribbon?', 'Yes. Every hamper you build is packed together with lights, a ribbon and your message.'],
    ],
    related: ['/build-your-hamper', '/collections/gift-hampers', '/gifts/for-her', '/gifts/for-him'],
  },
];

export const GUIDE_BY_SLUG = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
