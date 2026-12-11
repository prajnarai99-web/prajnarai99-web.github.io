/* ------------------------------------------------------------------
   SITE SETTINGS — edit these to make the site hers.
   ------------------------------------------------------------------ */
const SITE = {
  artist: 'Vachana',                 // the artist's name, shown across the site
  // The big title in the middle of the home page, one line per entry
  heroTitle: ['Paintings', '& Works'],
  // the one line under her name on the home page
  heroLine: 'Original paintings of sunsets, open fields and quiet light.',
  featured: 'morning-tide',          // the tilted painting in the centre that joins the row

  symbol: '$',                       // currency shown before prices
  whatsapp: '919880649891',                    // her number with country code, digits only, e.g. '919876543210'
  email: 'hello@example.com',
  instagram: 'https://instagram.com/',
  studio: 'Studio visits by appointment',   // shown in the footer; e.g. her city

  offerMinRatio: 0.8,                // lowest allowed offer = 80% of the price (open question in Figma)
  replyHours: 48,                    // "She'll reply within 48 hours"
  paymentLinkHours: 48,              // payment link expiry; painting shows Reserved until then
  returnsDays: 14,
  shipping: 'Free insured shipping worldwide, 5–10 working days',

  formEndpoint: '',                  // optional: a Formspree / Basin URL so buy & offer forms reach her inbox
  portrait: null,                    // her photo. Easiest: save it as images/artist.jpg and it shows on its own.
                                     // Only set this if the file has another name, e.g. 'images/mira.jpg'
};

/* ------------------------------------------------------------------
   WORKS — one entry per painting. Sizes are width × height in cm.
   status: 'available' | 'reserved' | 'sold'  (sold works stay listed)
   image: put a real photo path here, e.g. 'images/morning-tide.jpg'.
          For now these use the 7 paintings in images/ (two are repeated).
          If image is null, a painted placeholder is generated.
   ------------------------------------------------------------------ */
const WORKS = [
  {
    id: 'morning-tide', title: 'Morning Tide', year: 2025, medium: 'Oil on linen',
    w: 70, h: 96, framed: false, price: 2400, status: 'available', image: 'images/painting-1.jpg',
    style: 'bloom', palette: ['#e9e4da', '#9bb7c9', '#c9a9a6', '#6f8a6a', '#f4efe6', '#2f4858'],
    story: 'Painted over three early mornings on the harbour wall, before the boats went out. The blues are the water; the soft pinks are the first light catching the salt on the stones. She kept working it until it felt like the moment just before someone speaks.'
  },
  {
    id: 'salt-garden', title: 'Salt Garden', year: 2025, medium: 'Oil and acrylic on canvas',
    w: 60, h: 80, framed: false, price: 1450, status: 'sold', image: 'images/painting-2.jpg',
    style: 'bloom', palette: ['#efe9df', '#d98c8c', '#8fa98f', '#e7c86e', '#3d4b63', '#ffffff'],
    story: 'A small square of a seaside garden in late June: sea pinks, wild fennel and the yellow of gorse, all bent the same way by the wind.'
  },
  {
    id: 'quiet-room', title: 'A Quiet Room', year: 2024, medium: 'Oil on linen',
    w: 45, h: 80, framed: false, price: 3800, status: 'available', image: 'images/painting-5.jpg',
    style: 'horizon', palette: ['#ddd3c3', '#b8a48c', '#7d6650', '#efe7da', '#4a3a30', '#c9a58a', '#9fa79a'],
    story: 'The end of a long afternoon in her grandmother’s house: linen curtains, a wooden floor warmed by the sun, nobody in the room. It is the calmest painting in the collection and was made to hang above a bed or a sofa.'
  },
  {
    id: 'letter-to-june', title: 'Letter to June', year: 2025, medium: 'Ink and oil on paper',
    w: 75, h: 90, framed: true, price: 980, status: 'available', image: 'images/painting-3.jpg',
    style: 'gesture', palette: ['#f3efe7', '#1f1d1b', '#6b6259', '#c9bfb1', '#8a2f2a'],
    story: 'Started as a letter that was never sent. The lines are written quickly with a reed pen and then softened with thin glazes of oil. Framed in natural oak behind glass.'
  },
  {
    id: 'after-the-rain', title: 'After the Rain', year: 2024, medium: 'Oil on canvas',
    w: 80, h: 100, framed: false, price: 3200, status: 'reserved', image: 'images/painting-6.jpg',
    style: 'horizon', palette: ['#cfd8d6', '#7f9c96', '#3e5a59', '#e8e1d3', '#b9c7a5', '#24343a'],
    story: 'A valley path the moment a storm passes: wet greens, a pale band of sky, mist still lifting off the hills. Painted in layers over two months.'
  },
  {
    id: 'peony-weather', title: 'Peony Weather', year: 2025, medium: 'Oil on linen',
    w: 57, h: 100, framed: false, price: 2100, status: 'available', image: 'images/painting-4.jpg',
    style: 'bloom', palette: ['#f1ebe4', '#e0a3b0', '#b0475e', '#7d9c78', '#f6d7c3', '#3a3f58'],
    story: 'A jug of peonies left by an open window through a week of changing weather. Some petals are painted thickly with a knife and others are barely there.'
  },
  {
    id: 'blue-hour', title: 'Blue Hour', year: 2023, medium: 'Acrylic on canvas',
    w: 60, h: 90, framed: false, price: 2700, status: 'sold', image: 'images/painting-7.jpg',
    style: 'horizon', palette: ['#20304a', '#3d5a80', '#98c1d9', '#e0fbfc', '#ee6c4d', '#1b263b'],
    story: 'The last painting from her winter by the coast: the twenty minutes after sunset when the town lights come on and the sea turns ink-blue.'
  },
  {
    id: 'ochre-field', title: 'Ochre Field', year: 2024, medium: 'Oil on board',
    w: 45, h: 60, framed: true, price: 760, status: 'available', image: 'images/painting-2.jpg',
    style: 'horizon', palette: ['#e9dcc3', '#c99a4b', '#8a6a3b', '#f3ead8', '#5e6b45', '#2e2a24'],
    story: 'A small study of a harvested field in September, painted outdoors in one sitting. Framed in a slim walnut float frame.'
  },
  {
    id: 'the-small-hours', title: 'The Small Hours', year: 2025, medium: 'Oil on linen',
    w: 40, h: 70, framed: false, price: 4600, status: 'available', image: 'images/painting-4.jpg',
    style: 'bloom', palette: ['#e6e2dc', '#a6b1c4', '#d3b6c6', '#5c6b8a', '#f7f2ea', '#2a2f3d'],
    story: 'Her largest canvas this year, painted at night with the studio lamps low. Lilac and grey-blue drift across the linen like the thoughts you have at three in the morning.'
  }
];

