/**
 * Content schema for every page — drives the admin "Pages & Sections" editor.
 * Field types: text | textarea | rich (text with *italic* and new lines) | image | video | url | link | number | boolean | select | list
 * `list` fields have an `item` array describing each row.
 */
const hero = { id: "hero", label: "Hero", fields: [
  { key: "eyebrow", label: "Small label above title", type: "text" },
  { key: "title", label: "Title (use *word* for italic, new line = new line)", type: "rich" },
  { key: "sub", label: "Sub-heading", type: "textarea" },
  { key: "image", label: "Hero image", type: "image" },
  { key: "mobileImage", label: "Mobile hero image (portrait, optional)", type: "image" },
  { key: "video", label: "Background video (optional, desktop only)", type: "video" }
]};
const cta = { id: "cta", label: "Call-to-action band", fields: [
  { key: "text", label: "Headline", type: "text" },
  { key: "sub", label: "Sub text", type: "text" },
  { key: "label", label: "Button label", type: "text" },
  { key: "service", label: "Pre-selected service", type: "select", options: ["", "Wedding", "Candid Wedding", "Pre-Wedding", "Wedding Films", "Maternity", "Newborn & Kids", "Events", "Commercial", "Food & Jewellery", "Photo Booth"] }
]};
const intro = { id: "intro", label: "Intro text", fields: [{ key: "text", label: "Intro paragraph", type: "textarea" }] };
const FILTERS = ["wedding", "prewedding", "maternity", "kids", "events", "commercial"];

