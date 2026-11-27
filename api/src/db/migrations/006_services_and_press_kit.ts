import { type Kysely, sql } from "kysely";
import { mediaRefs } from "../../../../shared/validate-content.js";

// Client review, November 2026:
// - The Services page loses its Help Desk section, so its photo and points are removed from the page
//   (draft, live copy and saved versions).
// - The expert committees become the list on ftcci.in (18 committees, in the same order).
// - The Media page's press kit no longer offers the FTCCI brand logos.
// The media library's record of which files each page uses is then rebuilt for both pages, so the Help
// Desk photo and the logo file show as "Not used" and can be deleted if staff wish.
const expertCommittees = [
  "Agro, Food Processing & Rural Development",
  "Industrial Development",
  "Human Resources & Industrial Relations",
  "Information & Communication Technology (ICT) and Startups",
  "Energy (Power & Renewable Energy)",
  "Banking, Finance, Insurance & Capital Markets",
  "Tourism, Hospitality, Media & Entertainment (MICE) / Events",
  "Direct Taxes",
  "Corporate Laws, Insolvency and Bankruptcy Code (IBC) & Alternative Dispute Resolutions (ADR)",
  "GST and Customs",
  "International Trade and Business Relations",
  "Shipping and Logistics",
  "FTCCI Women Empowerment",
  "Membership Development & Chamber Networking",
  "Healthcare",
  "Environmental, Social, and Governance (ESG)",
  "Infrastructure, Real Estate and Smart Cities",
  "EXPO Committee",
];
const REMOVED_PRESS_KIT_ITEM = "FTCCI Brand Logos";

const single = (type: string) => `type = '${type}' and slug is null`;

export async function up(db: Kysely<any>): Promise<void> {
  const committees = JSON.stringify(expertCommittees);
  for (const column of ["data", "published_data"]) {
    await sql`update documents set ${sql.raw(column)} = (${sql.raw(column)} - 'helpdeskImage' - 'helpdeskBullets') || jsonb_build_object('expertCommittees', ${committees}::jsonb)
      where ${sql.raw(single("services"))} and ${sql.raw(column)} is not null`.execute(db);
    await sql`update documents set ${sql.raw(column)} = jsonb_set(${sql.raw(column)}, '{pressKit}',
        coalesce((select jsonb_agg(item) from jsonb_array_elements(${sql.raw(column)} -> 'pressKit') item where item ->> 'title' is distinct from ${REMOVED_PRESS_KIT_ITEM}), '[]'::jsonb))
      where ${sql.raw(single("media"))} and ${sql.raw(column)} ? 'pressKit'`.execute(db);
  }
  await sql`update document_versions set data = data - 'helpdeskImage' - 'helpdeskBullets'
    where document_id in (select id from documents where ${sql.raw(single("services"))})`.execute(db);

  // Same rule as the API: a page uses the files referenced by its draft or its live copy.
  const docs = await db.selectFrom("documents").select(["id", "type", "data", "published_data"]).where("type", "in", ["services", "media"]).where("slug", "is", null).execute();
  for (const doc of docs) {
    const ids = new Set([...mediaRefs(doc.type, doc.data), ...(doc.published_data ? mediaRefs(doc.type, doc.published_data) : [])].map((r: { id: number }) => r.id));
    await db.deleteFrom("document_media").where("document_id", "=", doc.id).execute();
    if (ids.size) await db.insertInto("document_media").values([...ids].map((media_id) => ({ document_id: doc.id, media_id }))).execute();
  }
}

export async function down(): Promise<void> {
  throw new Error("006_services_and_press_kit can't be undone: the Help Desk section and the brand logos press kit item were removed.");
}
