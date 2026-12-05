// All content for the Busy Bee Studio site — sourced from the live busybeestudio.in,
// the studio's Google Business Profile, WedMeGood profile and YouTube channel.
// Nothing here is invented: edit this file to update copy, galleries and films.

export const SITE = {
  name: "Busy Bee Studio",
  url: "https://busybeestudio.in",
  phone: "+91 96995 77832",
  phoneHref: "+919699577832",
  whatsapp: "919699577832",
  emails: ["info@busybeestudio.in", "bbeestudio@gmail.com"],
  address: {
    line1: "Vashishtha Building, 210, Tilak Rd",
    line2: "near Lions Garden, Sindhu Wadi, Ghatkopar East",
    city: "Mumbai", region: "Maharashtra", postal: "400077", country: "IN",
    full: "Vashishtha Building, 210, Tilak Rd, near Lions Garden, Sindhu Wadi, Ghatkopar East, Mumbai, Maharashtra 400077"
  },
  geo: { lat: 19.0779896, lng: 72.9069283 },            // from the Google Maps listing
  mapsCid: "9981471161875140450",
  hours: [ // from Google Business Profile
    { days: "Monday – Saturday", time: "11 am – 6 pm" },
    { days: "Sunday", time: "Closed" }
  ],
  ratings: {
    google: { value: "4.7", count: 45, url: "https://maps.google.com/?cid=9981471161875140450" },
    wedmegood: { value: "4.9", count: 35, url: "https://www.wedmegood.com/profile/Busy-bee-studio-14688" }
  },
  founders: ["Kinjal Majitha", "Shashank Patnakar"],
  social: [
    { name: "Instagram", url: "https://www.instagram.com/busybeestudio/", icon: "instagram" },
    { name: "YouTube", url: "https://www.youtube.com/channel/UCY6fARSP-m-AYPYx6X7bz2g", icon: "youtube" },
    { name: "Facebook", url: "https://www.facebook.com/thebusybeestudio", icon: "facebook" },
    { name: "Vimeo", url: "https://vimeo.com/busybeestudio", icon: "vimeo" }
  ]
};

export const IMG_BASE = process.env.IMG_BASE || "https://busybeestudio.in/wp-content/uploads/2026/08/";

// Navigation mirrors the live site's menu
export const NAV = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about-us/" },
  { label: "Photography", children: [
    { label: "Pre Wedding", href: "/photography/pre-wedding/" },
    { label: "Wedding", href: "/photography/wedding/" },
    { label: "Commercial", href: "/photography/commercial/" },
    { label: "New Born, Kid's & Maternity", href: "/photography/newborn-kids-maternity/" }
  ]},
  { label: "Films", children: [
    { label: "Highlights", href: "/highlights/" },
    { label: "Wedding Teasers", href: "/wedding-teasers/" },
    { label: "Pre Wedding Films", href: "/pre-wedding-films/" },
    { label: "Miscellaneous Films", href: "/miscellaneous-films/" }
  ]},
  { label: "Blog", href: "/blog/" },
  { label: "Contact Us", href: "/contact-us/" }
];

/* ---------------- Galleries (exact files from the live site) ---------------- */
export const WEDDING = ["5-824x1030-1","1-1-823x1030-1","2-824x1030-1","3-823x1030-1","4-1030x687-1","6-1030x687-1","7-1030x687-1","8-1030x687-1","9-1-1030x687-1","10-1-824x1030-1","11-1-824x1030-1","12-1-822x1030-1","13-1-823x1030-1","14-1-824x1030-1","15-1-824x1030-1","16-1-824x1030-1","17-1-1030x676-1","18-1-824x1030-1","19-1-824x1030-1","20-1-824x1030-1","21-1-824x1030-1","22-1-824x1030-1","23-1-1030x686-1","24-1-1030x687-1"];

