// Photos for the artist pages: Unsplash (free licence), sized through Unsplash's image CDN.
const photo = (id, w = 900) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;

export const ARTIST_PHOTOS = {
  hero: photo('1768471126011-2e2002832826', 1100),
  studio: photo('1768471125958-78556538fadc'),
  sketch: photo('1589637458063-7b054f0c18ab'),
  knit: photo('1632649027900-389e810204e6'),
  jewel: photo('1715374033196-0ff662284a7e'),
  brushes: photo('1613746203812-717e6e5db3da'),
  weave: photo('1640292343595-889db1c8262e'),
};
