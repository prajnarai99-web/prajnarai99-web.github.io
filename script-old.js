/* The work stack: every transform is read straight off the scroll position,
   so the papers track the scrollbar instead of stepping between states. */
const work = document.querySelector('.work');
const cards = [...document.querySelectorAll('.work-card')];

if (work && cards.length) {
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);          // ease in/out

  const HOLD  = 0.14;                                  // stays pinned on the book
  const INTRO = 0.22;                                  // then travels down to the middle
  const n = cards.length;
  const slot = (1 - HOLD - INTRO) / n;                 // scroll share per paper

  const pin = document.querySelector('.stack-pin');
  const board = document.querySelector('.board');
  const kicker = document.querySelector('.kicker-ring use');
  const kickerLabel = document.querySelector('.work-kicker');
  const KICKER_OP = kickerLabel ? parseFloat(getComputedStyle(kickerLabel).opacity) || 1 : 1;   // its usual (stylesheet) opacity
  const RING = 320;   // length of the #ring path

  const parts = cards.map((card) => ({
    card,
    shots: card.querySelector('.shots'),
    tiles: [...card.querySelectorAll('.shot')],
  }));

  let queued = false;
  // phones: the labels are wide and short, so the papers waiting underneath sit closer,
  // showing only a thin edge, instead of peeking out below the one in front
  const phone = matchMedia('(max-width:600px)');
  const stackedView = matchMedia('(max-width:820px)');      // the about page stacks: text, then photo

  // where the section sits on the page is measured once (and again only when something changes size),
  // and the scroll position comes from the scroll event: reading the layout inside every frame would
  // make the browser lay the whole page out early, every frame
  const hero = document.querySelector('.hero');
  let y = scrollY;
  let top = 0;
  let travel = 1;
  let lastEnd = null;            // the stack is still at one end (before / after): nothing to redraw
  let force = true;
  const measure = () => {
    top = work.getBoundingClientRect().top + scrollY;
    travel = Math.max(1, work.offsetHeight - innerHeight);
    force = true;
  };
  measure();

  const draw = () => {
    queued = false;
    const step = phone.matches ? 5 : 16;
    const tilt = phone.matches ? 0.8 : 1.6;
    const vh = window.innerHeight;
    const raw = (y - top) / travel;                    // negative while the book is still on screen
    const p = clamp(raw);
    const end = raw <= -0.12 ? 'before' : raw >= 1 ? 'after' : null;
    if (end && end === lastEnd && !force) return;      // already drawn at this end
    lastEnd = end;
    force = false;

    // it fades in small, pinned on the book, then travels down and grows
    const appear = smooth(clamp((raw + 0.105) / 0.065));
    const intro = smooth(clamp((p - HOLD) / INTRO));   // nothing moves until the hold is over
    const PIN_SCALE = 0.42;
    const baseY = -0.17 * vh * (1 - intro) + (1 - appear) * 22;
    const baseScale = PIN_SCALE + (1 - PIN_SCALE) * intro;
    const introFade = appear;

    // the drafting board fades in once the book has scrolled away
    const boardIn = smooth(clamp((p - HOLD * 0.5) / (INTRO * 0.8)));
    if (board) board.style.opacity = boardIn.toFixed(3);

    // the header gets circled as the section arrives. On phones and tablets the about page stacks,
    // so your photo sits right where this header waits: there it stays hidden until the board fades
    // in behind it (it used to show on top of the photo before you scrolled). Desktop is unchanged.
    const stacked = stackedView.matches;
    if (kickerLabel) kickerLabel.style.opacity = stacked ? (boardIn * KICKER_OP).toFixed(3) : '';
    if (kicker) {
      const drawn = stacked ? smooth(clamp((boardIn - 0.15) / 0.85)) : smooth(clamp((raw + 0.095) / 0.075));
      kicker.style.strokeDashoffset = ((1 - drawn) * RING).toFixed(1);
    }

    // the pin is plucked out the moment the stack starts moving
    if (pin) {
      const pluck = smooth(clamp((p - HOLD) / 0.07));
      const lift = -24 * pluck - 90 * pluck * pluck;
      const sway = 52 * pluck;
      pin.style.transform =
        `translate(calc(-50% + ${sway.toFixed(1)}px), calc(-62% + ${lift.toFixed(1)}px)) rotate(${(62 * pluck).toFixed(1)}deg)`;
      pin.style.opacity = (1 - clamp(pluck * 1.35)).toFixed(3);
    }

    parts.forEach(({ card, shots, tiles }, i) => {
      const d = (p - HOLD - INTRO) / slot - i;                 // 0 = this paper's turn begins
      const last = i === n - 1;
      let y, rot, scale, op, z;

      if (d <= 0) {                                     // still in the stack
        const depth = clamp(-d, 0, 3);
        // phones: once a paper is in front, the ones waiting tuck exactly under it (same spot,
        // tilt and size), so none of them shows until the one in front slides away
        const k = phone.matches ? 1 - smooth(clamp((p - HOLD - INTRO) / (slot * 0.14))) : 1;
        y = baseY + depth * step * k;
        rot = depth * tilt * k - 1.2 * (1 - k);
        scale = baseScale * (1 - depth * (phone.matches ? 0.015 : 0.045) * k);
        op = introFade;
        z = 10 - depth;
      } else {                                          // in front, then dealt away
        const leave = last ? 0 : smooth(clamp((d - 0.55) / 0.45));
        y = baseY + leave * vh * 0.95;
        rot = -1.2 + leave * 8;
        scale = baseScale * (1 - leave * 0.08);
        op = (last ? 1 : 1 - smooth(clamp((d - 0.8) / 0.2))) * introFade;   // the last one stays
        z = 20 + i;
      }

      card.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = op.toFixed(3);
      card.style.zIndex = Math.round(z);
      // a paper you can't see yet (or any more) never catches the pointer meant for the book
      card.style.pointerEvents = op < 0.05 ? 'none' : '';

      // the screenshots fade up once the paper is in front, and away as it leaves
      const inAlpha = clamp(d / 0.14);
      const outAlpha = last ? 1 : clamp((0.75 - d) / 0.18);
      const a = Math.min(inAlpha, outAlpha);
      shots.style.opacity = a.toFixed(3);
      tiles.forEach((tile, k) => {
        const lag = clamp((a - k * 0.12) / (1 - k * 0.12));
        tile.style.transform =
          `translate3d(0, ${((1 - lag) * 26).toFixed(1)}px, 0) scale(${(0.88 + lag * 0.12).toFixed(3)}) rotate(var(--r))`;
        tile.style.pointerEvents = a < 0.05 ? 'none' : '';      // hidden screenshots can't be clicked
      });
    });
  };

  const onScroll = () => { y = scrollY; if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', onScroll, { passive: true });
  const remeasure = () => { measure(); onScroll(); };
  addEventListener('resize', remeasure);
  new ResizeObserver(remeasure).observe(work);
  if (hero) new ResizeObserver(remeasure).observe(hero);   // the about page above it can change height (fonts, photo)

  // On phones each card holds its own list, so the cards differ in height. They all line up
  // on the tallest one (see --card-h in styles.css), so the papers stack in one place.
  const sizeCards = () => {
    const h = Math.max(...cards.map((c) => c.offsetHeight));
    work.style.setProperty('--card-h', `${h}px`);
  };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(sizeCards);    // also catches the papers and fonts loading in
    cards.forEach((c) => ro.observe(c));
  }
  addEventListener('resize', () => { sizeCards(); onScroll(); });   // rows change size with the screen
  addEventListener('load', sizeCards);
  sizeCards();
  draw();
}


/* ---------- the project file that opens on "view" ----------
   Everything a project needs lives here. Swap the dummy files for real ones:
   - video: a screen recording (e.g. 'assets/work/landing-01.mp4'); while it is
            null, the full-page image is scrolled to fake a recording
   - page:  a tall full-page screenshot, used for the fake recording and crops
   - shots: [caption, how far down the page (0-100), optional own image]
   - brand: the project's own colour, used behind its case study
   - phone: the full page at phone width, for the "on mobile" row:
            { page, h: its height in px, at: [[caption, where that phone starts, px down the page], ...] } */