export const PROJECTS = {
  "pre-wedding": [
    { slug: "komal-fenil", title: "Komal & Fenil", cover: "Komal-_-Fenil-Pre-Wedding-311-845x684-1", hero: "Komal-_-Fenil-Pre-Wedding-338-2-1030x686-2",
      story: "Soulmates are like magnets – they can pull each other from a distance, meet our super magnets Komal & Fenil! The tale of love, portrayal of chemistry, dipped with sparkles of passion, these gorgeous images will make you come back to it again & again!",
      imgs: ["Komal-_-Fenil-Pre-Wedding-338-2-1030x686-2","Komal-_-Fenil-Pre-Wedding-377-686x1030-2","Komal-_-Fenil-Pre-Wedding-370-1030x686-2","Komal-_-Fenil-Pre-Wedding-366-1030x686-2","Komal-_-Fenil-Pre-Wedding-365-686x1030-2","Komal-_-Fenil-Pre-Wedding-353-686x1030-2","Komal-_-Fenil-Pre-Wedding-351-1030x686-2","Komal-_-Fenil-Pre-Wedding-311-1030x686-2","Komal-_-Fenil-Pre-Wedding-324-686x1030-1","Komal-_-Fenil-Pre-Wedding-327-1030x686-1-1","Komal-_-Fenil-Pre-Wedding-303-686x1030-1","Komal-_-Fenil-Pre-Wedding-305-686x1030-1","Komal-_-Fenil-Pre-Wedding-196-686x1030-1","Komal-_-Fenil-Pre-Wedding-185-686x1030-1","Komal-_-Fenil-Pre-Wedding-163-1030x686-1","Komal-_-Fenil-Pre-Wedding-146-686x1030-1","Komal-_-Fenil-Pre-Wedding-101-1030x686-1","Komal-_-Fenil-Pre-Wedding-111-686x1030-1","Komal-_-Fenil-Pre-Wedding-119-686x1030-1","Komal-_-Fenil-Pre-Wedding-129-1030x686-1-1","Komal-_-Fenil-Pre-Wedding-137-686x1030-1","Komal-_-Fenil-Pre-Wedding-138-686x1030-1","Komal-_-Fenil-Pre-Wedding-93-1030x686-1-1","Komal-_-Fenil-Pre-Wedding-83-1030x686-1"] },
    { slug: "jheel-viral", title: "Jheel & Viral", cover: "Jheel-_-Viral-Pre-Wedding-33-845x684-1", hero: "Jheel-_-Viral-Pre-Wedding-37-1030x686-3",
      story: "And maybe love looks a lot like this – walking into someone's world with your world by your side and they don't crash, they don't collapse, they don't fall apart. They blend in together creating a kaleidoscopic masterpiece!",
      imgs: ["Jheel-_-Viral-Pre-Wedding-37-1030x686-3","Jheel-_-Viral-Pre-Wedding-33-1030x686-1-3","Jheel-_-Viral-Pre-Wedding-17-1030x686-3","Jheel-_-Viral-Pre-Wedding-15-1030x686-3","Jheel-_-Viral-Pre-Wedding-14-1030x686-3","Jheel-_-Viral-Pre-Wedding-13-1030x686-3","Jheel-_-Viral-Pre-Wedding-8-1030x686-1-3","Jheel-_-Viral-Pre-Wedding-6-1030x686-1-3","Jheel-_-Viral-Pre-Wedding-173-686x1030-1","Jheel-_-Viral-Pre-Wedding-171-1030x686-1","Jheel-_-Viral-Pre-Wedding-170-1030x686-1","Jheel-_-Viral-Pre-Wedding-162-1030x686-1","Jheel-_-Viral-Pre-Wedding-138-1030x686-1","Jheel-_-Viral-Pre-Wedding-123-1030x686-1","Jheel-_-Viral-Pre-Wedding-113-1030x686-1","Jheel-_-Viral-Pre-Wedding-110-1030x686-1","Jheel-_-Viral-Pre-Wedding-101-2-1030x686-1","Jheel-_-Viral-Pre-Wedding-100-1030x686-2","Jheel-_-Viral-Pre-Wedding-95-1030x686-3","Jheel-_-Viral-Pre-Wedding-90-1030x686-3","Jheel-_-Viral-Pre-Wedding-80-1030x686-3","Jheel-_-Viral-Pre-Wedding-63-1030x686-3","Jheel-_-Viral-Pre-Wedding-47-2-1030x686-3","Jheel-_-Viral-Pre-Wedding-44-1030x686-3"] },
    { slug: "kinnari-archit", title: "Kinnari & Archit", cover: "Kinnari-_-Archit-Pre-Wedding-58-845x684-1", hero: "Kinnari-_-Archit-Pre-Wedding-160-1030x686-1",
      story: "Flaunting their sizzling chemistry and exuding romance, Archit & Kinnari's ethereal charm drew us to capture their fondness for each other in the closest way possible!",
      imgs: ["Kinnari-_-Archit-Pre-Wedding-25-686x1030-1","Kinnari-_-Archit-Pre-Wedding-27-686x1030-1-1","Kinnari-_-Archit-Pre-Wedding-28-1030x686-1","Kinnari-_-Archit-Pre-Wedding-31-686x1030-1-1","Kinnari-_-Archit-Pre-Wedding-37-686x1030-1-1","Kinnari-_-Archit-Pre-Wedding-40-686x1030-1","Kinnari-_-Archit-Pre-Wedding-42-686x1030-1","Kinnari-_-Archit-Pre-Wedding-45-686x1030-1","Kinnari-_-Archit-Pre-Wedding-48-686x1030-1","Kinnari-_-Archit-Pre-Wedding-51-686x1030-1","Kinnari-_-Archit-Pre-Wedding-53-686x1030-1","Kinnari-_-Archit-Pre-Wedding-54-687x1030-1","Kinnari-_-Archit-Pre-Wedding-57-1030x686-1","Kinnari-_-Archit-Pre-Wedding-58-1030x686-1","Kinnari-_-Archit-Pre-Wedding-59-686x1030-1","Kinnari-_-Archit-Pre-Wedding-63-686x1030-1","Kinnari-_-Archit-Pre-Wedding-66-686x1030-1","Kinnari-_-Archit-Pre-Wedding-72-1030x686-1","Kinnari-_-Archit-Pre-Wedding-75-686x1030-1","Kinnari-_-Archit-Pre-Wedding-114-1030x686-1","Kinnari-_-Archit-Pre-Wedding-134-1030x686-1","Kinnari-_-Archit-Pre-Wedding-148-686x1030-1","Kinnari-_-Archit-Pre-Wedding-160-1030x686-1","Kinnari-_-Archit-Pre-Wedding-161-1030x686-1"] },
    { slug: "anjali-deep", title: "Anjali & Deep", cover: "Anjali-_-Deep-Pre-Wedding-57-845x684-1", hero: "Anjali-_-Deep-Pre-Wedding-57-1030x686-1",
      story: "The brightest thing in life is companionship of the person whose presence makes you feel like a kid again – this is the feel Anjali brought to Deep!",
      imgs: ["Anjali-_-Deep-Pre-Wedding-65-687x1030-1","Anjali-_-Deep-Pre-Wedding-54-1030x687-2","Anjali-_-Deep-Pre-Wedding-61-1030x686-1","Anjali-_-Deep-Pre-Wedding-33-1030x687-1","Anjali-_-Deep-Pre-Wedding-77-1030x687-2","Anjali-_-Deep-Pre-Wedding-31-1030x686-1","Anjali-_-Deep-Pre-Wedding-68-1030x686-1","Anjali-_-Deep-Pre-Wedding-126-1030x687-1","Anjali-_-Deep-Pre-Wedding-49-1030x699-1","Anjali-_-Deep-Pre-Wedding-34-1030x687-2","Anjali-_-Deep-Pre-Wedding-32-1030x687-2","Anjali-_-Deep-Pre-Wedding-9-2-1030x687-1","Anjali-_-Deep-Pre-Wedding-87-1030x687-1","Anjali-_-Deep-Pre-Wedding-57-1030x686-1","Anjali-_-Deep-Pre-Wedding-70-687x1030-1"] }
  ],
  "commercial": [
    { slug: "hemal-crystal", title: "Hemal Crystal", cover: "Hemal-Crystal-1-1-845x684-1", hero: "Hemal-Crystal-19-1030x684-1", kind: "Product",
      story: "Crystals, pyramids and healing stones — product photography for Hemal Crystal with clean light and calm, tactile detail.",
      imgs: ["Hemal-Crystal-19-1030x684-1","Hemal-Crystal-433-1-686x1030-1","Hemal-Crystal-374-1030x686-1","Hemal-Crystal-343-1-1030x686-1","Hemal-Crystal-323-1030x666-1","Hemal-Crystal-308-1030x686-1","Hemal-Crystal-297-1030x686-1","Hemal-Crystal-238-1030x686-1","Hemal-Crystal-225-1-1030x686-1","Hemal-Crystal-210-1030x686-1","Hemal-Crystal-187-1030x686-1","Hemal-Crystal-128-1-1030x686-1","Hemal-Crystal-117-1030x686-1","Hemal-Crystal-105-1030x714-1","Hemal-Crystal-96-1030x686-1","Hemal-Crystal-89-1030x647-1","Hemal-Crystal-64-1-1030x686-1","Hemal-Crystal-21-1030x686-1","Hemal-Crystal-1-1-1030x686-1"] },
    { slug: "little-nida-kids-wear", title: "Little NIDA Kids Wear", cover: "Babywear-14-845x684-1", hero: "Babywear-7-1030x686-1", kind: "Kidswear",
      story: "A colourful kidswear campaign for Little NIDA — all play, personality and a lot of giggles.",
      imgs: ["Babywear-12-686x1030-1","Babywear-11-686x1030-1","Babywear-10-1-1030x686-1","Babywear-9-1030x620-1","Babywear-8-1030x715-1","Babywear-7-1030x686-1","Babywear-6-1-1030x771-1","Babywear-5-839x1030-1","Babywear-4-686x1030-1","Babywear-3-686x1030-1","Babywear-2-686x1030-1","Babywear-1-1-1030x638-1","Babywear-13-686x1030-1","Babywear-14-1030x686-Copy","Babywear-18-686x1030-1","Babywear-17-1-1030x914-1","Babywear-16-686x1030-2","Babywear-15-686x1030-2","Babywear-21-686x1030-1","Babywear-20-686x1030-1","Babywear-19-686x1030-1"] },
    { slug: "neva-jewellery", title: "Neva Jewellery", cover: "Jewellery-8-1-845x684-1", hero: "Jewellery-15-1030x686-1", kind: "Jewellery",
      story: "Sparkle, texture and scale — jewellery photography for Neva, from studio packshots to styled campaign frames.",
      imgs: ["Jewellery-17-1030x686-1","Jewellery-16-1030x686-1","Jewellery-15-1030x686-1","Jewellery-14-1030x686-1","Jewellery-13-1-1030x825-1","Jewellery-12-1030x824-1","Jewellery-11-1-1030x824-1","Jewellery-10-1030x825-1","Jewellery-9-1030x824-1","Jewellery-8-1-1030x824-1","Jewellery-7-1030x824-1","Jewellery-6-1030x824-1","Jewellery-5-1030x825-1","Jewellery-4-1-1030x824-1","Jewellery-3-1030x824-1","Jewellery-2-1030x824-1","Jewellery-1-1030x1030-1","Jewellery-20-686x1030-1","Jewellery-19-686x1030-1","Jewellery-18-686x1030-1","Jewellery-22-585x1030-1","Jewellery-21-1030x647-1","Jewellery-23-624x1030-1"] },
    { slug: "old-school-chocolatier", title: "Old School Chocolatier", cover: "Old-School-Chocolate-7-845x684-1", hero: "Old-School-Chocolate-12-1030x824-1", kind: "Food",
      story: "Handmade chocolates, nuts and cocoa — food photography for Old School Chocolatier that makes you want to reach into the frame.",
      imgs: ["Old-School-Chocolate-11-824x1030-1","Old-School-Chocolate-12-1030x824-1","Old-School-Chocolate-13-1030x824-1","Old-School-Chocolate-14-824x1030-1","Old-School-Chocolate-15-824x1030-1","Old-School-Chocolate-16-1030x948-1","Old-School-Chocolate-17-1-1030x824-1","Old-School-Chocolate-18-1030x824-1","Old-School-Chocolate-19-686x1030-1","Old-School-Chocolate-20-1-1030x824-1","Old-School-Chocolate-21-824x1030-1","Old-School-Chocolate-10-824x1030-1","Old-School-Chocolate-4-1030x824-1","Old-School-Chocolate-5-824x1030-1","Old-School-Chocolate-6-1-1030x824-1","Old-School-Chocolate-7-1030x824-1","Old-School-Chocolate-8-1-1030x824-1","Old-School-Chocolate-9-824x1030-1","Old-School-Chocolate-1-1-824x1030-1","Old-School-Chocolate-2-579x1030-1","Old-School-Chocolate-3-686x1030-1"] }
  ]
};