/* ------------------------------------------------------------------
   WORKSHOPS — the dated classes shown on the home page.
   date: YYYY-MM-DD (past dates hide themselves). seats: seats left (0 = fully booked).
   Private and group workshops are always offered below the list.
   ------------------------------------------------------------------ */
const WORKSHOPS = [
  { id: 'sunset-oils', title: 'Painting a sunset in oils', date: '2027-01-17', time: '10:00 – 16:00',
    place: 'Her studio', level: 'Beginners welcome', price: 85, seats: 6 },
  { id: 'palette-knife', title: 'Palette knife: fields & flowers', date: '2027-02-07', time: '11:00 – 15:00',
    place: 'Her studio', level: 'Some painting experience', price: 75, seats: 3 },
  { id: 'colour-light', title: 'Colour & evening light', date: '2027-03-06', time: '18:00 – 20:00',
    place: 'Online, live', level: 'All levels', price: 40, seats: 12 },
];

/* ------------------------------------------------------------------
   FAQS: the questions at the bottom of the home page.
   PLACEHOLDER ANSWERS: replace them with her real ones.
   ------------------------------------------------------------------ */
const FAQS = [
  { q: 'Is the painting framed?',
    a: 'Paintings are sent unframed, with painted edges, so they are ready to hang as they are. If you would like a frame, ask before you buy and she can suggest one that suits the painting.' },
  { q: 'Do you ship to my country, and how long does it take?',
    a: 'Yes, she ships worldwide. Every painting is wrapped by hand and sent insured, free of charge, and usually arrives in 5 to 10 working days. You will get a tracking link as soon as it leaves the studio.' },
  { q: 'Can I commission a painting?',
    a: 'Yes. Tell her the size, the colours and the place or light you have in mind, even a photo of your own sunset. She will reply with a price and a timeline before anything begins.' },
  { q: 'What payment methods do you accept?',
    a: 'Payment is made through a secure link sent by email, which accepts all major cards. If you would prefer a bank transfer, mention it when you buy.' },
  { q: 'What if the painting arrives damaged?',
    a: 'Every parcel is fully insured. Take a photo of the box and the painting, write within 48 hours, and she will arrange a repair, a replacement or a full refund.' },
  { q: 'What should I bring to a workshop, and can I cancel?',
    a: 'Nothing but yourself: every brush, paint and canvas is provided, so just wear clothes you do not mind getting paint on. If you cannot make it, let her know at least 7 days before for a full refund or a seat on another date.' },
];
