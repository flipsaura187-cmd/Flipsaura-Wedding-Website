/**
 * Comprehensive 38-District Bihar SEO Data Layer for Beplanr.
 * Covers all 38 official administrative districts of Bihar across 9 divisions
 * and all 15 wedding & event service categories with unique metadata,
 * regional context, FAQs, and JSON-LD generators.
 */

export const BIHAR_DISTRICTS = [
  // Patna Division (6)
  { slug: "patna", name: "Patna", hq: "Patna", division: "Patna", region: "Central Bihar", hubs: ["Boring Road", "Kankarbagh", "Bailey Road", "Danapur"], nearby: ["vaishali", "nalanda", "jehanabad", "bhojpur", "saran"], highlight: "Bihar's capital and largest wedding destination featuring luxury banquet lawns, 4-star hotels, and full-scale destination studios." },
  { slug: "nalanda", name: "Nalanda", hq: "Bihar Sharif", division: "Patna", region: "Magadh-Nalanda", hubs: ["Bihar Sharif", "Rajgir", "Hilsa"], nearby: ["patna", "nawada", "sheikhpura", "jehanabad", "gaya"], highlight: "Historic Rajgir resorts and Bihar Sharif marriage halls make Nalanda a popular choice for scenic destination and heritage weddings." },
  { slug: "bhojpur", name: "Bhojpur", hq: "Arrah", division: "Patna", region: "Shahabad", hubs: ["Arrah", "Piro", "Jagdishpur"], nearby: ["patna", "buxar", "rohtas", "arwal", "saran"], highlight: "Traditional Bhojpuri wedding hospitality in Arrah and surrounding towns with grand baraat processions and vibrant sangeet nights." },
  { slug: "buxar", name: "Buxar", hq: "Buxar", division: "Patna", region: "Shahabad", hubs: ["Buxar", "Dumraon", "Chausa"], nearby: ["bhojpur", "rohtas", "kaimur"], highlight: "Sacred Ganga-side wedding traditions and heritage Dumraon venues paired with verified regional caterers and decorators." },
  { slug: "rohtas", name: "Rohtas", hq: "Sasaram", division: "Patna", region: "Shahabad", hubs: ["Sasaram", "Dehri on Sone", "Bikramganj"], nearby: ["kaimur", "aurangabad", "bhojpur", "buxar", "arwal"], highlight: "Well-connected wedding venues along Sasaram and Dehri on Sone serving families across Shahabad and Kaimur." },
  { slug: "kaimur", name: "Kaimur", hq: "Bhabua", division: "Patna", region: "Shahabad", hubs: ["Bhabua", "Mohania", "Kudra"], nearby: ["rohtas", "buxar", "aurangabad"], highlight: "Growing wedding banquet and outdoor pandal celebrations across Bhabua and Mohania near the Grand Trunk corridor." },

  // Magadh Division (5)
  { slug: "gaya", name: "Gaya", hq: "Gaya", division: "Magadh", region: "Magadh", hubs: ["Gaya Town", "Bodh Gaya", "Sherghati"], nearby: ["nalanda", "nawada", "jehanabad", "aurangabad", "arwal"], highlight: "International-standard Bodh Gaya resorts and spiritual Magadh wedding venues ideal for multi-day destination celebrations." },
  { slug: "aurangabad", name: "Aurangabad", hq: "Aurangabad", division: "Magadh", region: "Magadh", hubs: ["Aurangabad", "Daudnagar", "Obra"], nearby: ["gaya", "rohtas", "arwal", "jehanabad"], highlight: "Spacious highway resorts and family-run banquet lawns across Aurangabad and Daudnagar with strong local vendor networks." },
  { slug: "nawada", name: "Nawada", hq: "Nawada", division: "Magadh", region: "Magadh", hubs: ["Nawada", "Hisua", "Rajauli"], nearby: ["gaya", "nalanda", "sheikhpura", "jamui"], highlight: "Festive Magadh wedding celebrations in Nawada and Hisua supported by experienced pandal decorators, caterers, and studios." },
  { slug: "jehanabad", name: "Jehanabad", hq: "Jehanabad", division: "Magadh", region: "Magadh", hubs: ["Jehanabad", "Makhdumpur", "Ghosi"], nearby: ["patna", "gaya", "nalanda", "arwal"], highlight: "Conveniently situated between Patna and Gaya with quick access to both local vendors and Patna's premium wedding teams." },
  { slug: "arwal", name: "Arwal", hq: "Arwal", division: "Magadh", region: "Magadh", hubs: ["Arwal", "Kurtha", "Karpi"], nearby: ["jehanabad", "patna", "bhojpur", "aurangabad", "rohtas"], highlight: "Intimate family-centered wedding celebrations along the Sone river belt with reliable home-setup and catering support." },

  // Tirhut Division (6)
  { slug: "muzaffarpur", name: "Muzaffarpur", hq: "Muzaffarpur", division: "Tirhut", region: "North Bihar", hubs: ["Mithanpura", "Kalyani", "Motijheel", "Aghoria Bazar"], nearby: ["vaishali", "samastipur", "darbhanga", "sitamarhi", "east-champaran", "saran"], highlight: "North Bihar's premier commercial hub offering grand marriage gardens, boutique bridal salons, and cinematic wedding studios." },
  { slug: "vaishali", name: "Vaishali", hq: "Hajipur", division: "Tirhut", region: "North Bihar", hubs: ["Hajipur", "Mahua", "Lalganj"], nearby: ["patna", "muzaffarpur", "saran", "samastipur"], highlight: "Directly connected to Patna via Mahatma Gandhi Setu, blending Hajipur banquet venues with capital-city wedding services." },
  { slug: "east-champaran", name: "East Champaran", hq: "Motihari", division: "Tirhut", region: "Champaran", hubs: ["Motihari", "Raxaul", "Chakia"], nearby: ["west-champaran", "muzaffarpur", "sitamarhi", "sheohar", "gopalganj"], highlight: "Vibrant Motihari and Raxaul weddings combining traditional Champaran hospitality with modern floral mandap themes." },
  { slug: "west-champaran", name: "West Champaran", hq: "Bettiah", division: "Tirhut", region: "Champaran", hubs: ["Bettiah", "Bagaha", "Narkatiaganj"], nearby: ["east-champaran", "gopalganj"], highlight: "Heritage Bettiah wedding venues and scenic Valmiki Nagar gateway celebrations served by regional event specialists." },
  { slug: "sitamarhi", name: "Sitamarhi", hq: "Sitamarhi", division: "Tirhut", region: "Mithilanchal", hubs: ["Sitamarhi", "Pupri", "Belsand"], nearby: ["sheohar", "muzaffarpur", "madhubani", "east-champaran", "darbhanga"], highlight: "Sacred Janaki-land wedding rituals infused with authentic Mithila decor, folk music, and traditional hospitality." },
  { slug: "sheohar", name: "Sheohar", hq: "Sheohar", division: "Tirhut", region: "North Bihar", hubs: ["Sheohar", "Piprahi", "Tariyani"], nearby: ["sitamarhi", "east-champaran", "muzaffarpur"], highlight: "Close-knit traditional weddings in Sheohar easily served by verified vendors from Sitamarhi and Muzaffarpur." },

  // Darbhanga Division (3)
  { slug: "darbhanga", name: "Darbhanga", hq: "Darbhanga", division: "Darbhanga", region: "Mithilanchal", hubs: ["Laheriasarai", "Donar", "Tower Chowk", "Benipur"], nearby: ["madhubani", "samastipur", "muzaffarpur", "sitamarhi", "saharsa"], highlight: "Cultural capital of Mithilanchal with royal heritage charm, grand marriage lawns in Laheriasarai, and authentic Maithil wedding traditions." },
  { slug: "madhubani", name: "Madhubani", hq: "Madhubani", division: "Darbhanga", region: "Mithilanchal", hubs: ["Madhubani", "Jhanjharpur", "Jainagar", "Benipatti"], nearby: ["darbhanga", "sitamarhi", "supaul"], highlight: "Renowned for Madhubani kohbar art, vibrant Maithil wedding rituals, and grand outdoor courtyard pandal setups." },
  { slug: "samastipur", name: "Samastipur", hq: "Samastipur", division: "Darbhanga", region: "Mithilanchal", hubs: ["Samastipur", "Rosera", "Dalsinghsarai", "Patori"], nearby: ["darbhanga", "muzaffarpur", "vaishali", "begusarai", "khagaria"], highlight: "Major North Bihar rail junction making Samastipur ideal for hosting outstation wedding guests with well-equipped banquet halls." },

  // Saran Division (3)
  { slug: "saran", name: "Saran", hq: "Chhapra", division: "Saran", region: "Saran", hubs: ["Chhapra", "Sonpur", "Marhaura"], nearby: ["siwan", "gopalganj", "vaishali", "patna", "bhojpur", "muzaffarpur"], highlight: "Lively Bhojpuri wedding festivities across Chhapra and Sonpur with grand baraat bands, floral tents, and banquet spaces." },
  { slug: "siwan", name: "Siwan", hq: "Siwan", division: "Saran", region: "Saran", hubs: ["Siwan", "Maharajganj", "Mairwa"], nearby: ["saran", "gopalganj"], highlight: "High-energy wedding celebrations in Siwan with sought-after bridal makeup artists, mehndi designers, and photography teams." },
  { slug: "gopalganj", name: "Gopalganj", hq: "Gopalganj", division: "Saran", region: "Saran", hubs: ["Gopalganj", "Mirganj", "Thawe"], nearby: ["siwan", "saran", "east-champaran", "west-champaran"], highlight: "Festive Thawe and Gopalganj weddings blending traditional rituals with modern banquet halls and DJ orchestras." },

  // Bhagalpur Division (2)
  { slug: "bhagalpur", name: "Bhagalpur", hq: "Bhagalpur", division: "Bhagalpur", region: "Anga", hubs: ["Tilkamanjhi", "Adampur", "Kahalgaon", "Naugachhia"], nearby: ["banka", "munger", "khagaria", "katihar", "madhepura", "purnia"], highlight: "Silk City of Bihar featuring elegant waterfront hotels, silk-inspired bridal styling, and full-service banquet venues." },
  { slug: "banka", name: "Banka", hq: "Banka", division: "Bhagalpur", region: "Anga", hubs: ["Banka", "Amarpur", "Katoria", "Bausi"], nearby: ["bhagalpur", "munger", "jamui"], highlight: "Scenic Anga region weddings near Mandar Hill and Banka town supported by trusted Bhagalpur and local wedding teams." },

  // Munger Division (6)
  { slug: "munger", name: "Munger", hq: "Munger", division: "Munger", region: "Anga-Munger", hubs: ["Munger", "Jamalpur", "Tarapur"], nearby: ["bhagalpur", "banka", "jamui", "lakhisarai", "begusarai", "khagaria"], highlight: "Historic Ganga-side fort city with established wedding hotels in Munger and Jamalpur plus verified local caterers." },
  { slug: "begusarai", name: "Begusarai", hq: "Begusarai", division: "Munger", region: "Central-East Bihar", hubs: ["Begusarai", "Barauni", "Teghra", "Bakhri"], nearby: ["samastipur", "khagaria", "munger", "lakhisarai", "patna"], highlight: "Thriving industrial and residential hub around Barauni and Begusarai with modern banquet halls and wedding photographers." },
  { slug: "khagaria", name: "Khagaria", hq: "Khagaria", division: "Munger", region: "Kosi-Munger", hubs: ["Khagaria", "Gogri", "Parbatta"], nearby: ["begusarai", "munger", "bhagalpur", "saharsa", "madhepura", "samastipur"], highlight: "Well-connected marriage venues and full home-setup pandal services serving families across Khagaria and Gogri." },
  { slug: "lakhisarai", name: "Lakhisarai", hq: "Lakhisarai", division: "Munger", region: "Munger", hubs: ["Lakhisarai", "Barahiya", "Surajgarha"], nearby: ["munger", "begusarai", "sheikhpura", "jamui", "patna"], highlight: "Growing wedding celebration center along the Kiul-Lakhisarai corridor with dependable catering and decor teams." },
  { slug: "sheikhpura", name: "Sheikhpura", hq: "Sheikhpura", division: "Munger", region: "Magadh-Munger", hubs: ["Sheikhpura", "Barbigha", "Ariari"], nearby: ["nalanda", "nawada", "lakhisarai", "jamui"], highlight: "Warm traditional family weddings across Sheikhpura and Barbigha backed by regional venues and planning specialists." },
  { slug: "jamui", name: "Jamui", hq: "Jamui", division: "Munger", region: "South-East Bihar", hubs: ["Jamui", "Jhajha", "Chakai", "Sikandra"], nearby: ["munger", "banka", "lakhisarai", "nawada", "sheikhpura"], highlight: "Scenic forested backdrop around Jhajha and Jamui hosting vibrant multi-day weddings with local and Bhagalpur-based vendors." },

  // Kosi Division (3)
  { slug: "saharsa", name: "Saharsa", hq: "Saharsa", division: "Kosi", region: "Kosi", hubs: ["Saharsa", "Simri Bakhtiarpur", "Mahishi"], nearby: ["madhepura", "supaul", "khagaria", "darbhanga"], highlight: "Central hub of the Kosi region offering spacious marriage lawns, live bands, and experienced wedding photographers." },
  { slug: "madhepura", name: "Madhepura", hq: "Madhepura", division: "Kosi", region: "Kosi", hubs: ["Madhepura", "Udakishunganj", "Murliganj"], nearby: ["saharsa", "supaul", "purnia", "araria", "khagaria", "bhagalpur"], highlight: "Festive Kosi wedding celebrations in Madhepura supported by reliable tent-house, catering, and bridal makeup services." },
  { slug: "supaul", name: "Supaul", hq: "Supaul", division: "Kosi", region: "Kosi-Mithila", hubs: ["Supaul", "Birpur", "Triveniganj", "Nirmali"], nearby: ["saharsa", "madhepura", "araria", "madhubani"], highlight: "Blend of Kosi and Mithila wedding customs across Supaul and Birpur with full-service pandal and guest stay arrangements." },

  // Purnia Division (4)
  { slug: "purnia", name: "Purnia", hq: "Purnia", division: "Purnia", region: "Seemanchal", hubs: ["Line Bazar", "Bhatta Bazar", "Kasba", "Banmankhi"], nearby: ["katihar", "araria", "kishanganj", "madhepura", "bhagalpur"], highlight: "Seemanchal's largest city offering grand banquet resorts, bridal studios, and full-scale wedding planning services." },
  { slug: "katihar", name: "Katihar", hq: "Katihar", division: "Purnia", region: "Seemanchal", hubs: ["Katihar", "Barsoi", "Manihari", "Korha"], nearby: ["purnia", "bhagalpur"], highlight: "Major eastern rail hub ideal for hosting multi-cultural weddings with spacious hotels, caterers, and decor specialists." },
  { slug: "araria", name: "Araria", hq: "Araria", division: "Purnia", region: "Seemanchal", hubs: ["Araria", "Forbesganj", "Jokihat"], nearby: ["purnia", "kishanganj", "supaul", "madhepura"], highlight: "Active wedding markets in Araria and Forbesganj with trusted pandal setups, floral decorators, and wedding transport." },
  { slug: "kishanganj", name: "Kishanganj", hq: "Kishanganj", division: "Purnia", region: "Seemanchal", hubs: ["Kishanganj", "Thakurganj", "Bahadurganj"], nearby: ["araria", "purnia"], highlight: "Picturesque tea-garden gateway of Bihar hosting elegant destination-style receptions and diverse cultural weddings." },
];