// New Born, Kid's & Maternity — the live menu item has no gallery page; these are the
// studio's real kids photographs (incl. the Little NIDA campaign).
export const KIDS = ["BBS08082-300x300-1","Babywear-5-839x1030-1","Babywear-12-686x1030-1","Babywear-3-686x1030-1","Babywear-19-686x1030-1","Babywear-11-686x1030-1","Babywear-4-686x1030-1","Babywear-13-686x1030-1","Babywear-20-686x1030-1","Babywear-7-1030x686-1"];

/* ---------------- Blog (same slugs as the live site) ---------------- */
export const POSTS = [
  { slug: "our-bride-you-wouldnt-wanna-miss", title: "Our bride, you wouldn't wanna MISS!", cat: "Wedding", date: "2026-08-14",
    cover: "Maitri-_-Karan-Reception-121", coverW: 1469, coverH: 980,
    excerpt: "Childhood friends turned best friends turned life partners — the love story of Maitri & Karan.",
    body: [
      "<blockquote>“Childhood friends turned best friends turned life partners”</blockquote>",
      "Then what's so crazy about this love story of our Viral Bride Maitri & her beau Karan?",
      "Maitri & Karan were friends since childhood & as the old saying goes “the best relationships start off as friendships first”, Maitri developed a liking for Karan however Karan was hesitant & did not respond. After ages, while our bride was to be shifted abroad for her studies, Karan longed back for her & got in touch with her randomly – Maitri turned tables & refused to speak to him.",
      "But destiny had its own role to play – Maitri & Karan resumed conversation & turned into best of friends – in the process of friends to best friends, Karan fell in love with our cutest Maitri who again refused to take it forward – but cupid played them & they finally decided to get married after 3 years of a long distance relationship.",
      "Trials – Errors – Refusals – Falling in LOVE – we couldn't be happier than being a part of their fairytale.",
      "Isn't that the most romantic story? See it for yourself with these beautiful pictures."
    ], gallery: null, link: "/photography/wedding/" },
  { slug: "anjali-deep", title: "Anjali & Deep", cat: "Pre-Wedding", date: "2026-08-14", project: ["pre-wedding", "anjali-deep"] },
  { slug: "jheel-viral", title: "Jheel & Viral", cat: "Pre-Wedding", date: "2026-08-14", project: ["pre-wedding", "jheel-viral"] },
  { slug: "kinnari-archit", title: "Kinnari & Archit", cat: "Pre-Wedding", date: "2026-08-14", project: ["pre-wedding", "kinnari-archit"] },
  { slug: "komal-fenil", title: "Komal & Fenil", cat: "Pre-Wedding", date: "2026-08-14", project: ["pre-wedding", "komal-fenil"] },
  { slug: "hemal-crystal", title: "Hemal Crystal", cat: "Commercial", date: "2026-08-14", project: ["commercial", "hemal-crystal"] },
  { slug: "little-nida-kids-wear", title: "Little NIDA Kids Wear", cat: "Commercial", date: "2026-08-14", project: ["commercial", "little-nida-kids-wear"] },
  { slug: "neva-jewellery", title: "Neva Jewellery", cat: "Commercial", date: "2026-08-14", project: ["commercial", "neva-jewellery"] },
  { slug: "old-school-chocolatier", title: "Old School Chocolatier", cat: "Commercial", date: "2026-08-14", project: ["commercial", "old-school-chocolatier"] }
];

