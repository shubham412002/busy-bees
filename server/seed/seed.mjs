/**
 * Seed the database with Busy Bee Studio's real content (from the live site, Google profile,
 * WedMeGood and YouTube channel).  Usage:
 *   npm run seed            → only fills an EMPTY database (safe)
 *   npm run seed -- --force → wipes content collections and re-seeds (keeps users, enquiries & media)
 */
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import { CONFIG } from "../config.mjs";
import { Setting, Page, Project, Film, Review, Post } from "../models.mjs";
import { SITE, IMG_BASE, WEDDING, PROJECTS, KIDS, POSTS, FILMS, REVIEWS } from "./source-data.mjs";

const U = (n) => /^https?:|^\//.test(n) ? n : IMG_BASE + n + (/\.(jpe?g|png|webp)$/i.test(n) ? "" : ".jpg");
const imgs = (list, alt) => list.map((n, i) => ({ url: U(n), alt: `${alt} — photograph ${i + 1}` }));
export async function runSeed({ force = false } = {}) {
if (!force && (await Setting.countDocuments({}))) { console.log("Database already has content — nothing to do. Use `npm run seed -- --force` to reset content."); return false; }
if (force) await Promise.all([Setting, Page, Project, Film, Review, Post].map((M) => M.deleteMany({})));

/* ---------------- settings ---------------- */
await Setting.create({ key: "site", data: {
  name: SITE.name, founders: SITE.founders.join(", "), logoUrl: U("busybee_logo-300x131-1.png"), ogImage: U("Jigar-Tanvi-Wedding-Selected-670-1600x800-1"),
  phone: SITE.phone, phoneHref: SITE.phoneHref, whatsapp: SITE.whatsapp,
  whatsappTemplate: "Hi Busy Bee Studio, I'm interested in your {service}. I'd like to know more about availability and packages.",
  emails: SITE.emails.join(", "), notifyEmail: SITE.emails[0],
  address: { ...SITE.address }, geo: { ...SITE.geo }, mapsCid: SITE.mapsCid, hours: SITE.hours, ratings: SITE.ratings, social: SITE.social,
  analytics: { ga4Id: "", gtmId: "", metaPixelId: "" }, leadPopupDelay: 60
}});

/* ---------------- projects ---------------- */
let order = 0;
await Project.create({ category: "wedding", slug: "wedding-stories", title: "The Wedding Edit", story: "Candid and traditional wedding photography across cultures — every ritual, every room, every expression.", cover: U("Fenil-Komal-Wedding-641-1600x800-1"), hero: U("Kajal-Chintan-Haldi-717-1600x800-1"), images: imgs(WEDDING, "Wedding photography by Busy Bee Studio"), order: 0 });
for (const cat of ["pre-wedding", "commercial"]) {
  order = 0;
  for (const p of PROJECTS[cat]) await Project.create({ category: cat, slug: p.slug, title: p.title, kind: p.kind || "", story: p.story, cover: U(p.cover), hero: U(p.hero), images: imgs(p.imgs, p.title), order: order++ });
}
await Project.create({ category: "kids", slug: "little-ones", title: "Little ones", story: "Kids photography from our studio, including our campaign for Little NIDA Kids Wear.", cover: U("Babywear-5-839x1030-1"), hero: U("Babywear-7-1030x686-1"), images: imgs(KIDS, "Kids photography by Busy Bee Studio"), order: 0 });

/* ---------------- films ---------------- */
const homeFeatured = new Set([FILMS.highlights.live[0].id, FILMS["pre-wedding-films"].live[2].id, FILMS.highlights.live[1].id, FILMS["wedding-teasers"].live[1].id, FILMS["miscellaneous-films"].live[0].id]);
for (const [cat, d] of Object.entries(FILMS)) {
  order = 0;
  for (const f of d.live) await Film.create({ category: cat, youtubeId: f.id, title: f.title, type: f.type, pinned: true, featured: homeFeatured.has(f.id), order: order++, source: "seed" });
  for (const f of d.more) await Film.create({ category: cat, youtubeId: f.id, title: f.title, type: f.type, pinned: false, featured: false, order: order++, source: "seed" });
}

/* ---------------- reviews ---------------- */
order = 0;
for (const r of REVIEWS) await Review.create({ name: r.name, source: r.src, text: r.text, rating: 5, featured: true, order: order++ });

/* ---------------- posts ---------------- */
for (const p of POSTS) {
  const body = p.body ? p.body.map((x) => x.startsWith("<blockquote>") ? "> " + x.replace(/<\/?blockquote>/g, "") : x).join("\n\n") : "";
  const pr = p.project ? PROJECTS[p.project[0]].find((x) => x.slug === p.project[1]) : null;
  await Post.create({ slug: p.slug, title: p.title, category: p.cat, date: p.date, excerpt: p.excerpt || (pr ? pr.story.slice(0, 180) : ""), body,
    cover: p.cover ? U(p.cover) : "", project: p.project ? { category: p.project[0], slug: p.project[1] } : undefined,
    gallery: p.project ? [] : imgs(WEDDING.slice(12, 20), p.title) });
}

/* ---------------- pages ---------------- */
const L = (href) => href;
const page = (key, label, seo, hero, sections = {}) => Page.create({ key, label, seo, hero, sections });
const cta = (text, label, service, sub = "") => ({ text, label, service, sub });

await page("home", "Home page",
  { title: "Busy Bee Studio | Wedding & Candid Photographer in Ghatkopar, Mumbai", description: "Busy Bee Studio, Ghatkopar East, Mumbai — candid wedding photography, pre-wedding shoots, wedding films, maternity, newborn & kids, events and commercial photography. Rated 4.7 on Google.", ogImage: U("Jigar-Tanvi-Wedding-Selected-670-1600x800-1") },
  {}, {
  hero: { eyebrow: "Wedding photographer · Ghatkopar East, Mumbai", title: "Your story.\n*Our frame.*", sub: "Wedding photography, films & visual stories crafted around the moments that matter.", ctaPrimary: "Plan your story", ctaSecondary: "Explore our work", image: U("Jigar-Tanvi-Wedding-Selected-670-1600x800-1"), mobileImage: U("3-823x1030-1"), video: "" },
  statement: { title: "We don't just\nphotograph\n*the moment.*\nWe capture\nwhat it *felt* like.", note: "Candid wedding photography & films from Ghatkopar, Mumbai — for couples who want to remember how it felt, not just how it looked.", image: U("16-1-824x1030-1") },
  stories: { eyebrow: "Signature stories", title: "Stories worth\n*remembering.*", emptyTitle: "Baby bump shoots are one of our specials.", emptyText: "Every maternity shoot is conceptualised with you — so we share galleries personally. Tell us about your chapter and we'll send you our recent work.", items: [
    { title: "The Wedding Edit", catLabel: "Weddings", cats: ["wedding"], line: "Candid · Traditional · Film", image: U("Fenil-Komal-Wedding-641-1600x800-1"), subImage: U("15-1-824x1030-1"), link: L("/photography/wedding/") },
    { title: "Komal & Fenil", catLabel: "Pre-wedding", cats: ["prewedding"], line: "Soulmates are like magnets", image: U("Komal-_-Fenil-Pre-Wedding-377-686x1030-2"), subImage: U("Komal-_-Fenil-Pre-Wedding-338-2-1030x686-2"), link: "/photography/pre-wedding/komal-fenil/" },
    { title: "Aishwarya & Arvind", catLabel: "Events · Engagement & Sangeet", cats: ["events", "wedding"], line: "Better together", image: U("Aishwarya-Arvind-Engagement-Sangeet-679-1-1600x800-1"), subImage: U("Aishwarya-Arvind-Engagement-Sangeet-599-300x300-1"), link: "/photography/wedding/" },
    { title: "Kinnari & Archit", catLabel: "Pre-wedding", cats: ["prewedding"], line: "Sizzling chemistry, ethereal charm", image: U("Kinnari-_-Archit-Pre-Wedding-25-686x1030-1"), subImage: U("Kinnari-_-Archit-Pre-Wedding-160-1030x686-1"), link: "/photography/pre-wedding/kinnari-archit/" },
    { title: "Kajal & Chintan", catLabel: "Events · Haldi", cats: ["events", "wedding"], line: "Yellow, loud & joyful", image: U("Kajal-Chintan-Haldi-717-1600x800-1"), subImage: "", link: "/photography/wedding/" },
    { title: "Little ones", catLabel: "Kids", cats: ["kids"], line: "Colour, play & personality", image: U("Babywear-5-839x1030-1"), subImage: U("BBS08082-300x300-1"), link: "/photography/newborn-kids-maternity/" },
    { title: "Jheel & Viral", catLabel: "Pre-wedding", cats: ["prewedding"], line: "A kaleidoscopic masterpiece", image: U("Jheel-_-Viral-Pre-Wedding-37-1030x686-3"), subImage: "", link: "/photography/pre-wedding/jheel-viral/" },
    { title: "Brands & products", catLabel: "Commercial · Jewellery & Food", cats: ["commercial"], line: "Neva · Old School · Hemal · Little NIDA", image: U("Jewellery-20-686x1030-1"), subImage: U("Old-School-Chocolate-16-1030x948-1"), link: "/photography/commercial/" }
  ]},
  journeys: { eyebrow: "Love stories", title: "Two people.\n*One beautiful*\nbeginning.", ctaTitle: "Let's plan your pre-wedding.", cards: [
    { title: "Komal & Fenil", text: "Soulmates are like magnets — they pull each other from a distance. A tale of love and chemistry, dipped in sparkles of passion.", tag: "Pre-wedding", image: U("Komal-_-Fenil-Pre-Wedding-311-1030x686-2"), tall: false, link: "/photography/pre-wedding/komal-fenil/" },
    { title: "Kinnari & Archit", text: "Sizzling chemistry and an ethereal charm that drew us to capture their fondness for each other, up close.", tag: "Pre-wedding", image: U("Kinnari-_-Archit-Pre-Wedding-42-686x1030-1"), tall: true, link: "/photography/pre-wedding/kinnari-archit/" },
    { title: "Anjali & Deep", text: "The companionship of a person whose presence makes you feel like a kid again.", tag: "Pre-wedding", image: U("Anjali-_-Deep-Pre-Wedding-57-1030x686-1"), tall: false, link: "/photography/pre-wedding/anjali-deep/" },
    { title: "Jheel & Viral", text: "Two worlds that didn't crash or collapse — they blended into a kaleidoscopic masterpiece.", tag: "Pre-wedding", image: U("Jheel-_-Viral-Pre-Wedding-173-686x1030-1"), tall: true, link: "/photography/pre-wedding/jheel-viral/" },
    { title: "The first dance", text: "Lights down, music up — and for a moment, nobody else in the room.", tag: "Wedding · Reception", image: U("13-1-823x1030-1"), tall: false, link: "/photography/wedding/" }
  ]},
  philosophy: { eyebrow: "Why Busy Bee", title: "The moment\n*before* the\nmoment.", lead: "Wedding photography isn't only the dressed bride and groom. It's the nervous smile. The mother fixing the bride's outfit. The laughter between friends. The father's expression. The chaos before the ceremony, the quiet glance, the little details — and the people who make the story complete.", text: "We love to glide into the bride's and groom's rooms and capture everything that goes into their big day.", principles: [
    { title: "Real emotions", text: "No forced smiles. We wait for the laugh, the tear, the squeeze of a hand.", image: U("19-1-824x1030-1") },
    { title: "Candid storytelling", text: "We move quietly through your day so people forget the camera and just are.", image: U("21-1-824x1030-1") },
    { title: "Cinematic frames", text: "Light, shadow and composition — every frame made to feel like a still from a film.", image: U("11-1-824x1030-1") },
    { title: "Attention to details", text: "The mehendi, the jewellery, the décor — the small things you'll want to remember.", image: U("12-1-822x1030-1") }
  ]},
  services: { eyebrow: "What we do", title: "An index of\n*stories.*", intro: "Photography & films for weddings, families and brands — from our studio in Ghatkopar East to wherever your story takes you.", note: "No fixed menus — every quote is built around your day.", items: [
    { name: "Wedding", desc: "Full-day coverage of every ritual", image: U("14-1-824x1030-1"), link: "/photography/wedding/" },
    { name: "Candid Wedding", desc: "Unposed emotions, honestly told", image: U("6-1030x687-1"), link: "/photography/wedding/" },
    { name: "Pre-Wedding", desc: "Conceptualised shoots & films", image: U("Komal-_-Fenil-Pre-Wedding-365-686x1030-2"), link: "/photography/pre-wedding/" },
    { name: "Wedding Films", desc: "Highlights, teasers & documentaries", image: U("13-1-823x1030-1"), link: "/highlights/" },
    { name: "Maternity", desc: "Baby bump shoots, one of our specials", image: U("Anjali-_-Deep-Pre-Wedding-65-687x1030-1"), link: "/photography/newborn-kids-maternity/" },
    { name: "Newborn & Kids", desc: "Tiny hands, big personalities", image: U("Babywear-12-686x1030-1"), link: "/photography/newborn-kids-maternity/" },
    { name: "Events", desc: "Birthdays, anniversaries, baby showers", image: U("9-1-1030x687-1"), link: "/miscellaneous-films/" },
    { name: "Commercial", desc: "Brand & product photography", image: U("Hemal-Crystal-433-1-686x1030-1"), link: "/photography/commercial/" },
    { name: "Food & Jewellery", desc: "Texture, sparkle & appetite", image: U("Old-School-Chocolate-2-579x1030-1"), link: "/photography/commercial/" }
  ]},
  films: { eyebrow: "Moving pictures", title: "Wedding films\n*& highlights.*" },
  reviews: { eyebrow: "Customer reviews", title: "In their\n*own words.*", note: "Video reviews from our couples are coming soon." },
  experience: { eyebrow: "The Busy Bee experience", title: "From hello\nto *forever.*", steps: [
    { title: "Tell us your story", text: "Share your dates, events and what matters most to you. A quick call or WhatsApp is all it takes to begin.", image: U("Kinnari-_-Archit-Pre-Wedding-148-686x1030-1") },
    { title: "Build the vision", text: "We plan concepts, locations and the flow of your day together — pre-wedding shoots are conceptualised like our own babies.", image: U("Kinnari-_-Archit-Pre-Wedding-25-686x1030-1") },
    { title: "Capture the moment", text: "On the day, we blend in — from getting-ready rooms to the last dance — so every emotion is caught as it happens.", image: U("20-1-824x1030-1") },
    { title: "Relive it forever", text: "Carefully edited photographs, films and albums you'll return to again and again.", image: U("24-1-1030x687-1") }
  ]},
  about: { eyebrow: "About", title: "Behind\n*the lens.*", lead: "Photography, for us, is a way of life. We find subjects in everything we do.", text: "They say need is the mother of invention — our need was to explore subjects. That's how BusyBee came to life: a studio on Tilak Road in Ghatkopar East, founded by Kinjal Majitha and Shashank Patnakar.", image: U("busybee-aboutus-845x684-1") },
  bts: { eyebrow: "In between", title: "What happens\n*behind the frame.*", sub: "The getting-ready rooms, the friends on the dance floor, the family around you — the in-between moments are where the real story lives.", items: [
    ["5-824x1030-1", "Bride under dramatic light with her jewellery", "Getting ready"], ["7-1030x687-1", "Friends dancing around the bride", "The friends"], ["1-1-823x1030-1", "Groom in a green turban close to his bride", "A quiet glance"], ["22-1-824x1030-1", "Bride and bridesmaids spinning their lehengas", "The chaos before"],
    ["17-1-1030x676-1", "Groom lifting the bride playfully", "The entry"], ["10-1-824x1030-1", "Bride with her family during a ritual", "Family, always"], ["2-824x1030-1", "Couple in yellow at a colourful haldi", "Haldi hues"], ["18-1-824x1030-1", "Groom dancing with rose petals in the air", "Baraat energy"]
  ].map(([i, alt, caption]) => ({ image: U(i), alt, caption })) },
  booth: { eyebrow: "Custom photo booths", title: "The party\n*within* the party.", text: "Our custom-designed photo booths are the most crowded spot at every wedding — right after the food counter, of course.", marquee: "Say cheese, Strike a pose, One more, Props on", images: [["9-1-1030x687-1", "Couple celebrating with colour smoke"], ["7-1030x687-1", "Friends jumping and dancing"], ["23-1-1030x686-1", "Couple posing playfully against bamboo décor"]].map(([i, alt]) => ({ image: U(i), alt })) },
  testimonials: { eyebrow: "Kind words", images: ["20-1-824x1030-1", "10-1-824x1030-1", "21-1-824x1030-1", "19-1-824x1030-1", "Komal-_-Fenil-Pre-Wedding-196-686x1030-1"].map((i) => ({ image: U(i) })) },
  proof: { items: [{ value: "4.7", suffix: "/5", label: "Google rating from 45 reviews" }, { value: "4.9", suffix: "/5", label: "WedMeGood rating from 35 reviews" }, { value: "Since", suffix: " 2016", label: "Couples reviewing our work for a decade" }, { value: "Photo + Film", suffix: "", label: "One team for stills, films & booths" }] },
  insta: { eyebrow: "@busybeestudio", title: "Stories,\n*every week.*", tiles: [["3-823x1030-1", "Wedding"], ["Kinnari-_-Archit-Pre-Wedding-37-686x1030-1-1", "Pre-wedding"], ["Babywear-3-686x1030-1", "Kids"], ["Maitri-_-Karan-Reception-121", "Reception"], ["Komal-_-Fenil-Pre-Wedding-146-686x1030-1", "Portrait"], ["Jewellery-1-1030x1030-1", "Commercial"]].map(([i, label]) => ({ image: U(i), label, alt: label + " photograph by Busy Bee Studio" })) },
  journal: { eyebrow: "Journal", title: "From the\n*journal.*" },
  location: { eyebrow: "Find us", title: "From Ghatkopar\n*to wherever*\nyour story takes you.", text: "Based in Central Mumbai, we photograph weddings and shoots across the city — and happily travel for destination weddings and shoots beyond." },
  faq: { eyebrow: "Good to know", title: "Questions,\n*answered.*", items: [
    { q: "Where is Busy Bee Studio located?", a: `Our studio is at ${SITE.address.full}. We shoot across Mumbai and travel for weddings and shoots beyond the city.` },
    { q: "Do you offer candid wedding photography and wedding films in Mumbai?", a: "Yes — candid and traditional wedding photography, plus wedding highlights, teasers, pre-wedding films and documentary-style wedding films." },
    { q: "How much does wedding photography cost?", a: "Every wedding is different, so we share a custom quote based on your events, dates, hours of coverage, photo and film needs and albums. Send an enquiry or WhatsApp us for packages." },
    { q: "Do you do pre-wedding, maternity and newborn shoots?", a: "Yes. Pre-wedding and baby bump shoots are our specials, each conceptualised with you. We also photograph newborns, kids, baby showers and family celebrations." },
    { q: "Do you shoot commercial, food and jewellery photography?", a: "Yes — we've worked with brands like Old School Chocolatier, Neva Jewellery, Little NIDA Kids Wear and Hemal Crystal." },
    { q: "What are your studio hours?", a: "Monday – Saturday: 11 am – 6 pm; Sunday: Closed. Shoots and weddings happen on any day." },
    { q: "Can we add a photo booth to our wedding?", a: "Absolutely. Our custom-designed photo booths can be added to any wedding or event coverage." }
  ]},
  enquire: { eyebrow: "Enquire", title: "Let's create\nsomething\n*you'll keep forever.*", sub: "Tell us a little about your story. We'll take it from there.", image: U("4-1030x687-1") }
});

await page("about", "About Us",
  { title: "About Us | Busy Bee Studio — Photographers in Ghatkopar, Mumbai", description: "Meet Busy Bee Studio — founded by Kinjal Majitha and Shashank Patnakar in Ghatkopar East, Mumbai. Candid wedding, pre-wedding, baby bump, event, food and jewellery photography.", ogImage: U("busybee-aboutus-845x684-1") },
  { eyebrow: "About Us", title: "Behind *the lens.*", sub: "A photography studio in Ghatkopar East, Mumbai — founded on the belief that every little detail tells the story.", image: U("busybee-aboutus-845x684-1") }, {
  story: { eyebrow: "Our story", title: "A way\n*of life.*", lead: "Google says ‘photography is art, science of creating durable images by recording them!’ Well we believe it's our way of life. We find subjects in everything we do.", text: "They say need is mother of invention, and our need was to explore subjects. And that's how BusyBee came to life — founded by Kinjal Majitha and Shashank Patnakar." },
  feature: { eyebrow: "Why choose us?", title: "Every detail.\n*Every expression.*", text: "With capturing over countless weddings spread across cultures, we have realised one thing: wedding photography just doesn't mean clicking the dressed bride and the groom. It's about shooting every little detail, every single expression, emotions that's been put together to make the wedding.\n\nApart from couple shots, we just love to glide in to bride and groom rooms, and capture what goes in making them look perfect for their big day.", image: U("20-1-824x1030-1") },
  cards: { items: [
    { title: "Custom photo booths", text: "Our custom designed photo booths are the most crowded area at the weddings — of course after the food counter.", image: U("9-1-1030x687-1") },
    { title: "Pre-wedding & baby bump", text: "Pre wedding & baby bump are always on our specials! How-much-we-love-running-around-the-trees. These shoots are conceptualized and we treat them like our babies.", image: U("Kinnari-_-Archit-Pre-Wedding-31-686x1030-1-1") },
    { title: "Events, food & jewellery", text: "We also cover various social events, and undertake other assignments for food and jewellery photography.", image: U("Old-School-Chocolate-11-824x1030-1") }
  ]},
  cta: cta("Let's tell your story next.", "Contact us", "")
});

const catPage = (key, label, seo, hero, introText, c) => page(key, label, seo, hero, { intro: { text: introText }, cta: c });
await catPage("wedding", "Photography · Wedding", { title: "Wedding Photography Mumbai | Candid Wedding Photographer — Busy Bee Studio", description: "Candid & traditional wedding photography in Mumbai by Busy Bee Studio, Ghatkopar East. Browse our wedding gallery — haldi, sangeet, varmala, reception and every little detail.", ogImage: U("Kajal-Chintan-Haldi-717-1600x800-1") },
  { eyebrow: "Photography · Wedding", title: "Wedding *stories.*", sub: "Candid and traditional wedding photography across cultures — every ritual, every room, every expression.", image: U("Kajal-Chintan-Haldi-717-1600x800-1") },
  "With capturing over countless weddings spread across cultures, we've realised wedding photography isn't only the dressed bride and groom — it's every little detail, every single expression and the emotions that come together to make the wedding.", cta("Planning your wedding?", "Check availability", "Wedding", "Tell us your dates and events — we'll share a custom quote."));
await catPage("pre-wedding", "Photography · Pre Wedding", { title: "Pre Wedding Photographer Mumbai | Pre-Wedding Shoots — Busy Bee Studio", description: "Conceptualised pre-wedding shoots and films in Mumbai by Busy Bee Studio — Komal & Fenil, Jheel & Viral, Kinnari & Archit, Anjali & Deep.", ogImage: U("Komal-_-Fenil-Pre-Wedding-338-2-1030x686-2") },
  { eyebrow: "Photography · Pre Wedding", title: "Pre-wedding *stories.*", sub: "Pre wedding shoots are always on our specials — conceptualised with you, and treated like our babies.", image: U("Komal-_-Fenil-Pre-Wedding-338-2-1030x686-2") },
  "", cta("Let's plan your pre-wedding.", "Plan your pre-wedding", "Pre-Wedding"));
await catPage("commercial", "Photography · Commercial", { title: "Commercial, Product, Food & Jewellery Photography Mumbai — Busy Bee Studio", description: "Commercial photography in Mumbai for brands — Hemal Crystal, Little NIDA Kids Wear, Neva Jewellery and Old School Chocolatier. Product, food and jewellery shoots.", ogImage: U("Jewellery-15-1030x686-1") },
  { eyebrow: "Photography · Commercial", title: "Commercial *work.*", sub: "Product, kidswear, food and jewellery photography for brands.", image: U("Jewellery-15-1030x686-1") },
  "", cta("Plan your next shoot.", "Plan your shoot", "Commercial"));
await catPage("kids", "Photography · New Born, Kid's & Maternity", { title: "Maternity, Newborn & Kids Photographer Mumbai | Busy Bee Studio", description: "Maternity (baby bump), newborn and kids photography in Mumbai by Busy Bee Studio, Ghatkopar East — conceptualised shoots, baby showers and birthdays.", ogImage: U("Babywear-7-1030x686-1") },
  { eyebrow: "Photography · New Born, Kid's & Maternity", title: "Little ones, *big chapters.*", sub: "Baby bump shoots, newborns, kids and baby showers — conceptualised with you and shot with a lot of patience (and giggles).", image: U("Babywear-7-1030x686-1") },
  "Pre-wedding & baby bump shoots are always on our specials. Every maternity shoot is conceptualised with you — so we share full maternity and newborn galleries personally. Below: kids photography from our studio, including our campaign for Little NIDA Kids Wear.",
  cta("Capture this chapter.", "Book a maternity or kids shoot", "Maternity", "Ask us for recent maternity and newborn galleries."));

const filmHero = { highlights: U("13-1-823x1030-1"), "wedding-teasers": U("13-1-823x1030-1"), "pre-wedding-films": U("Komal-_-Fenil-Pre-Wedding-338-2-1030x686-2"), "miscellaneous-films": U("20-1-824x1030-1") };
for (const [k, d] of Object.entries(FILMS)) {
  const t = d.title.replace(/(\w+)$/, "*$1.*");
  await page(k, `Films · ${d.title}`, { title: `${d.title} | Wedding Films & Videography Mumbai — Busy Bee Studio`, description: `${d.intro} Watch ${d.title.toLowerCase()} by Busy Bee Studio, Mumbai.`, ogImage: `https://i.ytimg.com/vi/${d.live[0].id}/hqdefault.jpg` },
    { eyebrow: "Films", title: t, sub: d.intro, image: filmHero[k] }, { cta: cta("Want a film like this?", "Check availability", "Wedding Films") });
}
await page("blog", "Blog", { title: "Blog | Love Stories & Shoots — Busy Bee Studio Mumbai", description: "The Busy Bee Studio blog — wedding love stories, pre-wedding shoots and commercial work from our Ghatkopar, Mumbai studio.", ogImage: U("Maitri-_-Karan-Reception-121") },
  { eyebrow: "Blog", title: "From the *journal.*", sub: "Love stories, shoots and brand work — the stories behind our favourite frames.", image: U("Maitri-_-Karan-Reception-121") }, { cta: cta("Your story could be next.", "Start the conversation", "") });
await page("contact", "Contact Us", { title: "Contact Us | Busy Bee Studio, Ghatkopar East, Mumbai", description: `Contact Busy Bee Studio — ${SITE.phone}, ${SITE.emails[0]}. ${SITE.address.full}. Mon–Sat 11 am–6 pm.`, ogImage: U("24-1-1030x687-1") },
  { eyebrow: "Contact Us", title: "Let's *talk.*", sub: "Fill up an enquiry, call, or drop by the studio on Tilak Road, Ghatkopar East.", image: U("24-1-1030x687-1") }, { form: { eyebrow: "Fill up an enquiry", title: "Tell us about\n*your event.*" } });

const counts = await Promise.all([Project, Film, Review, Post, Page].map((M) => M.countDocuments({})));
console.log(`Seeded: ${counts[0]} projects, ${counts[1]} films, ${counts[2]} reviews, ${counts[3]} posts, ${counts[4]} pages.`);
return true;
}

// CLI:  npm run seed   |   npm run seed -- --force
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  await mongoose.connect(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
  await runSeed({ force: process.argv.includes("--force") });
  await mongoose.disconnect();
}