export const BIHAR_SEO_SERVICES = [
  {
    slug: "photographer-videographer",
    apiCategory: "photographer-videographer",
    name: "Wedding Photography & Videography",
    shortName: "Wedding Photographers",
    image: "/images/categories/photography.jpg",
    pricingUnit: "per package",
    keywords: ["wedding photographers", "candid wedding photography", "cinematic wedding videography", "pre-wedding shoot"],
    deliverables: ["Candid & traditional wedding photography", "4K cinematic wedding films & teasers", "Pre-wedding & Haldi/Sangeet coverage", "Drone aerials & luxury printed photo albums"],
  },
  {
    slug: "wedding-content-creator",
    apiCategory: "wedding-content-creator",
    name: "Wedding Content Creator",
    shortName: "Wedding Content Creators",
    image: "/images/categories/photography.jpg",
    useBrandedCard: true,
    pricingUnit: "per event",
    keywords: ["wedding content creator", "wedding reel maker", "behind the scenes wedding reels", "social media wedding creator"],
    deliverables: ["Same-day Instagram Reels & YouTube Shorts", "Raw vertical behind-the-scenes clips within 24 hours", "Trending transition reels for Haldi, Mehndi & Baraat", "Bride & groom story highlights ready to post"],
  },
  {
    slug: "mehndi-services",
    apiCategory: "mehndi-services",
    name: "Bridal Mehndi & Henna Artists",
    shortName: "Mehndi Artists",
    image: "/images/categories/mehndi.jpg",
    pricingUnit: "per person",
    keywords: ["bridal mehndi artists", "rajasthani mehndi", "arabic mehndi design", "home mehndi service"],
    deliverables: ["Intricate Rajasthani, Madhubani & bridal full-hand mehndi", "100% organic chemical-free henna cones for dark stain", "Guest & family mehndi artist teams for large functions", "Home visit bridal mehndi bookings across the district"],
  },
  {
    slug: "makeup-grooming",
    apiCategory: "makeup-grooming",
    name: "Bridal Makeup & Grooming",
    shortName: "Bridal Makeup Artists",
    image: "/images/categories/makeup-grooming.jpg",
    pricingUnit: "per session",
    keywords: ["bridal makeup artist", "HD bridal makeover", "airbrush wedding makeup", "party makeup salon"],
    deliverables: ["HD, Airbrush & waterproof bridal makeup packages", "Engagement, Haldi, Sangeet & Reception look changes", "Hairstyling, saree/lehenga draping & floral bun styling", "On-venue & studio makeup trials with authentic brands"],
  },
  {
    slug: "planning-decor",
    apiCategory: "planning-decor",
    name: "Wedding Planning & Decoration",
    shortName: "Wedding Planners & Decorators",
    image: "/images/categories/planning-decor.jpg",
    pricingUnit: "per event",
    keywords: ["wedding planners", "wedding decoration", "mandap decor", "stage floral decoration"],
    deliverables: ["End-to-end wedding planning, timeline & vendor coordination", "Custom floral mandap, varmala stage & entry gate decor", "Haldi, Mehndi & Sangeet theme styling", "Budget management and on-site hospitality execution"],
  },
  {
    slug: "venues",
    apiCategory: "venues",
    name: "Wedding Venues, Resorts & Banquet Halls",
    shortName: "Wedding Venues & Banquets",
    image: "/images/categories/venues.jpg",
    pricingUnit: "per day",
    keywords: ["wedding venues", "marriage halls", "banquet halls", "wedding lawns and resorts"],
    deliverables: ["AC banquet halls, open-air marriage lawns & resorts", "Verified guest seating & floating capacity specs", "Veg & non-veg per-plate menus or venue-only rentals", "Guest parking, bridal rooms & power backup"],
  },
  {
    slug: "hotels",
    apiCategory: "hotels",
    name: "Wedding Hotels & Guest Stays",
    shortName: "Wedding Hotels",
    image: "/images/categories/hotels.jpg",
    pricingUnit: "per room",
    keywords: ["wedding hotels", "baraat stay hotels", "group room booking", "luxury hotels"],
    deliverables: ["Bulk room blocks for baraat & outstation wedding guests", "AC deluxe rooms, family suites & in-house dining", "Early check-in & flexible wedding group coordination", "Verified transparent per-night room pricing"],
  },
  {
    slug: "food-catering",
    apiCategory: "food-catering",
    name: "Wedding Food & Catering Services",
    shortName: "Wedding Caterers",
    image: "/images/categories/food-catering.jpg",
    pricingUnit: "per plate",
    keywords: ["wedding catering", "veg and non-veg caterers", "live chaat counters", "bihari wedding food"],
    deliverables: ["Multi-cuisine North Indian, Bihari, Mughlai & Continental buffets", "Live chaat, mithai, tandoor & mocktail counters", "Hygienic kitchen prep & uniformed hospitality staff", "Customizable per-plate veg, non-veg & royal thali packages"],
  },
  {
    slug: "music-dance",
    apiCategory: "music-dance",
    name: "Wedding Music, Singers & Dance",
    shortName: "Music, Singers & Dance",
    image: "/images/categories/music-dance.jpg",
    pricingUnit: "per event",
    keywords: ["wedding singers", "sangeet dance choreographer", "folk music troupe", "live wedding music"],
    deliverables: ["Live playback, Sufi & folk wedding singers", "Sangeet choreography & professional dance troupes", "Traditional Maithili/Bhojpuri wedding song ensembles", "Complete sound & stage mic setup"],
  },
  {
    slug: "orchestra-live-band",
    apiCategory: "orchestra-live-band",
    name: "Wedding Orchestra, Live Band & DJ",
    shortName: "Orchestra & Live Bands",
    image: "/images/categories/orchestra.jpg",
    pricingUnit: "per event",
    keywords: ["wedding orchestra", "live wedding band", "baraat brass band", "wedding DJ sound"],
    deliverables: ["Full live wedding orchestra & percussion ensembles", "High-energy baraat brass band, dhol & LED trolley", "Reception live band & professional DJ lighting", "Clear date-wise availability and transparent packages"],
  },
  {
    slug: "pandit-priest",
    apiCategory: "pandit-priest",
    name: "Wedding Pandit & Vedic Priests",
    shortName: "Wedding Pandits",
    image: "/images/categories/pandit-priest.jpg",
    pricingUnit: "per ceremony",
    keywords: ["wedding pandit", "vivah pandit ji", "vedic wedding priest", "satyanarayan puja pandit"],
    deliverables: ["Experienced Vedic pandits for Vivah, Tilak, Haldi & Satyanarayan Puja", "Regional Maithil, Bhojpuri & Magadh ritual expertise", "Complete samagri checklist & auspicious muhurat guidance", "Punctual booking with clear dakshina transparency"],
  },
  {
    slug: "transport-car-bus-auto",
    apiCategory: "transport-car-bus-auto",
    name: "Wedding Transportation & Baraat Vehicles",
    shortName: "Wedding Transport",
    image: "/images/categories/transport.jpg",
    pricingUnit: "per day",
    keywords: ["wedding car rental", "baraat bus booking", "decorated dulha car", "wedding transport"],
    deliverables: ["Decorated luxury bridal & groom cars (SUVs, sedans, vintage)", "AC & non-AC baraat buses, tempo travellers & guest shuttles", "Verified drivers with transparent per-trip & per-day rates", "Inter-district & local pickup/drop logistics"],
  },
  {
    slug: "home-setup-pandal-tent-dj",
    apiCategory: "home-setup-pandal-tent-dj",
    name: "Home Setup, Pandal, Tent & DJ",
    shortName: "Pandal, Tent & Home Setup",
    image: "/images/categories/home-setup.jpg",
    pricingUnit: "per event",
    keywords: ["wedding pandal", "tent house", "full ghar setup", "wedding lighting and DJ"],
    deliverables: ["Waterproof wedding pandals, German hangers & home lighting", "VIP sofas, chairs, dining tables & stage carpeting", "Generator backup, coolers & full ghar wedding setup", "Integrated DJ sound & decorative gate installations"],
  },
  {
    slug: "invites-gifts",
    apiCategory: "invites-gifts",
    name: "Wedding Invitations & Return Gifts",
    shortName: "Invites & Gifts",
    image: "/images/categories/invites-gifts.jpg",
    pricingUnit: "per piece",
    keywords: ["digital wedding invitations", "whatsapp wedding invite", "wedding return gifts", "e-invites"],
    deliverables: ["Interactive digital wedding invitation websites & WhatsApp cards", "Bilingual English & Hindi wedding e-invite templates", "Guest RSVP tracking, venue Google Maps & countdowns", "Curated shagun boxes & wedding return gift hampers"],
  },
  {
    slug: "virtual-planning",
    apiCategory: "virtual-planning",
    name: "Virtual Wedding Planning",
    shortName: "Virtual Wedding Planners",
    image: "/images/categories/virtual-planning.jpg",
    pricingUnit: "per consultation",
    keywords: ["virtual wedding planner", "online wedding planning", "NRI wedding planning bihar", "wedding consultation"],
    deliverables: ["Remote video consultations for outstation & NRI families", "Vendor shortlisting, quote comparison & checklist management", "Digital budget tracker & ceremony-wise itinerary planning", "Dedicated coordination with local Bihar wedding vendors"],
  },
];