export const SECTION_DEFS = {
  home: { label: "Home page", sections: [
    { id: "hero", label: "Hero", fields: [
      { key: "eyebrow", label: "Small label", type: "text" },
      { key: "title", label: "Title (use *word* for italic, one line per row)", type: "rich" },
      { key: "sub", label: "Sub-heading", type: "textarea" },
      { key: "ctaPrimary", label: "Primary button", type: "text" },
      { key: "ctaSecondary", label: "Secondary button", type: "text" },
      { key: "image", label: "Hero image (desktop, landscape)", type: "image" },
      { key: "mobileImage", label: "Hero image (mobile, portrait)", type: "image" },
      { key: "video", label: "Background video (optional, desktop)", type: "video" }
    ]},
    { id: "statement", label: "Opening statement", fields: [
      { key: "title", label: "Statement (one line per row, *italic*)", type: "rich" },
      { key: "note", label: "Note", type: "textarea" },
      { key: "image", label: "Image", type: "image" }
    ]},
    { id: "stories", label: "Signature stories (portfolio)", fields: [
      { key: "eyebrow", label: "Label", type: "text" },
      { key: "title", label: "Title", type: "rich" },
      { key: "items", label: "Stories", type: "list", item: [
        { key: "title", label: "Title", type: "text" },
        { key: "catLabel", label: "Category label", type: "text" },
        { key: "cats", label: "Filter categories", type: "multiselect", options: FILTERS },
        { key: "line", label: "Tag line", type: "text" },
        { key: "image", label: "Main image", type: "image" },
        { key: "subImage", label: "Overlapping image (optional)", type: "image" },
        { key: "link", label: "Link", type: "link" }
      ]},
      { key: "emptyTitle", label: "Maternity empty-state title", type: "text" },
      { key: "emptyText", label: "Maternity empty-state text", type: "textarea" }
    ]},
    { id: "journeys", label: "Love stories (horizontal scroll)", fields: [
      { key: "eyebrow", label: "Label", type: "text" },
      { key: "title", label: "Title", type: "rich" },
      { key: "cards", label: "Cards", type: "list", item: [
        { key: "title", label: "Title", type: "text" }, { key: "text", label: "Text", type: "textarea" },
        { key: "tag", label: "Tag", type: "text" }, { key: "image", label: "Image", type: "image" },
        { key: "tall", label: "Portrait card", type: "boolean" }, { key: "link", label: "Link", type: "link" }
      ]},
      { key: "ctaTitle", label: "Last card headline", type: "text" }
    ]},
    { id: "philosophy", label: "Why Busy Bee", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" },
      { key: "lead", label: "Lead paragraph", type: "textarea" }, { key: "text", label: "Second paragraph", type: "textarea" },
      { key: "principles", label: "Principles", type: "list", item: [
        { key: "title", label: "Title", type: "text" }, { key: "text", label: "Text", type: "textarea" }, { key: "image", label: "Image", type: "image" }
      ]}
    ]},
    { id: "services", label: "Services index", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "intro", label: "Intro", type: "textarea" },
      { key: "items", label: "Services", type: "list", item: [
        { key: "name", label: "Name", type: "text" }, { key: "desc", label: "Description", type: "text" },
        { key: "image", label: "Hover image", type: "image" }, { key: "link", label: "Link", type: "link" }
      ]},
      { key: "note", label: "Note under list", type: "text" }
    ]},
    { id: "films", label: "Films section", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }] },
    { id: "reviews", label: "Customer reviews", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "note", label: "Note (when no video reviews)", type: "text" }] },
    { id: "experience", label: "The Busy Bee experience", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" },
      { key: "steps", label: "Steps", type: "list", item: [{ key: "title", label: "Title", type: "text" }, { key: "text", label: "Text", type: "textarea" }, { key: "image", label: "Image", type: "image" }] }
    ]},
    { id: "about", label: "About teaser", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" },
      { key: "lead", label: "Lead", type: "textarea" }, { key: "text", label: "Text", type: "textarea" }, { key: "image", label: "Image", type: "image" }
    ]},
    { id: "bts", label: "Behind the frame", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "sub", label: "Sub text", type: "textarea" },
      { key: "items", label: "Photos", type: "list", item: [{ key: "image", label: "Image", type: "image" }, { key: "alt", label: "Alt text", type: "text" }, { key: "caption", label: "Caption", type: "text" }] }
    ]},
    { id: "booth", label: "Photo booth", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "text", label: "Text", type: "textarea" },
      { key: "marquee", label: "Marquee words (comma separated)", type: "text" },
      { key: "images", label: "Photos (3)", type: "list", item: [{ key: "image", label: "Image", type: "image" }, { key: "alt", label: "Alt text", type: "text" }] }
    ]},
    { id: "testimonials", label: "Testimonial slider", fields: [
      { key: "eyebrow", label: "Label", type: "text" },
      { key: "images", label: "Background photos (one per quote)", type: "list", item: [{ key: "image", label: "Image", type: "image" }] }
    ]},
    { id: "proof", label: "Trust numbers", fields: [
      { key: "items", label: "Items", type: "list", item: [{ key: "value", label: "Big value", type: "text" }, { key: "suffix", label: "Small suffix", type: "text" }, { key: "label", label: "Label", type: "text" }] }
    ]},
    { id: "insta", label: "Instagram wall", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" },
      { key: "tiles", label: "Tiles", type: "list", item: [{ key: "image", label: "Image", type: "image" }, { key: "label", label: "Label", type: "text" }, { key: "alt", label: "Alt", type: "text" }] }
    ]},
    { id: "journal", label: "Journal", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }] },
    { id: "location", label: "Location", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "text", label: "Text", type: "textarea" }] },
    { id: "faq", label: "FAQ", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" },
      { key: "items", label: "Questions", type: "list", item: [{ key: "q", label: "Question", type: "text" }, { key: "a", label: "Answer", type: "textarea" }] }
    ]},
    { id: "enquire", label: "Enquiry section", fields: [
      { key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "sub", label: "Sub text", type: "text" }, { key: "image", label: "Background image", type: "image" }
    ]}
  ]},
  about: { label: "About Us", sections: [hero,
    { id: "story", label: "Our story", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "lead", label: "Lead", type: "textarea" }, { key: "text", label: "Text", type: "textarea" }] },
    { id: "feature", label: "Why choose us", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }, { key: "text", label: "Text (blank line = new paragraph)", type: "textarea" }, { key: "image", label: "Image", type: "image" }] },
    { id: "cards", label: "Specialities", fields: [{ key: "items", label: "Cards", type: "list", item: [{ key: "title", label: "Title", type: "text" }, { key: "text", label: "Text", type: "textarea" }, { key: "image", label: "Image", type: "image" }] }] },
    cta] },
  wedding: { label: "Photography · Wedding", sections: [hero, intro, cta] },
  "pre-wedding": { label: "Photography · Pre Wedding", sections: [hero, intro, cta] },
  commercial: { label: "Photography · Commercial", sections: [hero, intro, cta] },
  kids: { label: "Photography · New Born, Kid's & Maternity", sections: [hero, intro, cta] },
  highlights: { label: "Films · Highlights", sections: [hero, cta] },
  "wedding-teasers": { label: "Films · Wedding Teasers", sections: [hero, cta] },
  "pre-wedding-films": { label: "Films · Pre Wedding Films", sections: [hero, cta] },
  "miscellaneous-films": { label: "Films · Miscellaneous", sections: [hero, cta] },
  blog: { label: "Blog", sections: [hero, cta] },
  contact: { label: "Contact Us", sections: [hero, { id: "form", label: "Form heading", fields: [{ key: "eyebrow", label: "Label", type: "text" }, { key: "title", label: "Title", type: "rich" }] }] }
};

