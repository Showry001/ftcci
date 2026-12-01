import { type Kysely, sql } from "kysely";

// Secretariat phone numbers were one line, such as "80085 79623 (Extn 204)", which put an office
// extension beside a mobile number. Each person now has a mobile and an extension, and the website shows
// the extension with FTCCI's landline. This splits the existing lines into the two new fields.
const EXTN = /\(?\s*ext(?:n|ension)?\.?\s*(\d+)\s*\)?/i;

function split(people: unknown) {
  if (!Array.isArray(people)) return people;
  return people.map((p) => {
    if (!p || typeof p !== "object" || !("phone" in p)) return p;
    const { phone, ...rest } = p as { phone?: string };
    const line = String(phone ?? "");
    const extension = line.match(EXTN)?.[1] ?? "";
    const mobile = line.replace(EXTN, "").trim();
    return { ...rest, ...(extension && { extension }), ...(mobile && { mobile }) };
  });
}

export async function up(db: Kysely<any>): Promise<void> {
  const docs = await db.selectFrom("documents").select(["id", "data", "published_data"]).where("type", "=", "about").execute();
  for (const d of docs) {
    const data = d.data ? { ...d.data, secretariat: split(d.data.secretariat) } : d.data;
    const published = d.published_data ? { ...d.published_data, secretariat: split(d.published_data.secretariat) } : d.published_data;
    await db
      .updateTable("documents")
      .set({ data: sql`${JSON.stringify(data)}::jsonb`, published_data: published ? sql`${JSON.stringify(published)}::jsonb` : null })
      .where("id", "=", d.id)
      .execute();
  }
}

// Joins the two fields back into one line.
export async function down(db: Kysely<any>): Promise<void> {
  const join = (people: unknown) =>
    Array.isArray(people)
      ? people.map(({ mobile, extension, ...rest }) => ({ ...rest, phone: [mobile, extension && `(Extn ${extension})`].filter(Boolean).join(" ") }))
      : people;
  const docs = await db.selectFrom("documents").select(["id", "data", "published_data"]).where("type", "=", "about").execute();
  for (const d of docs) {
    await db
      .updateTable("documents")
      .set({
        data: sql`${JSON.stringify(d.data && { ...d.data, secretariat: join(d.data.secretariat) })}::jsonb`,
        published_data: d.published_data ? sql`${JSON.stringify({ ...d.published_data, secretariat: join(d.published_data.secretariat) })}::jsonb` : null,
      })
      .where("id", "=", d.id)
      .execute();
  }
}