export const DISTRICT_BY_SLUG = Object.fromEntries(BIHAR_DISTRICTS.map((d) => [d.slug, d]));
export const SERVICE_BY_SLUG = Object.fromEntries(BIHAR_SEO_SERVICES.map((s) => [s.slug, s]));

export const BIHAR_SERVICE_SLUG_ALIASES = {
  photographer: "photographer-videographer",
  photographers: "photographer-videographer",
  photography: "photographer-videographer",
  videographer: "photographer-videographer",
  "photography-video": "photographer-videographer",
  "content-creator": "wedding-content-creator",
  "wedding-reels": "wedding-content-creator",
  mehndi: "mehndi-services",
  mehandi: "mehndi-services",
  "mehndi-artist": "mehndi-services",
  makeup: "makeup-grooming",
  "bridal-makeup": "makeup-grooming",
  "makeup-artist": "makeup-grooming",
  decor: "planning-decor",
  decoration: "planning-decor",
  "wedding-planning": "planning-decor",
  "wedding-planner": "planning-decor",
  planners: "planning-decor",
  venue: "venues",
  "banquet-halls": "venues",
  "marriage-halls": "venues",
  hotel: "hotels",
  "hotels-stays": "hotels",
  "hotels-resorts": "hotels",
  catering: "food-catering",
  caterers: "food-catering",
  food: "food-catering",
  music: "music-dance",
  dance: "music-dance",
  singers: "music-dance",
  "music-singer": "music-dance",
  "music-singers": "music-dance",
  "dance-choreography": "music-dance",
  orchestra: "orchestra-live-band",
  "live-band": "orchestra-live-band",
  band: "orchestra-live-band",
  pandit: "pandit-priest",
  priest: "pandit-priest",
  "priest-pandit": "pandit-priest",
  transport: "transport-car-bus-auto",
  transportation: "transport-car-bus-auto",
  vehicles: "transport-car-bus-auto",
  "wedding-cars": "transport-car-bus-auto",
  "home-setup": "home-setup-pandal-tent-dj",
  pandal: "home-setup-pandal-tent-dj",
  tent: "home-setup-pandal-tent-dj",
  invites: "invites-gifts",
  invitations: "invites-gifts",
  gifts: "invites-gifts",
  virtual: "virtual-planning",
  "online-planning": "virtual-planning",
};

