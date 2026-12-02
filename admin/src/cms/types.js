// How each content type appears in the admin: wording, list columns and where it shows on the site.
// The fields themselves come from shared/content.js.
import { articleTags, contentTypes, publicationSections } from "../../../shared/content.js";

// The public website, for preview links. In development it runs on its own port; in production it is
// served from the same domain as the admin.
export const SITE_URL = import.meta.env.DEV ? "http://localhost:5173/ftcci" : "/ftcci";

const day = (iso) => (iso ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)) : "");

export const collectionTypes = {
  event: {
    nav: "Events",
    title: "Events",
    intro: "Manage and publish upcoming and past events. Events move to Past Events after their date; archive one to keep it only in the archive.",
    add: "Add New Event",
    addIntro: "Fill in the event details below. You can save it as a draft and publish it later.",
    path: (doc) => `/events/${doc.slug}`,
    preview: true,
    // `lines` columns show each value on its own line with an icon (calendar, clock, pin in sections.js).
    columns: [
      { label: "Category", value: (d) => d.category, pill: true },
      { label: "Date & Time", lines: (d) => [["calendar", day(d.date)], ["clock", d.startTime]] },
      { label: "Venue", lines: (d) => [["pin", d.venue]] },
    ],
    sub: (d) => d.subtitle,
  },
  article: {
    nav: "Latest News",
    title: "Latest News",
    intro: "FTCCI's representations to government, press notes, government orders and notifications, and news. They appear on the home page and the Media page.",
    add: "Add news",
    addIntro: "Add a representation, press note, government order or notification, or a news story.",
    path: (doc) => `/media/news/${doc.slug}`,
    preview: true,
    columns: [
      { label: "Type", value: (d) => articleTags[d.tag] ?? d.tag, pill: true },
      { label: "Date", value: (d) => day(d.date) },
    ],
    sub: (d) => d.excerpt,
  },
  achievement: {
    nav: "Achievements",
    title: "Achievements",
    intro: "FTCCI's achievements for its members, shown newest first on the Achievements page (the gold button in the website's header). Each has a photo, a one-line title and two lines about it.",
    add: "Add Achievement",
    addIntro: "Add a photo, a one-line title, the date and two lines about it.",
    path: () => "/achievements",
    columns: [{ label: "Date", value: (d) => day(d.date) }],
    sub: (d) => d.text,
  },
  publication: {
    nav: "Publications",
    title: "Publications",
    intro: "Reports and studies on the Publications page. Use the arrows to change the order they appear in.",
    add: "Upload Publication",
    addIntro: "Add and manage FTCCI publications, reports and downloads.",
    path: () => "/knowledge/publications",
    orderable: true,
    columns: [
      { label: "Section", value: (d) => publicationSections[d.section], pill: true },
      { label: "Shown as", value: (d) => d.meta },
    ],
  },
  review: {
    nav: "FTCCI Review",
    title: "FTCCI Review",
    intro: "Weekly issues of the FTCCI Review. Add each new issue with its PDF and cover.",
    add: "Add Review Issue",
    addIntro: "Upload the issue PDF and its cover. Publish it to put it on the Knowledge Centre.",
    path: () => "/knowledge/ftcci-review",
    columns: [{ label: "Issue date", value: (d) => day(d.date) }],
  },
  vacancy: {
    nav: "Careers",
    title: "Careers",
    intro: "Open positions shown on the Careers page. Archive a vacancy once it is filled.",
    add: "Add Vacancy",
    addIntro: "Describe the role and how to apply.",
    path: () => "/careers",
    orderable: true,
    columns: [
      { label: "Location", value: (d) => d.location },
      { label: "Apply by", value: (d) => day(d.closes) },
    ],
  },
  policy: {
    nav: "Policies",
    title: "Policies",
    intro: "Privacy Policy, Terms & Conditions and other policies. Each published policy is linked at the bottom of every page, in the order shown here.",
    add: "Add Policy",
    addIntro: "Give the policy a name and its full text.",
    path: (doc) => `/policies/${doc.slug}`,
    preview: true,
    orderable: true,
    columns: [{ label: "Last updated", value: (d) => day(d.updated) }],
  },
};

// Media library tabs: files used by these content types (Figma "Manage Media", 2538:44446).
export const mediaTabs = [
  { label: "All files", used: "" },
  { label: "Homepage", used: "hero,home,site" },
  { label: "About", used: "about" },
  { label: "Membership", used: "membership" },
  { label: "Services", used: "services" },
  { label: "Events", used: "event" },
  { label: "Knowledge", used: "knowledge,publication,review" },
  { label: "Media", used: "media,article" },
  { label: "Achievements", used: "achievement" },
  { label: "Privilege Card", used: "privilege" },
  { label: "Not used", used: "none" },
];

// How a document's state reads in lists and on the editor. A draft with a publish time is "Scheduled".
export function stateOf(doc) {
  if (doc.status === "draft" && (doc.publish_at ?? doc.publishAt)) return { tone: "blue", label: "Scheduled" };
  if (doc.status === "published") return { tone: "green", label: "Published" };
  if (doc.status === "archived") return { tone: "grey", label: "Archived" };
  return { tone: "orange", label: "Draft" };
}

export const typeLabel = (type) => collectionTypes[type]?.title ?? contentTypes[type]?.label ?? type;
export const singular = (type) => contentTypes[type]?.singular ?? contentTypes[type]?.label ?? type;
