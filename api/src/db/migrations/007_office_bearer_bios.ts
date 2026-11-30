import type { Kysely } from "kysely";

// Office bearers gained a short bio, shown when visitors click their card. These first bios were written
// from public sources (FTCCI's own pages and news reports, November 2026) for FTCCI to check and edit.
// They are added to the draft and the live copy of the About page, only where a bearer has no bio yet.
const bios: [match: string, bio: string][] = [
  [
    "Maheshwari",
    "Krishna Kumar Maheshwari was elected President of FTCCI in July 2026, after serving as Vice-President (2024–25) and Senior Vice-President (2025–26). An entrepreneur and financial-sector leader with over four decades of business experience, he is Chairman and Managing Director of CIL Securities, a diversified financial services company. He is a Past President and Director of the Association of National Stock Exchange Members of India (ANMI) and a Past President of the Depository Participants Association of India.",
  ],
  [
    "Garimella",
    "Srinivas Garimella was elected Senior Vice President of FTCCI in July 2026, after serving as Vice President in 2025–26. An entrepreneur, industrialist and strategic advisor, he brings wide experience across manufacturing, automation, logistics and food technology, and is a Director of Daifuku Intralogistics India Pvt Ltd. He has served FTCCI as a Managing Committee member and as Chairman of its Industrial Development Committee.",
  ],
  [
    "Vinod Kumar Agarwal",
    "Vinod Kumar Agarwal is Vice President of FTCCI and a long-standing member of its Managing Committee, where he represents Mahalakshmi Profiles Pvt. Ltd., a metals manufacturing company.",
  ],
];

type Bearer = { name?: string; bio?: string };
const withBios = (bearers: unknown) =>
  Array.isArray(bearers)
    ? bearers.map((b: Bearer) => {
        if (b.bio) return b;
        const found = bios.find(([match]) => b.name?.includes(match));
        return found ? { ...b, bio: found[1] } : b;
      })
    : bearers;

export async function up(db: Kysely<any>): Promise<void> {
  const docs = await db.selectFrom("documents").select(["id", "data", "published_data"]).where("type", "=", "about").where("slug", "is", null).execute();
  for (const doc of docs) {
    await db
      .updateTable("documents")
      .set({
        data: JSON.stringify({ ...doc.data, officeBearers: withBios(doc.data.officeBearers) }),
        ...(doc.published_data ? { published_data: JSON.stringify({ ...doc.published_data, officeBearers: withBios(doc.published_data.officeBearers) }) } : {}),
      })
      .where("id", "=", doc.id)
      .execute();
  }
}

export async function down(db: Kysely<any>): Promise<void> {
  const strip = (bearers: unknown) => (Array.isArray(bearers) ? bearers.map(({ bio: _bio, ...rest }: Bearer) => rest) : bearers);
  const docs = await db.selectFrom("documents").select(["id", "data", "published_data"]).where("type", "=", "about").where("slug", "is", null).execute();
  for (const doc of docs) {
    await db
      .updateTable("documents")
      .set({
        data: JSON.stringify({ ...doc.data, officeBearers: strip(doc.data.officeBearers) }),
        ...(doc.published_data ? { published_data: JSON.stringify({ ...doc.published_data, officeBearers: strip(doc.published_data.officeBearers) }) } : {}),
      })
      .where("id", "=", doc.id)
      .execute();
  }
}