export function resolveBiharServiceSlug(rawSlug) {
  const clean = String(rawSlug || "").trim().toLowerCase();
  if (!clean) return null;
  if (SERVICE_BY_SLUG[clean]) return clean;
  return BIHAR_SERVICE_SLUG_ALIASES[clean] || null;
}

export const BIHAR_DIVISIONS = [
  "Patna",
  "Magadh",
  "Tirhut",
  "Darbhanga",
  "Saran",
  "Bhagalpur",
  "Munger",
  "Kosi",
  "Purnia",
];

export function formatDistrictWithHq(district) {
  if (!district) return "";
  const name = String(district.name || "").trim();
  const hq = String(district.hq || "").trim();
  if (!hq || hq.toLowerCase() === name.toLowerCase()) return name;
  return `${name} (${hq})`;
}

const NON_BIHAR_LOCATIONS_RE =
  /\b(jamshedpur|ranchi|dhanbad|bokaro|deoghar|hazaribagh|giridih|ramgarh|dumka|chaibasa|jharkhand|kolkata|howrah|siliguri|west bengal|delhi|new delhi|noida|gurugram|gurgaon|faridabad|lucknow|varanasi|kanpur|agra|prayagraj|gorakhpur|uttar pradesh|mumbai|pune|maharashtra|jaipur|udaipur|rajasthan|bengaluru|bangalore|chennai|hyderabad|ahmedabad|surat|bhopal|indore)\b/i;