const PROJECTS = {
  // the real one, live on the web
  'fusionaix': {
    brand: '#1060B8',
    year: '',            // the tile already says "website · live"
    url: 'fusionaix.com',
    live: 'https://www.fusionaix.com/',
    role: 'ui/ux design',
    tools: 'figma, claude',
    page: 'assets/work/fusionaix-hifi.jpg',          // the main player shows the hi-fi design
    mobileRec: true,     // on a phone, the player shows the mobile page in a phone instead (readable there)
    recLabel: 'hi-fi prototype',
    recSeconds: 22,
    note: 'one design language across 15+ pages, so a dense enterprise story always reads the same way.',
    // design to live, for the About Us page: [label, tall image, caption]
    process: [
      ['hi-fi prototype', 'assets/work/fusionaix-hifi.jpg', 'the About Us page in Figma: brand blue, photography, the dashed story timeline'],
      ['live site', 'assets/work/fusionaix-home.jpg', 'the same design language, live on fusionaix.com'],
    ],
    shots: [
      ['home', 0, 'assets/work/fusionaix-home.jpg'],
      ['ai agents', 16, 'assets/work/fusionaix-home.jpg'],
      ['ai products', 31, 'assets/work/fusionaix-home.jpg'],
      ['industries', 75, 'assets/work/fusionaix-home.jpg'],
      ['success stories', 0, 'assets/work/fusionaix-page.jpg'],
      ['a story card', 23, 'assets/work/fusionaix-page.jpg'],
    ],
    // the written case study: [heading, paragraph or list of points]
    phone: { page: 'assets/work/fusionaix-m-page.jpg', h: 8932, at: [['hero', 0], ['ai agents', 2355], ['ai products', 5034]] },
    story: [
      ['overview', 'fusionAIx is an AI strategy and engineering company that helps enterprises move from AI ambition to production, working across Pega, Microsoft and ServiceNow. I designed their website in Figma, from the home page through every inner page, and it’s now live.'],
      ['the challenge', 'fusionAIx sells complex, technical work: agentic AI, low-code platforms and legacy migrations. The site had to explain that clearly to business leaders, still give technical buyers the detail they look for, and stay consistent across a lot of pages.'],
      ['what i did', [
        '15+ page templates in figma: home, about, services, industries, technologies, solutions, success stories, careers and job pages, blog, webinars, white papers and contact',
        'a home page that moves from the big promise to proof: services, ai products, accelerators, recognition, industries and client voices',
        'a repeatable card system for services, products and stories, so new content drops in without a redesign',
        'a success stories page where every project follows the same four beats: overview, challenges, solution, outcome',
        'one navbar, footer and call-to-action band shared by every page',
      ]],
      ['the result', 'The site is live at fusionaix.com, with one design language carried from the home page all the way to careers and insights.'],
    ],
  },
  'dsmax': {
    brand: '#1878C4',
    year: '',
    url: 'dsmaxproperties.com',
    live: 'https://www.dsmaxproperties.com/',
    role: 'ui/ux design',
    tools: 'figma, claude',
    page: 'assets/work/dsmax-page.jpg?v=2',
    process: [
      ['final design', 'assets/work/dsmax-page.jpg?v=2', 'the live homepage on dsmaxproperties.com'],
    ],
    note: 'two filters, location and status, do most of the work for a buyer scanning 12 projects.',
    shots: [['home', 0], ['our projects', 21], ['why choose us', 58], ['refer & earn', 67], ['endorsements', 76], ['homeowners speak', 93]],
    phone: { page: 'assets/work/dsmax-m-page.jpg', h: 9861, at: [['hero', 0], ['our projects', 1086], ['refer & earn', 5972]] },
    story: [
      ['overview', 'DS-MAX Properties is one of Bengaluru’s best-known home builders, with apartments across the city as well as commercial and government projects. The website is where buyers browse projects, compare locations and get in touch.'],
      ['the challenge', 'A home buyer arrives with two questions: where is it, and how ready is it? With a dozen projects spread across Bengaluru, the site had to make it quick to find the right home by area and construction status, while building trust in a builder they’ll be with for years.'],
      ['what i did', [
        'a hero slideshow that puts one flagship project, its RERA number and its location front and centre',
        'a project grid with location and status filters, so buyers narrow 12 projects down to the few that fit',
        'one consistent project card: photo, name, area, 2 & 3 BHK and a clear “view details”',
        'trust built in layers: the founder’s note, why choose us, bank endorsements and homeowner video stories',
        'separate paths for refer & earn, landowners, investors and channel partners',
      ]],
      ['the result', 'The site is live at dsmaxproperties.com, with 12 projects to browse, location and status filters, and video endorsements from banks and homeowners.'],
    ],
  },
  'merusri': {
    brand: '#3E6470',
    year: '',
    url: 'merusri developers · in staging',   // staging links taken off: not public, so no button
    role: 'ui/ux design',
    tools: 'figma, claude',
    page: 'assets/work/merusri-page.jpg',
    process: [
      ['final design', 'assets/work/merusri-page.jpg', 'the redesign in staging: aerial video, serif type, warm neutrals'],
    ],
    note: 'a calmer, more premium look: aerial video, serif type and room to breathe.',
    shots: [['home', 0], ['about', 14], ['why merusri', 31], ['projects', 44], ['customer stories', 59], ['awards', 70]],
    story: [
      ['overview', 'Merusri Developers builds villa and plotted communities in Devanahalli and North Bengaluru, close to the international airport. The company was founded in 2014 by a former IBM research scientist, and the brand leans on rigour and openness. This redesign gives them a calmer, more premium home on the web.'],
      ['the challenge', 'Plot and villa buyers are careful: they want to trust the land, the approvals and the builder before they ever visit. The site had to feel premium and unhurried, while keeping nine projects, reviews and credentials easy to find.'],
      ['what i did', [
        'a full-bleed aerial video hero with one line: “space, design and certainty, together”',
        'a quiet, editorial look: serif headings, warm neutrals and generous white space',
        'four “why merusri” cards that turn the brand’s values into plain promises',
        'a full-width project slider to browse nine communities one at a time',
        'trust in layers: customer stories, awards and the founder’s story',
        'blogs and an NRI corner for buyers still doing their research',
      ]],
      ['the result', 'The redesign is in staging, ready to launch. It brings nine projects, customer reviews, awards and the founder’s story into one calm, premium homepage.'],
    ],
  },
  // an early one, kept short on purpose
  'essem18': {
    brand: '#575A3B',
    noFlow: true,        // an internship: no client calls or hand-off to claim here
    year: '',
    url: 'essem18.com',
    live: 'https://essem18.com/',
    role: 'design intern',
    page: 'assets/work/essem18-page.jpg',
    process: [
      ['final design', 'assets/work/essem18-page.jpg', 'the live site on essem18.com'],
    ],
    shots: [['home', 0], ['projects', 46], ['testimonials', 59]],
    story: [
      ['overview', 'Essem18 builds luxury, nature-led homes across Bangalore. I worked on their website during my internship, one of the first live projects I contributed to.'],
      ['what i learned', 'It was my first taste of real client feedback and shipping to a live site, and of fitting a lot of content onto a single page.'],
    ],
  },
  // website: the location page template, designed in Figma and live
  'paakashala': {
    brand: '#741422',
    year: '',
    url: 'paakashala.com',
    live: 'https://paakashala.com/bangalore/veg-restaurant-in-malleshwaram/',
    role: 'ui/ux design',
    tools: 'figma',
    page: 'assets/work/paakashala-page.jpg',
    recSeconds: 12,
    process: [
      ['final design', 'assets/work/paakashala-page.jpg', 'Paakashala’s maroon, warm photos and a small flourish under every heading'],
    ],
    note: 'one layout for every outlet: pick a location, see the space, order in a tap, find your way there.',
    shots: [['location + tabs', 0], ['gallery + order online', 14], ['location overview', 64], ['faqs + contact', 98]],
    story: [
      ['overview', 'Paakashala is a vegetarian restaurant brand in Bengaluru, with outlets across the city, from Indiranagar and Malleshwaram to JP Nagar and MG Road. I designed its location page: one layout that works for every outlet.'],
      ['the approach', 'Someone landing on a location page usually wants one of three things: to see the place, to order, or to get there. So each of those sits high on the page, in that order, with questions and contact details after.'],
      ['what i designed', [
        'a row of tabs to switch between outlets, with the current location in the heading',
        'a photo gallery: one large photo with thumbnails of the dining room and storefront',
        '“order food online” cards for Zomato and Swiggy, each with its own order button',
        'a location overview with the map beside an address card showing opening hours and rating',
        'FAQs next to a “still have questions?” card with call and email buttons',
      ]],
      ['the result', 'The location pages are live on paakashala.com.'],
    ],
  },
  // landing page: all about the scroll-driven banner
  'purva': {
    brand: '#1E3A6E',
    year: '',
    url: 'purva orient grand · in staging',   // staging links taken off: not public, so no button
    role: 'ui/ux design, motion',
    tools: 'figma, claude',
    video: 'assets/work/purva-banner-rec.mp4',   // recorded frame by frame from the landing page itself, 60fps
    recLabel: 'banner animation',
    page: 'assets/work/purva-gate.jpg',
    process: [
      ['final design', 'assets/work/purva-page.jpg', 'the banner, then a calm, stacked page below it'],
    ],
    note: 'one unbroken camera move, from the street to the living room, driven by your scroll.',
    shots: [
      ['at the gate', 0, 'assets/work/purva-gate.jpg'],
      ['up the tower', 0, 'assets/work/purva-tower.jpg'],
      ['onto the balcony', 0, 'assets/work/purva-balcony.jpg'],
      ['inside, with features', 0, 'assets/work/purva-features.jpg'],
    ],
    story: [
      ['overview', 'Purva Orient Grand is a luxury tower by Puravankara on Lalbagh Road, Bengaluru: 97 residences of 3, 4 and 4+S BHK on 1.15 acres. This is its campaign landing page, and the banner is where I pushed hardest.'],
      ['the idea', 'Instead of a static hero image, the banner is one continuous camera move. You start at the entrance gate, glide through it, rise up the tower, step onto a balcony and arrive in the living room. Scrolling drives the camera, so the visitor sets the pace.'],
      ['how it works', [
        'a tall pinned section where scroll position maps to a frame of an image sequence, drawn on a canvas',
        'the story and the copy arrive together: the title at the gate, the overview as the tower rises, project features once you’re inside',
        'a lightweight video stands in for the sequence on phones',
        'the rest of the page stays calm: amenities, location, layouts, gallery, FAQs and a clear enquiry form',
      ]],
      ['why it matters', 'A luxury buyer is choosing a feeling as much as a floor plan. Travelling from the street into the living room in a single take lets them arrive home before reading a word.'],
      ['the result', 'The landing page is in staging, ready for launch.'],
    ],
  },
  // landing page: a neat, airy layout with small motion in every section
  'codename': {
    brand: '#8E6B52',
    year: '',
    url: 'codename park · in staging',   // staging links taken off: not public, so no button
    role: 'ui/ux design, motion',
    tools: 'figma, claude',
    video: 'assets/work/codename-tour.mp4',
    recLabel: 'page tour',
    page: 'assets/work/codename-page.jpg',
    process: [
      ['final design', 'assets/work/codename-page.jpg', 'warm, quiet and airy, with small motion in every section'],
    ],
    note: 'white space does the selling: fewer things on screen, each one given room.',
    shots: [
      ['hero', 0],
      ['overview', 10],
      ['highlights', 20],
      ['amenities', 30],
      ['by day', 0, 'assets/work/codename-day.jpg'],
      ['by night', 0, 'assets/work/codename-night.jpg'],
    ],
    story: [
      ['overview', 'Codename Park, pre-launching as Purva Horizon, is Puravankara’s low-density tower on Hennur Main Road: 192 residences across two wings on about 3 acres, with around 82% open space. This is its pre-launch landing page.'],
      ['the approach', 'For a luxury buyer, restraint is the luxury. I kept the layout neat and let white space do the work: one idea per section, generous margins, light type and a warm, quiet palette, so every image and every number gets room to breathe.'],
      ['small motion, everywhere', [
        'the hero opens out of a small square into a full-screen film, and the headline settles in after it',
        'headings and copy fade up softly as each section arrives',
        'a coverflow for amenities, and a lookbook where the centre image steps forward',
        'a day and night switch on “The Architecture of Light” to see the tower after dark',
        'small touches throughout: unlock-price buttons, stacked video cards, sustainability tabs',
      ]],
      ['why it works', 'Every animation is small and quick, so the page feels alive at each scroll without ever getting loud. The motion invites a closer look, and the white space keeps it feeling premium.'],
      ['the result', 'The landing page is in staging, ready for launch.'],
    ],
  },
  // landing page: the client wanted height, so the page lives in the clouds
  'diamond': {
    brand: '#3D84C4',
    year: '',
    url: 'codename diamond · in staging',   // staging links taken off: not public, so no button
    role: 'ui/ux design, motion',
    tools: 'figma, claude',
    video: 'assets/work/diamond-rec.mp4',   // recorded frame by frame from the staging page itself, 60fps
    recLabel: 'cloud transition',
    page: 'assets/work/diamond.jpg',
    process: [
      ['final design', 'assets/work/diamond-page.jpg', 'towers, hallmarks and every section floating on the same sky'],
    ],
    note: 'the client wanted height, so the whole page lives in the clouds.',
    shots: [
      ['on the balcony', 0, 'assets/work/diamond.jpg'],
      ['clouds roll in', 0, 'assets/work/diamond-clouds.jpg'],
      ['through the clouds', 0, 'assets/work/diamond-descent.jpg'],
      ['the towers', 0, 'assets/work/diamond-tower.jpg'],
      ['hallmarks on the sky', 0, 'assets/work/diamond-hallmarks.jpg'],
      ['gallery', 0, 'assets/work/diamond-gallery.jpg'],
    ],
    story: [
      ['overview', 'Codename Diamond is Puravankara’s Purva Hallmark on Kanakapura Road: twin towers where homes start from the 7th floor, about 100 feet above the ground. This is its pre-launch landing page.'],
      ['the brief', 'The client wanted buyers to feel the height: a high, aerial point of view instead of a street-level picture. So I played with clouds.'],
      ['how the clouds work', [
        'the banner opens on a balcony high above the city, and as you scroll, clouds roll up from below',
        'the balcony sinks away and you drop through the cloud layer, coming out above the twin towers with “The Peak of Exceptional Living”',
        'the rest of the page sits on an open sky, with soft clouds drifting behind every section',
        'script and serif type with white text on blue keep it airy and light',
      ]],
      ['the result', 'The landing page is in staging, ready for launch.'],
    ],
  },
  // landing page, live
  'altura': {
    brand: '#1A3150',
    year: '',
    url: 'tvsemerald.com',
    live: 'https://www.tvsemerald.com/lp/tvs-emerald-altura-2-3-bhk-apartments-bangalore/',
    role: 'ui/ux design',
    tools: 'figma, claude',
    page: 'assets/work/altura-page.jpg',
    process: [
      ['final design', 'assets/work/altura-page.jpg', 'the live landing page on tvsemerald.com'],
    ],
    note: 'the price, the place and the offer, all above the fold.',
    shots: [['hero', 0], ['highlights', 25], ['location', 34], ['pricing', 59], ['master plan', 69], ['reviews', 95]],
    story: [
      ['overview', 'TVS Emerald Altura is a community of 3 bed homes in Sathanur, North Bengaluru, from TVS Emerald. This is its campaign landing page, and it’s live.'],
      ['what i did', [
        'a split hero that puts the project name, price and location side by side, with an offers ticker underneath',
        'a quick enquiry form right below the fold, and again at the end of the page',
        'image-led highlight cards, then location, key features and clubhouse amenities',
        'a single, clear pricing card, then master, floor and unit plans in tabs',
        'trust at the end: about TVS Emerald and customer reviews',
      ]],
      ['the result', 'The landing page is live on tvsemerald.com.'],
    ],
  },
  // landing page: designed in Figma; the live site was built without this design, so there's no live link
  'moss': {
    brand: '#4B4A47',
    noFlow: true,        // the build didn't follow the design, so the hand-off step doesn't apply
    year: '',
    url: 'moss coworking · figma design',
    role: 'ui/ux design',
    tools: 'figma',
    page: 'assets/work/moss-page.jpg',
    figma: 'https://www.figma.com/proto/zyV6vI0A6in2dfcLh4QgNJ/Moss-coworking-space?node-id=317-587&scaling=scale-down-width&content-scaling=fixed&starting-point-node-id=317%3A587&page-id=0%3A1',
    recLabel: 'figma design',
    recSeconds: 18,
    process: [
      ['final design', 'assets/work/moss-page.jpg', 'the full page in Figma: big office photos, soft greys and rounded cards'],
    ],
    note: 'a calm, photo-led page where the enquiry form is the first thing you can act on.',
    shots: [['hero + enquiry', 0], ['what are you looking for', 21], ['about', 34], ['why choose us', 47], ['locations', 61], ['offerings', 89]],
    story: [
      ['overview', 'Moss runs managed office spaces in Bengaluru, from private office suites and ready-to-move-in offices to full floors, meeting rooms and desk memberships, in areas like Indiranagar, Koramangala and MG Road. I designed this landing page for them in Figma.'],
      ['the approach', 'Someone looking for office space wants to see the space, understand the options and get in touch quickly. So the page leads with a big office photo and a short enquiry form, then answers questions one section at a time, with plenty of room around each.'],
      ['what i designed', [
        'a full-width photo hero with one headline and a four-field enquiry form (name, phone, email, number of seats) sitting right on it',
        '“what are you looking for?”: four numbered cards for coworking, managed offices, private offices and on-demand meeting rooms',
        'a short story with a photo collage, then eight “why choose us” cards with simple line icons',
        'location cards, a “trusted by” strip and six offering tiles, from 45–60 day delivery to built-to-suit spaces',
        'a sticky “enquire now” tab and a WhatsApp button, so help is one tap away anywhere on the page',
      ]],
      ['about the live site', 'The live site at moss.space was built separately and looks different, so this case study shows the page as I designed it. The full design is in the Figma prototype.'],
    ],
  },
  // landing page: a prairie-style plotted community, in staging
  'serenova': {
    brand: '#4B5441',
    year: '',
    url: 'merusri serenova · in staging',   // staging links taken off: not public, so no button
    role: 'ui/ux design',
    tools: 'figma, claude',
    page: 'assets/work/serenova-page.jpg',
    recSeconds: 30,
    process: [
      ['final design', 'assets/work/serenova-page.jpg', 'moss green and cream, soft curves between sections, the land shown in renders'],
    ],
    note: 'nature doesn’t build in straight lines, so neither does the page: soft curves, quiet greens, room to breathe.',
    shots: [['hero', 0], ['overview', 6], ['masterplan', 13], ['plot sizes', 20], ['infrastructure', 28], ['amenities', 34], ['why invest', 41], ['location', 79]],
    story: [
      ['overview', 'Merusri Serenova is a plotted community by Merusri Developers on Maragondanahalli – Chapparkal Road in North Bengaluru: 166 plots from 1,200 to 4,000 sq ft across 12.5 acres, laid out like a prairie. This is its landing page.'],
      ['the approach', 'Plot buyers are deciding on land, not a finished home, so they need to picture the place and trust the plan. The page leans into the prairie idea: a calm moss green and cream palette, soft wavy edges between sections and big renders of the open, green layout.'],
      ['what i designed', [
        'a full-screen hero with the line, plot sizes, starting price and three clear actions',
        'a masterplan with numbered hotspots, and a plot table with sizes, availability tags and an enquire button on every row',
        'an infrastructure accordion: six vertical tabs that open one at a time, from roads to street lighting',
        'a “why invest” section where the photo stays pinned on the left and changes as six reasons scroll past',
        'location highlights beside an illustrated map, then the developer’s story, resident voices and credentials',
      ]],
      ['the result', 'The landing page is in staging, ready for launch.'],
    ],
  },

  // posters: earlier personal work, made in Illustrator for fun. A poster opens large instead of a recording.
  'snackables': {
    brand: '#7E5E8A',
    noFlow: true,
    year: '',
    url: '',
    role: 'graphic design · personal',
    tools: 'adobe illustrator',
    poster: 'assets/work/poster-snackables.jpg',      // shown as one still image, no recording
    page: 'assets/work/poster-snackables.jpg',
    note: 'A playful poster about the small snacks that rescue an afternoon: bold type, a textured lilac background and a loose collage of snack packs. Made in Adobe Illustrator when I tried graphic design for fun, alongside my UI/UX work. The packaging shown belongs to its brands.',
  },
  'sunflower': {
    brand: '#7D6E2A',
    noFlow: true,
    year: '',
    url: '',
    role: 'graphic design · personal',
    tools: 'adobe illustrator',
    poster: 'assets/work/poster-sunflower.jpg',      // shown as one still image, no recording
    page: 'assets/work/poster-sunflower.jpg',
    note: 'An editorial poster built around a single sunflower bud, with two short facts about the plant and an arched, shadowed title. Made in Adobe Illustrator as part of the same graphic design side project.',
  },
  'margarita': {
    brand: '#B8461C',
    noFlow: true,
    year: '',
    url: '',
    role: 'graphic design · personal',
    tools: 'adobe illustrator',
    poster: 'assets/work/poster-margarita.jpg',      // shown as one still image, no recording
    page: 'assets/work/poster-margarita.jpg',
    note: 'A minimal recipe poster for a classic Tequila Margarita: one bold orange, an elegant serif and a simple illustrated glass. Made in Adobe Illustrator as part of the same graphic design side project.',
  },
};

