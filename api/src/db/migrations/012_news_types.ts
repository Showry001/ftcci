import { type Kysely, sql } from "kysely";

// Latest News types become Representation, Press Note, Government Order and News. Stories saved with
// the old types move to the nearest new one, so they still pass validation when staff edit them.
const renames: [string, string][] = [
  ["Press Release", "Press Note"],
  ["Announcement", "News"],
];

export async function up(db: Kysely<any>): Promise<void> {
  for (const [from, to] of renames) {
    for (const col of ["data", "published_data"]) {
      await sql`update documents set ${sql.ref(col)} = jsonb_set(${sql.ref(col)}, '{tag}', to_jsonb(${to}::text))
        where type = 'article' and ${sql.ref(col)}->>'tag' = ${from}`.execute(db);
    }
  }
}

// The new types have no older equivalent, so going back leaves stories as they are.
export async function down(): Promise<void> {}