const DUMMY_VENDOR_TITLE_RE =
  /\b(test|dummy|qwerty|wertyui|poiuyt|asdf|rttyuijkl|sundar enterprises|golu kumar)\b/i;

const DUMMY_EXACT_TITLES = new Set([
  "mehandi services",
  "as group",
  "mehandi services – mehndi services",
  "as group – mehndi services",
]);

function getEffectiveItemPrice(item) {
  if (!item) return 0;
  const candidates = [
    item.price,
    item.startingPrice,
    item.rentalPrice,
    item.pricePerPlateVeg,
    item.pricePerPlateNonVeg,
    item.thaliConfig?.fullPlatePrice,
    item.startersConfig?.price,
    item.photographyPackages?.basic?.price,
    item.photographyPackages?.standard?.price,
    item.mehandiPackages?.basic?.price,
    item.mehandiPackages?.standard?.price,
  ]
    .map((v) => Number(v) || 0)
    .filter((v) => v > 0);
  return candidates.length > 0 ? Math.min(...candidates) : 0;
}

export function isVerifiedBiharSeoItem(item, service = null) {
  if (!item || typeof item !== "object") return false;

  const state = String(item.state || "").trim().toLowerCase();
  if (state && state !== "bihar") return false;

  const locationText = [item.city, item.locality, item.address]
    .filter(Boolean)
    .join(" ");
  if (NON_BIHAR_LOCATIONS_RE.test(locationText)) return false;

  const title = String(item.title || "").trim();
  const vendorName = String(item.vendor?.name || item.vendorName || "").trim();
  if (!title) return false;
  if (DUMMY_VENDOR_TITLE_RE.test(title) || DUMMY_VENDOR_TITLE_RE.test(vendorName)) {
    return false;
  }
  if (DUMMY_EXACT_TITLES.has(title.toLowerCase())) return false;

  const effectivePrice = getEffectiveItemPrice(item);
  if (effectivePrice > 0 && effectivePrice <= 250) return false;

  if (service?.slug === "wedding-content-creator") {
    const catSlug = String(item.category?.slug || "").toLowerCase();
    const catName = String(item.category?.name || "").toLowerCase();
    const text = `${catSlug} ${catName} ${title.toLowerCase()}`;
    if (!text.includes("content creator") && !text.includes("wedding-content-creator")) {
      return false;
    }
  }

  return true;
}