const caseEl = document.getElementById('case');
const tiles = [...document.querySelectorAll('.shot[data-shot]')];

// split each label ("landing page · live") into its kind and its status, so phones can show
// just the status under the name, and mark the live ones
tiles.forEach((t) => {
  const tab = t.querySelector('.shot-tab');
  const [kind, status] = tab.textContent.split('·').map((s) => s.trim());
  if (status) {
    const k = document.createElement('span');
    k.className = 'tab-kind';
    k.textContent = `${kind} · `;
    const s = document.createElement('span');
    s.className = 'tab-status';
    s.textContent = status;
    tab.replaceChildren(k, s);
  }
  t.classList.toggle('is-live', /\blive\b/i.test(status || ''));
  // the status again, under the name: phones show it there (see .shot-status)
  const line = document.createElement('span');
  line.className = 'shot-status';
  line.textContent = status || kind;
  t.querySelector('.shot-name').after(line);
});

if (caseEl && tiles.length) {
  const $ = (s) => caseEl.querySelector(s);
  const sheet = $('.case-sheet');
  const paper = $('.case-paper');
  const player = $('.case-player');
  const page = $('.screen-page');
  const pageImg = $('.screen-img');
  const video = $('.screen-video');
  const recLabel = $('.screen-rec-label');
  const toggle = $('.player-toggle');
  const strip = $('.shot-strip');
  const shotsBox = $('.case-shots');
  let current = -1;
  let opener = null;
  let closeTimer = 0;
  let curPage = '';
  let hasVideo = false;
  const wrap = (i) => (i + tiles.length) % tiles.length;

  // the phones: each one scrolls the real page inside it
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const placePhones = () => caseEl.querySelectorAll('.phone').forEach((f) => {
    const sc = f.querySelector('.phone-scroll');
    sc.scrollTop = +f.dataset.start * (sc.clientWidth / 375);
    sc.dispatchEvent(new Event('scroll'));
  });
  // keep each phone at the same spot in its page when the window changes size
  addEventListener('resize', () => {
    if (caseEl.hidden) return;
    caseEl.querySelectorAll('.phone').forEach((f) => {
      const sc = f.querySelector('.phone-scroll');
      sc.scrollTop = (+f.style.getPropertyValue('--sp') || 0) * (sc.scrollHeight - sc.clientHeight);
    });
  });
  // scrolling inside a phone, slowed down: the page in there is shown at about half size,
  // so a normal wheel step would race through it
  const WHEEL_PACE = 0.3;
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const phoneMotion = new WeakMap();
  const steer = (f, sc) => {
    let raf = 0;
    let chasing = false;
    let target = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; chasing = false; };
    // the wheel sets where to go; the screen eases there a little each frame
    const chase = () => {
      const d = target - sc.scrollTop;
      if (Math.abs(d) < 1) { sc.scrollTop = target; stop(); return; }
      const before = sc.scrollTop;
      sc.scrollTop += Math.sign(d) * Math.max(1, Math.abs(d) * 0.09);
      if (sc.scrollTop === before) { stop(); return; }   // can't go further (page still loading)
      raf = requestAnimationFrame(chase);
    };
    sc.addEventListener('wheel', (e) => {
      if (!f.classList.contains('is-live') || e.ctrlKey) return;   // ctrl + wheel is the browser's zoom
      e.preventDefault();
      if (!chasing) { stop(); target = sc.scrollTop; }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? sc.clientHeight : 1;
      const max = sc.scrollHeight - sc.clientHeight;
      target = Math.max(0, Math.min(max, target + e.deltaY * unit * WHEEL_PACE));
      if (!chasing) { chasing = true; raf = requestAnimationFrame(chase); }
    }, { passive: false });
    // a timed, eased glide to one spot
    const glide = (to, ms) => {
      stop();
      const from = sc.scrollTop;
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        sc.scrollTop = from + (to - from) * easeInOut(t);
        raf = t < 1 ? requestAnimationFrame(step) : 0;
      };
      raf = requestAnimationFrame(step);
    };
    phoneMotion.set(f, { glide });
  };

  // a small, slow scroll down and back, so it's clear the screens move
  const nudgePhones = (box) => {
    if (calm.matches) return;
    box.querySelectorAll('.phone').forEach((f, k) => {
      const sc = f.querySelector('.phone-scroll');
      const m = phoneMotion.get(f);
      const home = () => +f.dataset.start * (sc.clientWidth / 375);
      setTimeout(() => {
        if (f.classList.contains('is-live')) return;     // already in someone's hands
        m.glide(home() + 160, 2000);
        setTimeout(() => { if (!f.classList.contains('is-live')) m.glide(home(), 2000); }, 2000 + 600);
      }, 700 + k * 250);
    });
  };

  // the page in the player (and in each design -> live window) is slid with a transform, which the
  // graphics card does: --travel is how far, from its top to where its bottom meets the frame's
  const travel = (img, box, after) => {
    const set = () => {
      img.style.setProperty('--travel', `${Math.max(0, img.offsetHeight - box.clientHeight).toFixed(1)}px`);
      if (after) after();
    };
    img.addEventListener('load', set);
    new ResizeObserver(set).observe(box);
    new ResizeObserver(set).observe(img);
    set();
  };
  let rebuildRec = () => {};
  travel(pageImg, page, () => rebuildRec());
  // a phone-sized screen
  const narrow = matchMedia('(max-width: 640px)');

  // the "recording": rests on the first screen, eases in, scrolls at an easy, even pace,
  // rests at the bottom, then rewinds. The timing comes from the page's own length.
  const recKeys = document.head.appendChild(document.createElement('style'));
  const REC = { rest: 2.6, ramp: 2.4, perScreen: 2.7, end: 1.8, back: 1.8, min: 12 };   // seconds: an unhurried pace
  const VIDEO_PACE = 1;             // play at the file's own speed: the banner clips are slowed down smoothly in the files
  const pace = (ratio, aspect) => {
    const screens = Math.max(0, ratio * aspect - 1);                // page left below the first screen
    const run = Math.max(REC.min, screens * REC.perScreen + REC.ramp);
    const speed = screens / (run - REC.ramp);                        // screens a second while cruising
    const eased = screens ? ((speed * REC.ramp) / 2 / screens) * 100 : 0;   // % covered by each ease
    const total = REC.rest + run + REC.end + REC.back;
    const at = (s) => `${((s / total) * 100).toFixed(2)}%`;
    // the distance goes in as plain pixels, so the browser can always run it on the graphics card;
    // it's rewritten whenever the page image or the player changes size
    let built = -1;
    rebuildRec = () => {
      const T = Math.max(0, pageImg.offsetHeight - page.clientHeight);
      if (Math.abs(T - built) < 0.5) return;
      built = T;
      const y = (v) => `transform:translate3d(0, ${(-(v / 100) * T).toFixed(2)}px, 0)`;
      recKeys.textContent = `@keyframes recScroll{
        0%{${y(0)};animation-timing-function:linear}
        ${at(REC.rest)}{${y(0)};animation-timing-function:cubic-bezier(.333,0,.667,.333)}
        ${at(REC.rest + REC.ramp)}{${y(eased)};animation-timing-function:linear}
        ${at(REC.rest + run - REC.ramp)}{${y(100 - eased)};animation-timing-function:cubic-bezier(.333,.667,.667,1)}
        ${at(REC.rest + run)}{${y(100)};animation-timing-function:linear}
        ${at(REC.rest + run + REC.end)}{${y(100)};animation-timing-function:cubic-bezier(.65,0,.35,1)}
        100%{${y(0)}}
      }`;
    };
    rebuildRec();
    player.style.setProperty('--rec-keys', 'recScroll');
    player.style.setProperty('--rec', `${total.toFixed(2)}s`);
  };
  let recFor = '';
  const timeRec = (src, isApp) => {
    recFor = src;
    const im = new Image();
    im.onload = () => {
      if (recFor === src && im.naturalWidth) pace(im.naturalHeight / im.naturalWidth, isApp ? 9 / 18.5 : 16 / 10);
    };
    im.src = src;
  };

  const flowSeen = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting || e.target.classList.contains('is-in')) return;
      e.target.classList.add('is-in');
      if (e.target.classList.contains('case-mobile')) nudgePhones(e.target);
    });
  }, { root: paper, threshold: 0.35 });

  const info = (i) => {
    const tile = tiles[wrap(i)];
    const key = tile.dataset.shot;
    return {
      key,
      ...PROJECTS[key],
      name: tile.querySelector('.shot-name').textContent.trim(),
      desc: tile.querySelector('.shot-desc').textContent.trim(),
      type: tile.querySelector('.shot-tab').textContent.trim(),
      page: PROJECTS[key]?.page || `assets/work/${key}-page.svg`,
    };
  };

  const setPaused = (paused) => {
    player.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Play recording' : 'Pause recording');
    if (hasVideo && !video.hidden) paused ? video.pause() : video.play().catch(() => {});
  };

  const playRecording = () => {
    player.classList.remove('is-still');
    strip.querySelectorAll('.still').forEach((b) => b.classList.remove('is-on'));
    recLabel.textContent = 'rec';
    video.hidden = !hasVideo;
    page.hidden = hasVideo;
    if (hasVideo) { video.currentTime = 0; video.playbackRate = VIDEO_PACE; }
    $('.player-fill').style.transform = '';
    if (pageImg.getAttribute('src') !== curPage) pageImg.src = curPage;
    // restart both bars from the top
    pageImg.style.animation = 'none';
    $('.player-fill').style.animation = 'none';
    void pageImg.offsetWidth;
    pageImg.style.animation = '';
    $('.player-fill').style.animation = '';
    setPaused(false);
  };

  // with a real video, the progress bar follows the video itself
  video.addEventListener('timeupdate', () => {
    if (!hasVideo || !video.duration || player.classList.contains('is-still')) return;
    $('.player-fill').style.transform = `scaleX(${(video.currentTime / video.duration).toFixed(3)})`;
  });


  const fill = (i) => {
    current = wrap(i);
    const p = info(current);
    // the backdrop takes the project's own brand colour
    if (p.brand) caseEl.style.setProperty('--case-bg', p.brand); else caseEl.style.removeProperty('--case-bg');
    const isApp = !!p.mobile;

    $('.case-type').textContent = p.type;
    $('.case-year').textContent = p.year || '';
    $('.case-dot').hidden = !p.year;
    $('.case-title').textContent = p.name;
    $('.case-desc').textContent = p.desc;
    $('.device-url').textContent = p.url || '';
    [['.m-role', p.role], ['.m-tools', p.tools], ['.m-time', p.time]].forEach(([sel, val]) => {
      const dd = $(sel);
      dd.textContent = val || '';
      dd.parentElement.hidden = !val;
    });

    // the written case study, when there is one
    const story = $('.case-story');
    story.replaceChildren(...(p.story || []).map(([title, body]) => {
      const block = document.createElement('div');
      block.className = 'story-block';
      const h = document.createElement('h3');
      h.textContent = title;
      block.append(h);
      if (Array.isArray(body)) {
        const ul = document.createElement('ul');
        body.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
        block.append(ul);
      } else {
        const para = document.createElement('p');
        para.textContent = body;
        block.append(para);
      }
      return block;
    }));
    story.hidden = !(p.story && p.story.length);

    // the working process: same steps for every project, drawn in when it scrolls into view
    const flow = $('.case-flow');
    flow.hidden = !!p.noFlow;
    flow.classList.remove('is-in');
    flowSeen.unobserve(flow);
    if (!flow.hidden) flowSeen.observe(flow);

    // design → live, side by side
    const proc = $('.case-process');
    const row = proc.querySelector('.process-row');
    const steps = p.process || [];
    row.replaceChildren(...steps.flatMap(([label, img, cap], k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'proc';
      b.setAttribute('aria-label', `Play the ${label}`);
      b.innerHTML = '<span class="proc-frame"><img class="proc-img" alt="" decoding="async" /></span><span class="proc-label"></span><span class="proc-cap"></span>';
      const pi = b.querySelector('.proc-img');
      pi.src = img;
      travel(pi, b.querySelector('.proc-frame'));
      b.querySelector('.proc-label').textContent = label;
      b.querySelector('.proc-cap').textContent = cap;
      b.addEventListener('click', () => {
        row.querySelectorAll('.proc').forEach((x) => x.classList.toggle('is-on', x === b));
        hasVideo = false;
        player.classList.remove('is-video');
        player.classList.toggle('is-app', isApp);     // these are full-size pages
        curPage = img;
        timeRec(img, isApp);
        playRecording();
        recLabel.textContent = label;
        player.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      if (k === 0) return [b];
      const arrow = document.createElement('span');
      arrow.className = 'proc-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.innerHTML = '<svg viewBox="0 0 60 30" fill="none"><path d="M3 17c14-6 30-7 50-2M44 7l10 8-11 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      return [arrow, b];
    }));
    proc.hidden = steps.length < 2;      // one image on its own would only repeat the player above

    // the same design on a phone: scroll inside each one
    const mob = $('.case-mobile');
    const ph = p.phone;
    // one phone is enough: the whole mobile page, from the top
    mob.querySelector('.phone-row').replaceChildren(...(ph ? [['the full mobile page', 0]] : []).map(([cap, y], k) => {
      const f = document.createElement('figure');
      f.className = 'phone';
      f.style.setProperty('--p', k);
      f.dataset.start = y;
      f.innerHTML = '<span class="phone-body"><span class="phone-screen">'
        + '<span class="phone-scroll" tabindex="0"><img alt="" loading="lazy" decoding="async" /></span>'
        + '<span class="phone-thumb" aria-hidden="true"></span></span></span><figcaption></figcaption>';
      const im = f.querySelector('img');
      im.width = 375;
      im.height = ph.h;                 // so the page has its full height before it loads
      im.src = ph.page;
      im.alt = `${p.name} on a phone, from the ${cap}`;
      f.querySelector('figcaption').textContent = cap;
      const sc = f.querySelector('.phone-scroll');
      sc.setAttribute('aria-label', `${p.name} on a phone: scroll to explore`);
      steer(f, sc);
      sc.addEventListener('scroll', () => {
        const max = sc.scrollHeight - sc.clientHeight;
        f.style.setProperty('--sp', max > 0 ? (sc.scrollTop / max).toFixed(4) : 0);
      }, { passive: true });
      // a mouse wheel only scrolls the phone once you rest on it, so the page never gets stuck;
      // on touch, tap a phone first
      let rest = 0;
      const live = (on) => f.classList.toggle('is-live', on);
      f.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') rest = setTimeout(() => live(true), 250); });
      f.addEventListener('pointerleave', (e) => { clearTimeout(rest); if (e.pointerType === 'mouse' && document.activeElement !== sc) live(false); });
      f.addEventListener('click', () => live(true));
      sc.addEventListener('focus', () => live(true));
      sc.addEventListener('blur', () => live(f.matches(':hover')));
      return f;
    }));
    mob.hidden = !ph;
    mob.classList.remove('is-in');
    flowSeen.unobserve(mob);
    if (!mob.hidden) flowSeen.observe(mob);
    if (!caseEl.hidden) placePhones();     // on open, this runs once the file is showing
    $('.case-note').textContent = p.note || '';

    const fig = $('.case-figma');
    fig.hidden = !p.figma;
    if (p.figma) fig.href = p.figma;

    const visit = $('.case-visit');
    const live = p.live || (p.url && /\./.test(p.url) && !/\s/.test(p.url) ? `https://${p.url}` : '');
    visit.hidden = !live;
    if (live) visit.href = live;
    visit.firstChild.textContent = `${p.liveLabel || 'visit live site'} `;

    // on a phone, a project can show its mobile page in a phone, rather than the full-size page shrunk
    const phoneRec = !!(p.mobileRec && p.phone && narrow.matches);
    player.classList.toggle('is-app', isApp || phoneRec);
    shotsBox.classList.toggle('is-app', isApp);

    // a poster opens large in place of the screen recording
    const isPoster = !!p.poster;
    const posterImg = $('.case-poster');
    player.classList.toggle('is-poster', isPoster);
    caseEl.classList.toggle('is-poster', isPoster);    // poster layout: image left, info beside it
    if (isPoster) {
      posterImg.src = p.poster;
      posterImg.alt = `${p.name} poster`;
    } else {
      posterImg.removeAttribute('src');
      posterImg.alt = '';
    }
    shotsBox.hidden = !(p.shots && p.shots.length);

    curPage = phoneRec ? p.phone.page : p.page;
    hasVideo = !!p.video;
    if (hasVideo) video.src = p.video;
    else { video.removeAttribute('src'); video.load(); }   // stops the last project's video playing unseen
    video.defaultPlaybackRate = VIDEO_PACE;    // a new video starts at this speed
    video.playbackRate = VIDEO_PACE;
    player.classList.toggle('is-video', hasVideo);
    player.style.setProperty('--rec', `${p.recSeconds || 14}s`);   // until the page image says how long it is
    timeRec(curPage, isApp || phoneRec);
    $('.player-label').textContent = p.recLabel || 'screen recording';

    // screenshots stay where they are: pointing at one makes it a little bigger (no jump up to the player)
    strip.replaceChildren(...(p.shots || []).map(([cap, pos, img]) => {
      const f = document.createElement('figure');
      f.className = 'still';
      f.innerHTML = '<span class="still-img" role="img"></span><figcaption class="still-cap"></figcaption>';
      const im = f.firstChild;
      im.style.backgroundImage = `url("${img || p.page}")`;
      im.style.backgroundPosition = `50% ${pos}%`;
      im.setAttribute('aria-label', `${p.name}: ${cap}`);
      f.lastChild.textContent = cap;
      return f;
    }));

    $('.case-prev-name').textContent = info(current - 1).name;
    $('.case-next-name').textContent = info(current + 1).name;
    paper.scrollTop = 0;
    playRecording();
    if (isPoster) setPaused(true);     // nothing to play behind a poster
  };

  // turning a phone round (or resizing a window) past phone size: show that project's other page
  narrow.addEventListener('change', () => {
    if (!caseEl.hidden && info(current).mobileRec) fill(current);
  });

  const open = (i, from) => {
    clearTimeout(closeTimer);
    opener = from || document.activeElement;
    fill(i);
    caseEl.hidden = false;
    paper.scrollTop = 0;     // again now it's visible: fill() ran while hidden, where scrolling is ignored
    placePhones();
    document.body.classList.add('case-lock');
    requestAnimationFrame(() => requestAnimationFrame(() => caseEl.classList.add('is-open')));
    $('.case-close').focus({ preventScroll: true });
  };

  const close = () => {
    if (caseEl.hidden) return;
    caseEl.classList.remove('is-open');
    video.pause();
    document.body.classList.remove('case-lock');
    closeTimer = setTimeout(() => { caseEl.hidden = true; }, 420);
    if (opener) opener.focus({ preventScroll: true });
  };

  tiles.forEach((tile, i) => tile.addEventListener('click', (e) => { e.preventDefault(); open(i, tile); }));
  caseEl.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  toggle.addEventListener('click', () =>
    player.classList.contains('is-still') ? playRecording() : setPaused(!player.classList.contains('is-paused')));
  $('.case-prev').addEventListener('click', () => fill(current - 1));
  $('.case-next').addEventListener('click', () => fill(current + 1));

  // keep the keyboard inside the file while it is open
  document.addEventListener('keydown', (e) => {
    if (caseEl.hidden) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button, a[href]')].filter((el) => !el.hidden && el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}

/* ---------- experience, education + connect: drawn in as they scroll into view ---------- */
const reveals = [...document.querySelectorAll('.exp, .skills, .connect')];
if (reveals.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.18 });
  reveals.forEach((el) => { el.classList.add('is-ready'); io.observe(el); });
}

/* ---------- tools: little stars, a magnetic pull, and tap to pick on phones ---------- */
const STAR = '<svg viewBox="0 0 40 40"><use href="#star" fill="currentColor"/></svg>';
const makeSparks = () => {
  const s = document.createElement('span');
  s.className = 'sparks';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = [1, 2, 3, 4].map((n) => `<span class="spark sp${n}">${STAR}</span>`).join('');
  return s;
};

const toolTiles = [...document.querySelectorAll('.tool')];
toolTiles.forEach((tool) => {
  const box = tool.querySelector('.tool-box');
  if (!box) return;
  box.append(makeSparks());

  // the tile leans a few pixels toward the cursor
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = box.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 12;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 12;
    box.style.setProperty('--mx', `${x.toFixed(1)}px`);
    box.style.setProperty('--my', `${y.toFixed(1)}px`);
  });
  box.addEventListener('pointerleave', () => {
    box.style.removeProperty('--mx');
    box.style.removeProperty('--my');
  });

  // a tap picks one (and puts the last one down)
  tool.addEventListener('click', () => {
    const on = !tool.classList.contains('is-on');
    toolTiles.forEach((t) => t.classList.remove('is-on'));
    tool.classList.toggle('is-on', on);
  });
});