/* ---------------- Films (YouTube — live pages first, then more from the channel) ---------------- */
const f = (id, title, type) => ({ id, title, type });
export const FILMS = {
  highlights: { title: "Highlights", intro: "Five-to-eight-minute wedding highlight films — the whole celebration, told like a movie.", live: [
      f("HdpqcPCR6mc", "Yesha & Sutej", "Highlight"), f("fs3DjvF0pKk", "Shruti & Manan", "Highlight"), f("Egazdq8nXHs", "Aditya & Trishala", "Highlight"), f("-qONDrJdxIg", "Juhi & Kanishk", "Highlight")],
    more: [f("7ZCn_nIbpk4","Mihir & Kasvi","Highlight"), f("haiOf3EVTrM","Siddhant & Yashoda","Highlight"), f("3ZeRKVS0ibE","Krina & Harsh","Highlight"), f("AEb02UESHT8","Harsh & Krina","Engagement highlight"), f("0RtWq-N7i8E","Meet & Bhavya","Highlight"), f("_ZywY7sDRTI","Meeti & Viral","Highlight"), f("4wfrcsodzpI","Rohan & Sneha","Highlight"), f("SXcg3JDW3Ko","Nikunj & Mrunmayee","Highlight"), f("621MCsi3Rew","Nihal & Siddhi","Highlight"), f("Ywf3g_YPaFc","Naishaa & Krishan","Highlight"), f("NmAB-heoptE","Darshil & Jinisha","Highlight"), f("Iao9GmlVGaM","Harsh & Pooja","Highlight"), f("yl__1ajq3LY","Kunal & Jeel","Highlight"), f("dX_1DGVHfQo","Miloni & Ruchin","Highlight"), f("FKpv2I0LQyo","Khudaija & Nehal","Highlight"), f("jFVnzicH3Q4","Khyati & Aaditya","Highlight"), f("KIFN4fi1Xc4","Shamola & Aishwar","Highlight"), f("80znUDQR7VM","Aishwarya & Sushant","Highlight"), f("NUGZKV1z4Oc","Tejas & Aditi","Highlight"), f("-SBG13ZycQw","Pratik & Aayushi","Highlight"), f("fILovLkvkTE","Prakhar & Saloni","Highlight"), f("JAfaocdF2Xw","Ruchi & Kaivan","Highlight"), f("NvzqAMVShrI","Brij & Ruchi","Highlight"), f("S6w_l2BVvUM","Aastha & Peter","Highlight"), f("SyBZxkfwLjM","Himanshi & Ashay","Highlight"), f("D1FFnQRaq7Q","Mansi & Rushi","Highlight"), f("4A_Kgf9g7o0","Archit & Dhwani","Highlight"), f("BQxDYWMkY80","Sohil & Lehar","Highlight"), f("fhXbI_x4yW8","Siddharth & Minal","Highlight")] },
  "wedding-teasers": { title: "Wedding Teasers", intro: "One-minute teasers and trailers — the first look couples share with the world.", live: [
      f("givnj6gJ7OM", "Yesha & Sutej", "Teaser"), f("DEWXGUQEotM", "Riya & Purav", "Teaser"), f("TWwQqUwuSw8", "Trishula & Aditya", "Teaser")],
    more: [f("gheyBvsSxEU","Rushit & Saloni","Teaser"), f("5IKVtG1SAZs","Rushit & Saloni","HD trailer"), f("zZVFbigqCg8","Rushit & Saloni","BB special edit"), f("J5zE2QhIqjM","Raja & Vivian","Teaser"), f("M-868xUujXc","Raja & Vivian","Destination wedding trailer"), f("OVZ9slZWy_8","Krina & Harsh","Teaser"), f("GEaAyVliSf8","Udit & Krishna","Teaser"), f("MuP6reoOUK4","Bhavin & Khushbu","Teaser"), f("969E3ls5-Ls","Samarth & Subhalipsa","Teaser"), f("QeHkfxMOX3o","Nikunj & Mrunmayee","Teaser"), f("3o6K1Sgd27o","Nihal & Siddhi","Teaser"), f("aJmnHlwdLfA","Kunal & Anushka","Teaser"), f("J5SxpxIxCx0","Drashil & Jinisha","Teaser"), f("lHGkUMypJnM","Saloni & Manan","Teaser"), f("P43D_XRBwcQ","Saloni & Manan","HD trailer"), f("PoKe9uLxEQI","Kanan & Chinmay","Trailer"), f("RWSJDyhWp_A","Harsh & Pooja","Teaser"), f("CR50R_D4aH8","Miloni & Ruchin","Teaser"), f("wluL1I0am7Q","Nit & Drashti","Teaser"), f("Dg4xo3VhYTc","Ushra & Sahil","Teaser"), f("wBoYoUb5XCI","Nehal & Khudaija","Teaser"), f("MFVSD4uqUQI","Ketan & Riya","Teaser"), f("fGsOt3Ska_c","Khyati & Aaditya","Teaser"), f("QWLmv9xwHo4","Aishwar & Shamola","Teaser"), f("sTxr9YIGAsY","Aishwarya & Sushant","Teaser"), f("lWujFtLWfqA","Tejas & Aditi","Teaser"), f("L81ozYP395w","Prakhar & Saloni","Teaser"), f("mCe9YxTRnes","Yashvi & Ankit","Teaser"), f("Dv7rmUWuceQ","Varun & Anika","Teaser"), f("wsPE-QNFfG4","Abhinav & Krishna","Teaser"), f("AQEy3oD8vPo","Brij & Ruchi","Teaser"), f("rkoc4wpS4CY","Aastha & Peter","Teaser"), f("fCehY-UULBU","Aakash & Sachi","Teaser"), f("B7PtYa8pchA","Himanshi & Ashay","Teaser"), f("a0QVuPwKV0Q","Mansi & Rushi","Teaser"), f("M-PHthIJyT4","Sohil & Lehar","Teaser"), f("u6V8p52D5Bc","Archit & Dhwani","Teaser"), f("oKN7WTKf4qs","Bhavya & Kinjal","Teaser"), f("r7VASYjQ3lg","Mihir & Kasvi","Teaser")] },
  "pre-wedding-films": { title: "Pre Wedding Films", intro: "Conceptualised pre-wedding films — scripted, styled and shot like short cinema.", live: [
      f("APTzgSdj55c", "Pratik & Deepika", "Pre-wedding film"), f("6JU4T0yAClk", "Abhishek & Shraddha", "Pre-wedding film"), f("Xzu7hG8G73U", "Jigar & Tanvi", "Pre-wedding film")],
    more: [f("5VBuqTkxPqI","Parth x Siddhi","Pre-wedding film"), f("0z5LFJ-e5GA","Pratik & Sonam","Pre-wedding teaser")] },
  "miscellaneous-films": { title: "Miscellaneous Films", intro: "Documentaries, full-length wedding films, baby showers and birthdays.", live: [
      f("64JuG-aOHsY", "Milind & Niyati", "Documentary"), f("F2kh1EyoaNQ", "Ravi & Karishma", "Documentary")],
    more: [f("piG_I9l8cAY","Rushit & Saloni","Wedding film"), f("Sh0iDxYDZ2U","Kanan & Chinmay","Wedding film"), f("mFR4pDwqK0k","Tejas & Aditi","Wedding film"), f("Z8QHsFUyUok","Aakash & Saachi","Wedding film"), f("e2e8fX0E8FA","Sohil & Lehar","Wedding film"), f("roCHTfQukqE","Prisha","Baby shower"), f("_dUMOSohpvY","Meera","Baby shower"), f("YpmziIQhPFI","Mayra","Birthday party"), f("FLpBzQF6Yaw","Brij & Ruchi","Wedding reel")] }
};