export function isItemLocalToDistrict(item, district) {
  if (!item || !district) return false;
  const hay = [item.city, item.locality].filter(Boolean).join(" ").toLowerCase();
  if (!hay) return false;
  const targets = [district.name, district.hq, ...(district.hubs || [])]
    .map((t) => String(t || "").trim().toLowerCase())
    .filter(Boolean);
  return targets.some((target) => {
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(hay);
  });
}

export function getDistrictSeoMeta(district) {
  const districtLabel = formatDistrictWithHq(district);
  const title = `Wedding Venues, Photographers & Planners in ${district.name}, Bihar | Beplanr`;
  const description = `Book verified wedding venues, photographers, mehndi & makeup artists, caterers, pandits & decor in ${districtLabel}, Bihar. Transparent packages on Beplanr.`;
  return {
    title,
    description: description.slice(0, 165),
    h1: `Wedding Services & Vendors in ${district.name}, Bihar`,
    canonical: `https://www.beplanr.com/bihar/${district.slug}`,
  };
}

export function getDistrictServiceSeoMeta(district, service) {
  const districtLabel = formatDistrictWithHq(district);
  const title = `${service.name} in ${district.name}, Bihar — Verified Vendors & Packages | Beplanr`;
  const description = `Compare verified ${service.shortName.toLowerCase()} in ${districtLabel}, Bihar. Explore transparent ${service.pricingUnit} packages, reviews & instant booking on Beplanr.`;
  return {
    title,
    description: description.slice(0, 165),
    h1: `${service.name} in ${district.name}, Bihar`,
    canonical: `https://www.beplanr.com/bihar/${district.slug}/${service.slug}`,
  };
}