/* ---------- connect: copy the email ---------- */
const copyBtn = document.querySelector('.mail-copy');
if (copyBtn) {
  const toast = document.querySelector('.mail-toast');
  const label = copyBtn.querySelector('.mail-copy-label');
  let t = 0;
  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    let ok = false;
    try { await navigator.clipboard.writeText(email); ok = true; } catch (_) {}
    clearTimeout(t);
    copyBtn.classList.remove('is-copied');
    void copyBtn.offsetWidth;
    copyBtn.classList.add('is-copied');
    label.textContent = ok ? 'copied!' : 'copy';
    if (toast) {
      toast.textContent = ok ? 'copied — talk soon!' : `couldn’t copy, it’s ${email}`;
      toast.classList.add('is-on');
    }
    t = setTimeout(() => {
      copyBtn.classList.remove('is-copied');
      label.textContent = 'copy';
      toast?.classList.remove('is-on');
    }, 2200);
  });
}

/* ---------- stats: the line glides along the wave, and speeds up as you scroll ---------- */
const statsWave = document.querySelector('.stats-wave');
if (statsWave) {
  const path = statsWave.querySelector('#stats-path');
  const tp = statsWave.querySelector('textPath');
  const run = statsWave.querySelector('.stats-run');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const start = () => {
    const runLen = run.getComputedTextLength();
    if (!runLen) return;
    // enough copies to always cover the whole wave
    const copies = Math.ceil(path.getTotalLength() / runLen) + 1;
    for (let i = 0; i < copies; i++) tp.append(run.cloneNode(true));
    if (still) return;

    let offset = 0;
    let y = scrollY;         // kept up to date by the scroll event: reading scrollY inside the frame
    let lastY = y;           // would make the browser lay the whole page out early, every frame
    let push = 0;            // extra speed from scrolling
    let slow = 1;            // eases down while hovered
    let visible = false;
    let running = false;     // the loop only runs while the ribbon is on screen

    const tick = () => {
      if (!visible) { running = false; return; }
      if (document.body.classList.contains('case-lock')) { requestAnimationFrame(tick); return; }   // hidden behind a case study
      const dy = y - lastY;
      lastY = y;
      push += (Math.max(-40, Math.min(40, dy)) * 0.35 - push) * 0.12;
      offset -= 0.55 * slow + push;
      if (offset <= -runLen) offset += runLen;
      if (offset > 0) offset -= runLen;
      tp.setAttribute('startOffset', offset.toFixed(1));
      requestAnimationFrame(tick);
    };
    addEventListener('scroll', () => { y = scrollY; }, { passive: true });
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !running) { running = true; lastY = y = scrollY; push = 0; requestAnimationFrame(tick); }
    }).observe(statsWave);
    statsWave.addEventListener('pointerenter', () => { slow = 0.25; });
    statsWave.addEventListener('pointerleave', () => { slow = 1; });
  };

  (document.fonts?.ready || Promise.resolve()).then(start);
}


