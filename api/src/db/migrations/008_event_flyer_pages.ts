import { type Kysely, sql } from "kysely";

// Event pages now show the flyer and the event's details only, like the old ftcci.in event pages, so the
// "About this event" text and the "What to expect" points are removed from every event (draft, live copy
// and saved versions). The short description stays: search engines, link previews and screen readers use it.
const columns = [
  ["documents", "data"],
  ["documents", "published_data"],
  ["document_versions", "data"],
] as const;

const eventRows = (table: string) =>
  table === "documents" ? "type = 'event'" : "document_id in (select id from documents where type = 'event')";

export async function up(db: Kysely<any>): Promise<void> {
  for (const [table, column] of columns) {
    await sql`update ${sql.raw(table)} set ${sql.raw(column)} = ${sql.raw(column)} - 'about' - 'expect'
      where ${sql.raw(eventRows(table))} and (${sql.raw(column)} ? 'about' or ${sql.raw(column)} ? 'expect')`.execute(db);
  }
}

export async function down(): Promise<void> {
  throw new Error("008_event_flyer_pages can't be undone: the events' About and What to expect text was removed.");
}
