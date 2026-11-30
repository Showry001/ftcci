import { type Kysely, sql } from "kysely";

// The home page's Stay Connected form gained an optional "Your query" box, so FTCCI can see why someone
// signed up. The text is kept with the sign-up and shown in the admin's Newsletter list.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`alter table newsletter_subscribers add column query text not null default '' check (length(query) <= 1000)`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`alter table newsletter_subscribers drop column query`.execute(db);
}