/* ---------- the cursor trail: a soft red thread that streams behind the pointer ----------
   It appears only while the pointer moves, and gathers back into it and fades away when the
   pointer stops, so nothing hangs around. The normal arrow stays, so pointing stays exact.
   Only for a mouse or trackpad; touch screens and "reduce motion" don't get it. */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!fine.matches || calmMotion.matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'thread-cursor';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const red = getComputedStyle(document.documentElement).getPropertyValue('--red').trim() || '#E2503C';

  const N = 30;           // points along the thread
  const FOLLOW = 0.32;    // how quickly each point glides after the one ahead (per 60fps frame)
  const RIPPLE = 2.4;     // how far the soft ripple moves the thread sideways, px
  const STOP_MS = 110;    // after this long without moving, the thread fades away
  const pts = Array.from({ length: N }, () => ({ x: 0, y: 0 }));

  let mx = 0;
  let my = 0;
  let started = false;
  let lastMove = 0;
  let last = 0;
  let alpha = 0;
  let raf = 0;
  let dpr = 1;

  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };

  const draw = (now, length) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (alpha < 0.01 || length < 1) return;
    // a soft ripple across the thread, stronger towards its loose end and on longer trails
    const reach = Math.min(1, length / 120);
    const xs = [];
    const ys = [];
    for (let i = 0; i < N; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(N - 1, i + 1)];
      let nx = -(b.y - a.y);
      let ny = b.x - a.x;
      const nl = Math.hypot(nx, ny);
      // where points are still bunched together there's no clear direction, so no ripple there
      const spread = Math.min(1, nl / 6);
      nx /= nl || 1;
      ny /= nl || 1;
      const off = Math.sin(now * 0.005 - i * 0.45) * RIPPLE * (i / N) * reach * spread;
      xs.push(pts[i].x + nx * off);
      ys.push(pts[i].y + ny * off);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = red;
    const show = alpha * Math.min(1, length / 30);
    let sx = xs[0];
    let sy = ys[0];
    for (let i = 1; i < N - 1; i++) {
      const ex = (xs[i] + xs[i + 1]) / 2;
      const ey = (ys[i] + ys[i + 1]) / 2;
      const t = i / N;
      ctx.globalAlpha = show * (1 - t * 0.92);
      ctx.lineWidth = 2.2 - t * 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(xs[i], ys[i], ex, ey);
      ctx.stroke();
      sx = ex;
      sy = ey;
    }
    ctx.globalAlpha = 1;
  };

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(3, Math.max(0.25, (now - (last || now - 16.7)) / 16.7));
    last = now;
    const k = 1 - Math.pow(1 - FOLLOW, dt);       // the same glide at any frame rate
    pts[0].x = mx;
    pts[0].y = my;
    let length = 0;
    for (let i = 1; i < N; i++) {
      const p = pts[i];
      const q = pts[i - 1];
      p.x += (q.x - p.x) * k;
      p.y += (q.y - p.y) * k;
      length += Math.hypot(q.x - p.x, q.y - p.y);
    }
    const moving = now - lastMove < STOP_MS;
    alpha += ((moving ? 1 : 0) - alpha) * (1 - Math.pow(1 - (moving ? 0.25 : 0.12), dt));
    draw(now, length);
    if (length > 0.6 || alpha > 0.01) raf = requestAnimationFrame(tick);
    else { last = 0; draw(now, 0); }
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    mx = e.clientX;
    my = e.clientY;
    lastMove = performance.now();
    if (!started) {
      started = true;
      pts.forEach((p) => { p.x = mx; p.y = my; });
    }
    wake();
  }, { passive: true });
  const hide = () => {
    alpha = 0;
    pts.forEach((p) => { p.x = mx; p.y = my; });
    draw(0, 0);
  };
  document.documentElement.addEventListener('mouseleave', hide);
  addEventListener('blur', hide);
  addEventListener('resize', size);
  size();
})();