export const SETTINGS_DEF = [
  { id: "business", label: "Business", fields: [
    { key: "name", label: "Business name", type: "text" }, { key: "founders", label: "Founders (comma separated)", type: "text" },
    { key: "logoUrl", label: "Website logo (header, footer, Google) — PNG/SVG with transparent background", type: "image" }, { key: "logoDarkUrl", label: "Logo version for dark backgrounds (optional — the header and footer are dark)", type: "image" }, { key: "logoOnDark", label: "If there is no dark version", type: "select", options: ["original", "white"] }, { key: "cursorLogo", label: "Mouse cursor logo (small SVG/PNG — empty = the website logo)", type: "image" }, { key: "ogImage", label: "Default share image", type: "image" }
  ]},
  { id: "contact", label: "Contact", fields: [
    { key: "phone", label: "Phone (display)", type: "text" }, { key: "phoneHref", label: "Phone (dial, e.g. +919699577832)", type: "text" },
    { key: "emails", label: "Emails shown on the site (comma separated)", type: "text" }
  ]},
  { id: "whatsapp", label: "WhatsApp chat button", fields: [
    { key: "whatsapp", label: "WhatsApp chat number — digits with country code, e.g. 919699577832", type: "text" },
    { key: "whatsappTemplate", label: "First message visitors send ({service} becomes the service they were looking at)", type: "textarea" }
  ]},
  { id: "autoReply", label: "Thank-you & auto-reply to the person who enquired", fields: [
    { key: "thankYouTitle", label: "Thank-you heading on the website after sending ({name} = their first name)", type: "text" },
    { key: "thankYouText", label: "Thank-you text on the website", type: "textarea" },
    { key: "autoReplyEmail", label: "Send an automatic thank-you email (needs SMTP in .env and an email in the form)", type: "select", options: ["yes", "no"] },
    { key: "autoReplySubject", label: "Email subject ({name}, {service})", type: "text" },
    { key: "autoReplyBody", label: "Email / WhatsApp message ({name}, {service}, {phone} = studio phone)", type: "textarea" },
    { key: "autoReplyWhatsapp", label: "Also send it on WhatsApp (needs WhatsApp Cloud API keys in .env)", type: "select", options: ["no", "yes"] }
  ]},
  { id: "bookings", label: "Bookings & date availability", fields: [
    { key: "maxEventsPerDay", label: "How many events your team can cover on one day (the enquiry form shows “available / few slots left / booked” for the chosen date)", type: "number" },
    { key: "blockedDates", label: "Dates you are not available (YYYY-MM-DD, comma separated)", type: "textarea" },
    { key: "reviewMessage", label: "Message when asking a happy client for a Google review ({name}, {link})", type: "textarea" }
  ]},
  { id: "leadAlerts", label: "Lead alerts — who gets told about every new enquiry", fields: [
    { key: "notifyEmail", label: "Email(s) for new enquiries (comma separated)", type: "text" },
    { key: "leadAlerts", label: "People to alert", type: "list", item: [
      { key: "name", label: "Name", type: "text" },
      { key: "email", label: "Email (optional)", type: "text" },
      { key: "whatsapp", label: "WhatsApp number with country code (optional)", type: "text" },
      { key: "callmebotKey", label: "CallMeBot API key for this number (free — needed for WhatsApp alerts)", type: "text" },
      { key: "active", label: "Send alerts", type: "select", options: ["yes", "no"] }
    ] },
    { key: "leadWebhook", label: "Webhook URL (optional — Zapier / Make / WhatsApp Business tool receives every lead as JSON)", type: "url" }
  ]},
  { id: "address", label: "Address & map", fields: [
    { key: "address.line1", label: "Address line 1", type: "text" }, { key: "address.line2", label: "Address line 2", type: "text" },
    { key: "address.city", label: "City", type: "text" }, { key: "address.region", label: "State", type: "text" }, { key: "address.postal", label: "PIN code", type: "text" },
    { key: "geo.lat", label: "Latitude", type: "number" }, { key: "geo.lng", label: "Longitude", type: "number" },
    { key: "mapsCid", label: "Google Maps place CID", type: "text" }
  ]},
  { id: "hours", label: "Hours", fields: [{ key: "hours", label: "Opening hours", type: "list", item: [{ key: "days", label: "Days", type: "text" }, { key: "time", label: "Time", type: "text" }] }] },
  { id: "ratings", label: "Ratings", fields: [
    { key: "ratings.google.value", label: "Google rating", type: "text" }, { key: "ratings.google.count", label: "Google review count", type: "number" }, { key: "ratings.google.url", label: "Google reviews link", type: "url" },
    { key: "ratings.wedmegood.value", label: "WedMeGood rating", type: "text" }, { key: "ratings.wedmegood.count", label: "WedMeGood review count", type: "number" }, { key: "ratings.wedmegood.url", label: "WedMeGood link", type: "url" }
  ]},
  { id: "social", label: "Social links", fields: [{ key: "social", label: "Profiles", type: "list", item: [{ key: "name", label: "Name", type: "text" }, { key: "url", label: "URL", type: "url" }, { key: "icon", label: "Icon", type: "select", options: ["instagram", "youtube", "facebook", "vimeo", "linkedin", "pinterest", "x"] }] }] },
  { id: "marketing", label: "Tracking & lead popup", fields: [
    { key: "analytics.ga4Id", label: "Google Analytics 4 ID", type: "text" }, { key: "analytics.gtmId", label: "Google Tag Manager ID", type: "text" }, { key: "analytics.metaPixelId", label: "Meta Pixel ID", type: "text" },
    { key: "leadPopupDelay", label: "Open enquiry popup after (seconds, 0 = off)", type: "number" }
  ]}
];
