import mongoose from "mongoose";
const { Schema, model } = mongoose;
const Mixed = Schema.Types.Mixed;
const opts = { timestamps: true, minimize: false };

// Sub-documents use _id:false — images are addressed by position (and it keeps documents portable).
const ImageSchema = new Schema({ url: { type: String, required: true }, alt: { type: String, default: "" } }, { _id: false });
const SeoSchema = new Schema({ title: String, description: String, ogImage: String }, { _id: false });

/* Site-wide settings (single document, key "site") */
export const Setting = model("Setting", new Schema({
  key: { type: String, default: "site", index: true },
  data: { type: Mixed, default: {} }
}, opts));

/* Page content: SEO + hero + free-form sections (edited through schema-driven forms in admin) */
export const Page = model("Page", new Schema({
  key: { type: String, required: true, index: true },
  label: String,
  seo: { type: SeoSchema, default: {} },
  hero: { type: Mixed, default: {} },
  sections: { type: Mixed, default: {} }
}, opts));

/* Photography projects / galleries */
export const Project = model("Project", new Schema({
  category: { type: String, enum: ["wedding", "pre-wedding", "commercial", "kids"], required: true, index: true },
  slug: { type: String, required: true, index: true },
  title: { type: String, required: true },
  kind: { type: String, default: "" },
  story: { type: String, default: "" },
  cover: { type: String, default: "" },
  hero: { type: String, default: "" },
  images: { type: [ImageSchema], default: [] },
  order: { type: Number, default: 0 },
  published: { type: Boolean, default: true },
  seo: { type: SeoSchema, default: {} }
}, opts));

/* Films (YouTube) */
export const Film = model("Film", new Schema({
  category: { type: String, enum: ["highlights", "wedding-teasers", "pre-wedding-films", "miscellaneous-films"], required: true, index: true },
  youtubeId: { type: String, required: true },
  title: { type: String, required: true },
  type: { type: String, default: "" },
  featured: { type: Boolean, default: false },   // shown on the home page
  pinned: { type: Boolean, default: false },     // shown at the top of its films page
  order: { type: Number, default: 0 },
  published: { type: Boolean, default: true },
  // filled in by the YouTube checker / channel sync (server/lib/youtube.mjs)
  status: { type: String, enum: ["unknown", "ok", "no-embed", "unavailable"], default: "unknown", index: true },
  statusReason: { type: String, default: "" },   // why it can't play, as reported by YouTube (shown in Admin › Films)
  checkedAt: Date,
  publishedAt: Date,                             // upload date on YouTube
  ytTitle: { type: String, default: "" },         // original YouTube title
  source: { type: String, default: "manual" }     // manual | seed | youtube
}, opts));

/* Reviews — written testimonials and/or video reviews */
export const Review = model("Review", new Schema({
  name: { type: String, required: true },
  source: { type: String, default: "Google" },
  text: { type: String, default: "" },
  rating: { type: Number, default: 5, min: 1, max: 5 },
  event: { type: String, default: "" },
  photo: { type: String, default: "" },
  youtubeId: { type: String, default: "" },   // video review on YouTube / Shorts
  videoUrl: { type: String, default: "" },    // or an uploaded MP4 from the media library
  poster: { type: String, default: "" },
  featured: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  published: { type: Boolean, default: true }
}, opts));

/* Blog posts */
export const Post = model("Post", new Schema({
  slug: { type: String, required: true, index: true },
  title: { type: String, required: true },
  category: { type: String, default: "Wedding" },
  date: { type: String, default: () => new Date().toISOString().slice(0, 10) },
  excerpt: { type: String, default: "" },
  body: { type: String, default: "" },          // plain text: blank line = new paragraph, "> " = quote
  cover: { type: String, default: "" },
  project: { category: String, slug: String },  // optional linked gallery
  gallery: { type: [ImageSchema], default: [] },
  published: { type: Boolean, default: true },
  seo: { type: SeoSchema, default: {} }
}, opts));

/* Media library (uploaded or imported files) */
export const Media = model("Media", new Schema({
  type: { type: String, enum: ["image", "video", "file"], default: "image" },
  url: { type: String, required: true },
  filename: String, mime: String, size: Number, width: Number, height: Number,
  variants: { type: [new Schema({ w: Number, url: String }, { _id: false })], default: [] },
  alt: { type: String, default: "" },
  source: { type: String, default: "" },
  folder: { type: String, default: "" }
}, opts));

/* Enquiries / leads */
export const Enquiry = model("Enquiry", new Schema({
  name: String, lastName: String, email: String, phone: String,
  eventType: String, date: String, endDate: String, location: String, guests: String, story: String,
  service: String, form: String, page: String,
  status: { type: String, enum: ["new", "contacted", "quoted", "booked", "closed", "spam"], default: "new", index: true },
  notes: { type: String, default: "" },
  ip: String, ua: String
}, opts));

/* Admin users */
export const User = model("User", new Schema({
  email: { type: String, required: true, index: true, lowercase: true, trim: true },
  name: { type: String, default: "" },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["admin", "editor"], default: "admin" },
  lastLogin: Date
}, opts));

/* Small key/value store (e.g. generated VAPID keys for push notifications) */
export const Meta = model("Meta", new Schema({
  key: { type: String, required: true, unique: true },
  value: Mixed
}, opts));

/* Push notification subscriptions for the installable admin app (PWA) */
export const PushSub = model("PushSub", new Schema({
  endpoint: { type: String, required: true, unique: true },
  keys: { p256dh: String, auth: String },
  user: String,
  ua: { type: String, default: "" }
}, opts));

export const MODELS = { projects: Project, films: Film, reviews: Review, posts: Post, pages: Page, media: Media, enquiries: Enquiry, users: User };