/* ---------- the fish bowl on the experience card falls all the way down past the card and smashes
   just below it. how far that is depends on how tall the card is, so it's measured here: --fall (in the
   drawing's units) is the way down, --card-h the card itself, which the bowl falls behind ---------- */
(() => {
  const card = document.querySelector('.exp-card');
  const cat = card && card.querySelector('.bowl-cat');
  if (!cat) return;
  const measure = () => {
    const s = cat.offsetWidth / 160;                          // drawing units -> px
    const h = card.offsetHeight - card.clientTop;             // from the top edge she sits on to the bottom
    if (!s) return;
    cat.style.setProperty('--card-h', `${h.toFixed(0)}px`);
    cat.style.setProperty('--fall', `${((h + 12) / s).toFixed(1)}px`);   // landing just below the card
  };
  measure();
  new ResizeObserver(measure).observe(card);
})();

/* ---------- the cat on the footer line: the email hangs a little crooked. when the footer comes into
   view a cat springs up from behind the line under it, pushes it straight with her paws, drops back onto
   the line and sits looking up at it. scroll away and it all resets, so she does it again next time ---------- */
(() => {
  const foot = document.querySelector('.foot');
  const cat = document.querySelector('.foot-cat');
  const mail = document.querySelector('.mail-link');
  if (!foot || !cat || !mail) return;
  const k = () => parseFloat(getComputedStyle(cat).getPropertyValue('--k')) || 1;
  // her near paw when she stands with her arms up: from her box's left edge, and up from the line
  // (in drawing units, see styles-old.css)
  const PAW_X = 31 + 79.8;
  const PAW_UP = 127;
  // her paw under the first letter of the address, where it hangs lowest. that keeps all of her just to
  // the left of the links below it, so on the way up she never crosses them (and her tail stays on the page)
  const link = foot.parentElement.querySelector('.socials a');
  const place = () => {
    cat.style.removeProperty('--k');
    const home = foot.getBoundingClientRect().left + cat.offsetLeft;
    let paw = mail.getBoundingClientRect().left + 2;
    if (link) paw = Math.min(paw, link.getBoundingClientRect().left - 5);   // and her arm clear of the first link
    // on a narrow phone there isn't room for all of her (tail to paw is 72.8 units) left of the links,
    // so she's drawn a little smaller rather than poking into them or off the page
    let kk = k();
    const fit = (paw + 2) / 72.8;
    if (fit < kk) {
      kk = Math.max(0.5, fit);
      cat.style.setProperty('--k', kk.toFixed(3));
    }
    const x = Math.max(-2 - 38 * kk - home, paw - PAW_X * kk - home);
    cat.style.setProperty('--cat-x', `${x.toFixed(0)}px`);
  };
  const hello = mail.closest('.hello');
  place();
  addEventListener('resize', place);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mail.classList.add('is-straight');
    cat.classList.add('is-sat');
    return;
  }
  // the spring takes 3s (styles-old.css): her paws catch the address about .45s in, she pats it and holds
  // it, and lands back on the line at 2.7s
  const PUSH = 430;
  const LAND = 2700;
  let timers = [];
  let done = false;
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const reset = () => {
    timers.forEach(clearTimeout);
    timers = [];
    cat.classList.remove('is-up', 'is-sat');
    mail.classList.remove('is-straight');
    done = false;
  };
  const pop = () => {
    if (done) return;
    done = true;
    // the words above are still sliding into place: wait for them, so she aims for where the address ends up
    if (hello && hello.getAnimations().some((a) => a.playState === 'running')) { done = false; later(120, pop); return; }
    place();
    // how high she has to spring for her paw to end up just under the address once it's straight (the
    // row it sits in never tilts), so on the way up she catches its low end and pushes it into place
    // (if the words are still sliding up into place, it's measured from where they'll end up)
    const t = hello ? getComputedStyle(hello).transform : 'none';
    const slide = t && t !== 'none' ? new DOMMatrixReadOnly(t).m42 : 0;
    const gap = cat.getBoundingClientRect().bottom - (mail.parentElement.getBoundingClientRect().bottom - slide);
    cat.style.setProperty('--hop', `${Math.min(140, Math.max(2, gap - PAW_UP * k() + 2)).toFixed(0)}px`);
    cat.classList.add('is-up');
    later(PUSH, () => mail.classList.add('is-straight'));    // got it
    later(LAND, () => cat.classList.add('is-sat'));
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && e.intersectionRatio >= 0.5) pop();
    else if (!e.isIntersecting) reset();
  }, { threshold: [0, 0.5] }).observe(foot);
})();