/* ---------------- Reviews (verbatim excerpts, attributed) ---------------- */
export const REVIEWS = [
  { name: "Shubham Mehta", src: "Google", text: "Understood the brief, were great at execution and deliverables matched the expectations." },
  { name: "Meet Vasa", src: "Google", text: "We loved the candid shots and how effortlessly you captured the emotions of the day." },
  { name: "Akansha Gupta", src: "Google", text: "They brought so much creativity and joy to our special day." },
  { name: "Niyati Shah", src: "WedMeGood", text: "They were on their toes and made sure to understand us as individuals." },
  { name: "Abhijeet Gupta", src: "WedMeGood", text: "Their hallmarks are professionalism, enthusiasm, a partner approach and unfailing energy." },
  { name: "Dhruvi", src: "WedMeGood", text: "They shot my sister's wedding and they were such beautiful pictures." },
  { name: "Hetal Thakkar", src: "WedMeGood", text: "They're very creative. Had an amazing experience." }
];

/* ---------------- Customer review videos ----------------
   No client review videos are published on the studio's YouTube channel yet.
   Add them here (YouTube or Shorts IDs) and rebuild — the home page switches from
   written-review cards to playable video reviews automatically.
   e.g. { id: "XXXXXXXXXXX", name: "Couple name", event: "Wedding, 2025", quote: "Short line from the video" } */
export const REVIEW_VIDEOS = [];