export function getDistrictFaqs(district) {
  return [
    {
      q: `How do I book verified wedding vendors in ${district.name}, Bihar?`,
      a: `Browse any wedding service category for ${district.name} on Beplanr to compare transparent packages, inclusions, and availability across ${district.hubs.join(", ")} and nearby ${district.division} division towns.`,
    },
    {
      q: `Which wedding services are available in ${district.name} on Beplanr?`,
      a: `Beplanr covers all 15 essential categories in ${district.name}: Wedding Venues, Hotels, Photography & Videography, Wedding Content Creators, Mehndi, Bridal Makeup, Planning & Decor, Catering, Music & Dance, Orchestra & Live Bands, Vedic Pandits, Wedding Transport, Home Pandal Setup, Digital Invitations, and Virtual Planning.`,
    },
    {
      q: `When should we book wedding venues and vendors in ${district.name}?`,
      a: `For peak Bihar lagan dates (November–February and April–June), booking venues, photographers, and makeup artists in ${district.name} 3 to 6 months ahead ensures the widest choice and locked-in pricing.`,
    },
  ];
}

export function getDistrictServiceFaqs(district, service) {
  const districtLabel = formatDistrictWithHq(district);
  return [
    {
      q: `What is included in ${service.name.toLowerCase()} packages in ${district.name}?`,
      a: `Verified ${service.shortName.toLowerCase()} serving ${districtLabel} typically offer: ${service.deliverables.join("; ")}.`,
    },
    {
      q: `How is pricing structured for ${service.shortName.toLowerCase()} in ${district.name}, Bihar?`,
      a: `Most listings for ${service.name.toLowerCase()} in ${district.name} provide transparent ${service.pricingUnit} tiers (Basic, Standard, Premium, or custom quotes) so families can compare options before booking.`,
    },
    {
      q: `Can vendors from nearby ${district.division} division districts travel to ${district.name}?`,
      a: `Yes. Many verified Beplanr teams based in ${district.name} and neighbouring districts cover ${district.hubs.join(", ")} and surrounding blocks across ${district.region}.`,
    },
  ];
}