/* ---------- the cat asleep on the about notebook: bring the cursor near her and she wakes up and
   watches it, her head and eyes following it around. leave her be and she drops back off to sleep ---------- */
(() => {
  const cat = document.querySelector('.nap-cat');
  const svg = cat && cat.querySelector('.nap-svg');
  if (!svg || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const NEAR = 240;            // px: how close the cursor has to come to wake her
  const DOZE = 1200;           // ms after it goes away before she's asleep again
  const clamp = (v, a) => Math.max(-a, Math.min(a, v));
  let x = -1e4, y = -1e4, raf = 0, dozeT = 0;
  const sleep = () => {
    dozeT = 0;
    cat.classList.remove('is-awake');
    ['--lr', '--ly', '--fx', '--fy', '--px', '--py'].forEach((p) => cat.style.removeProperty(p));
  };
  const doze = () => { if (cat.classList.contains('is-awake') && !dozeT) dozeT = setTimeout(sleep, DOZE); };
  const look = () => {
    raf = 0;
    // the middle of her face (93, 43 in the 120 x 84 drawing)
    const r = svg.getBoundingClientRect();
    const dx = x - (r.left + r.width * 93 / 120);
    const dy = y - (r.top + r.height * 43 / 84);
    const dist = Math.hypot(dx, dy);
    if (dist > NEAR) { doze(); return; }
    clearTimeout(dozeT);
    dozeT = 0;
    cat.classList.add('is-awake');
    const ux = dx / Math.max(dist, 1), uy = dy / Math.max(dist, 1);
    const reach = Math.min(1, dist / 50);      // right on top of her she doesn't swing round so far
    cat.style.setProperty('--lr', `${clamp(dx / 8, 22).toFixed(1)}deg`);           // her head tips after it
    cat.style.setProperty('--ly', `${(uy < 0 ? -3 : -1.2).toFixed(1)}px`);        // and lifts to look up
    cat.style.setProperty('--fx', `${(ux * 3 * reach).toFixed(2)}px`);             // her face turns to it
    cat.style.setProperty('--fy', `${(uy * 2.2 * reach).toFixed(2)}px`);
    cat.style.setProperty('--px', `${(ux * 1.3 * reach).toFixed(2)}px`);           // and her eyes follow it
    cat.style.setProperty('--py', `${(uy * 1.1 * reach).toFixed(2)}px`);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(look); };
  addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; queue(); }, { passive: true });
  addEventListener('scroll', queue, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { x = y = -1e4; doze(); });
})();

/* ---------- phones: the hamburger opens the menu card; tapping a link, tapping anywhere else or
   pressing Escape closes it ---------- */
(() => {
  const head = document.querySelector('.site-head');
  const btn = head && head.querySelector('.menu-toggle');
  if (!btn) return;
  const set = (open) => {
    head.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  btn.addEventListener('click', () => set(!head.classList.contains('is-open')));
  head.querySelectorAll('.tab').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('click', (e) => { if (!head.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && head.classList.contains('is-open')) { set(false); btn.focus(); }
  });
  matchMedia('(min-width: 601px)').addEventListener('change', (e) => { if (e.matches) set(false); });
})();

/* ---------- only what's on screen moves. The cats, the fish bowl, the sparkles and the floating tools
   loop forever, and most are SVG drawings the browser redraws on the main thread every frame. A part of
   the page scrolled well out of view is marked .is-away, and its loops pause (styles-old.css), as does
   everything behind an open case study, so a phone only works on what you can see ---------- */
(() => {
  const parts = document.querySelectorAll('.hero, .work, .exp, .skills, .connect');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle('is-away', !e.isIntersecting));
  }, { rootMargin: '150px 0px' });
  parts.forEach((p) => io.observe(p));
})();
