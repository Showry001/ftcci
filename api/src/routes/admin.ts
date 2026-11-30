// Admin API for form submissions and newsletter sign-ups. Every request needs a signed-in staff account
// (see ../staff/sessions.ts). In-charges can use only the submission routes, for their own desk.
import type { FastifyInstance, FastifyReply } from "fastify";
import { sql } from "kysely";
import { displayValue, todayInIndia } from "../../../shared/forms.js";
import type { Config } from "../config.ts";
import { choiceLists } from "../content/documents.ts";
import type { Db, SubmissionStatus, SubmissionType } from "../db/schema.ts";
import { MAX_ATTEMPTS, type Mailer } from "../mail/outbox.ts";
import { audit } from "../staff/audit.ts";
import { deskOf } from "../staff/roles.ts";
import { adminsOnly, requireStaff, superAdminOnly } from "../staff/sessions.ts";

const PAGE_SIZE = 25;
const EXPORT_MAX = 5000;
const TYPES: SubmissionType[] = ["hall_booking", "membership", "event_interest", "contact"];
const STATUSES: SubmissionStatus[] = ["new", "contacted", "closed"];
// The routes an in-charge may use; each one also checks the submission is from their desk.
const DESK_ROUTES = new Set(["/api/admin/submissions", "/api/admin/submissions/:reference", "/api/admin/summary", "/api/admin/emails/:id/retry"]);

// Escapes LIKE wildcards so a search for "50%" matches literally.
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const notFound = (reply: FastifyReply) => reply.code(404).send({ error: "not_found", message: "We couldn't find that submission." });

// An Event Interest entry belongs to its event's document (event_id). The committee is the one set on the
// event in the admin, as last saved; the date is the one on the website.
const eventCommittee = sql<string | null>`(select d.data->>'committee' from documents d where d.id = submissions.event_id)`;
const eventDate = sql<string | null>`(select coalesce(d.published_data->>'date', d.data->>'date') from documents d where d.id = submissions.event_id)`;
// Upcoming: the event is still in the admin (not in the Bin), not archived, and dated today or later.
// Everything else is Archived, which happens on its own the day after the event.
const upcoming = () =>
  sql<boolean>`exists (select 1 from documents d where d.id = submissions.event_id and d.deleted_at is null and d.status <> 'archived' and coalesce(d.published_data->>'date', d.data->>'date') >= ${todayInIndia()})`;
const inView = (view: View = "upcoming") => (view === "archived" ? sql<boolean>`not ${upcoming()}` : upcoming());
// How the admin names an event's list: "e:<document id>", or "s:<web address>" for entries whose event
// document has been deleted for good.
const eventKey = sql<string>`coalesce('e:' || submissions.event_id, 's:' || (submissions.data->>'event'))`;
const EVENT_KEY = "^(e:[1-9][0-9]{0,8}|s:[a-z0-9]+(-[a-z0-9]+)*)$";
function forEvents(keys: string[]) {
  const ids = keys.filter((k) => k.startsWith("e:")).map((k) => Number(k.slice(2)));
  const slugs = keys.filter((k) => k.startsWith("s:")).map((k) => k.slice(2));
  const parts = [
    ...(ids.length ? [sql`submissions.event_id in (${sql.join(ids)})`] : []),
    ...(slugs.length ? [sql`(submissions.event_id is null and submissions.data->>'event' in (${sql.join(slugs)}))`] : []),
  ];
  return sql<boolean>`(${sql.join(parts, sql` or `)})`;
}

type View = "upcoming" | "archived";
type Member = "yes" | "no" | "none";
/** The list's filters. Several values in one filter match any of them. */
interface Filters {
  q?: string;
  status?: SubmissionStatus[];
  repeats?: "hide" | "only";
  from?: string;
  to?: string;
  // Event Interest only.
  view?: View;
  event?: string[];
  committee?: string[];
  member?: Member[];
}
const many = (items: object, maxItems = 50) => ({ type: "array", maxItems, items });
const filterSchema = {
  q: { type: "string", maxLength: 100 },
  status: many({ type: "string", enum: STATUSES }, STATUSES.length),
  repeats: { type: "string", enum: ["hide", "only"] },
  from: { type: "string", format: "date" },
  to: { type: "string", format: "date" },
  view: { type: "string", enum: ["upcoming", "archived"] },
  event: many({ type: "string", pattern: EVENT_KEY }),
  committee: many({ type: "string", maxLength: 300 }),
  member: many({ type: "string", enum: ["yes", "no", "none"] }, 3),
};
const memberLabel: Record<Member, string> = { yes: "Member", no: "Not a member", none: "Not answered" };
const sameName = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

// CSV that opens safely in Excel: every cell quoted, and text that starts like a formula (= + - @, tab or
// return) gets a leading apostrophe so it is shown, never run.
const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const istStamp = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(d)
    .replace(",", "");

export async function adminRoutes(app: FastifyInstance, { db, config, mailer }: { db: Db; config: Config; mailer: Mailer }) {
  app.addHook("onRequest", requireStaff(db, config));
  app.addHook("preHandler", async (req, reply) => {
    if (!DESK_ROUTES.has(req.routeOptions.url ?? "")) return adminsOnly(req, reply);
  });

  /** Submissions of one kind, searched and filtered as on the admin's list (all but the status filter). */
  function matching(type: SubmissionType, f: Filters) {
    let query = db.selectFrom("submissions").where("type", "=", type);
    const term = f.q?.trim();
    if (term) {
      const pattern = like(term);
      query = query.where((eb) =>
        eb.or(["reference", "name", "email", "organisation", "summary"].map((col) => eb(sql.ref(col), "ilike", pattern))),
      );
    }
    if (f.repeats) query = query.where("repeat_of", f.repeats === "hide" ? "is" : "is not", null);
    // Received dates are days in India.
    if (f.from) query = query.where(sql<boolean>`created_at >= (${f.from}::date)::timestamp at time zone 'Asia/Kolkata'`);
    if (f.to) query = query.where(sql<boolean>`created_at < (${f.to}::date + 1)::timestamp at time zone 'Asia/Kolkata'`);
    if (type !== "event_interest") return query;
    query = query.where(inView(f.view));
    if (f.event?.length) query = query.where(forEvents(f.event));
    if (f.committee?.length) query = query.where(sql<boolean>`${eventCommittee} in (${sql.join(f.committee)})`);
    if (f.member?.length) query = query.where(sql<boolean>`coalesce(data->>'member', '') in (${sql.join(f.member.map((m) => (m === "none" ? "" : m)))})`);
    return query;
  }

  /** Each event's Event Interest list in one view, with its counts; or just the list for `key`. */
  async function eventLists(view: View, key?: string) {
    const groups = await db
      .selectFrom("submissions")
      .select([
        eventKey.as("key"),
        sql<number | null>`max(submissions.event_id)`.as("event_id"),
        sql<string>`(array_agg(submissions.data->>'eventTitle' order by submissions.id desc))[1]`.as("stored_title"),
        sql<number>`count(*)`.as("entries"),
        sql<number>`count(*) filter (where status = 'new')`.as("fresh"),
        sql<number>`count(*) filter (where repeat_of is not null)`.as("repeats"),
      ])
      .where("type", "=", "event_interest")
      .where(inView(view))
      .$if(key !== undefined, (qb) => qb.where(forEvents([key!])))
      .groupBy(eventKey)
      .execute();
    const ids = groups.flatMap((g) => (g.event_id === null ? [] : [g.event_id]));
    const docs = ids.length
      ? await db
          .selectFrom("documents")
          .select([
            "id",
            "slug",
            "status",
            "deleted_at",
            sql<string>`coalesce(published_data->>'title', data->>'title')`.as("title"),
            sql<string | null>`coalesce(published_data->>'date', data->>'date')`.as("date"),
            sql<string | null>`data->>'committee'`.as("committee"),
          ])
          .where("id", "in", ids)
          .execute()
      : [];
    const items = groups.map((g) => {
      const doc = docs.find((d) => d.id === g.event_id);
      return {
        key: g.key,
        title: doc?.title || g.stored_title || "",
        date: doc?.date ?? null,
        committee: doc?.committee ?? null,
        entries: g.entries,
        new: g.fresh,
        repeats: g.repeats,
        // Where the event itself is now: published, draft, archived, in the Bin, or deleted for good (null).
        event: doc ? { id: doc.id, state: doc.deleted_at ? "bin" : doc.status } : null,
      };
    });
    // Upcoming: soonest first. Archived: most recent first. Unknown dates last.
    const order = view === "upcoming" ? 1 : -1;
    return items.sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title) : a.date === null ? 1 : b.date === null ? -1 : a.date < b.date ? -order : order));
  }

  app.get<{ Querystring: Filters & { type: SubmissionType; page?: number } }>(
    "/api/admin/submissions",
    {
      schema: {
        querystring: {
          type: "object",
          required: ["type"],
          additionalProperties: false,
          properties: {
            type: { type: "string", enum: TYPES },
            ...filterSchema,
            page: { type: "integer", minimum: 1, maximum: 10_000 },
          },
        },
      },
    },
    async (req, reply) => {
      const { type, page = 1, ...filters } = req.query;
      const desk = deskOf(req.staff!.role);
      if (desk && type !== desk) return reply.code(403).send({ error: "forbidden", message: "Your account can't open this. Ask a Super Admin if you need it." });
      const query = matching(type, filters);
      const counts = await query.select(["status", (eb) => eb.fn.countAll<string>().as("n")]).groupBy("status").execute();
      const status = filters.status?.length ? filters.status : null;
      const filtered = status ? query.where("status", "in", status) : query;
      const items = await filtered
        .select(["reference", "status", "name", "email", "phone", "organisation", "summary", "repeat_of", "created_at"])
        .$if(type === "event_interest", (qb) => qb.select([eventCommittee.as("committee"), eventDate.as("event_date")]))
        .orderBy("created_at", "desc")
        .orderBy("id", "desc")
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
        .execute();
      const byStatus = Object.fromEntries(STATUSES.map((s) => [s, Number(counts.find((c) => c.status === s)?.n ?? 0)])) as Record<SubmissionStatus, number>;
      const total = (status ?? STATUSES).reduce((n, s) => n + byStatus[s], 0);
      return { items, total, page, pageSize: PAGE_SIZE, counts: byStatus };
    },
  );

  // The events that have Event Interest entries in a view, with their counts: the Event filter's options,
  // and the Archived view's list of events.
  app.get<{ Querystring: { view?: View } }>(
    "/api/admin/submissions/events",
    { schema: { querystring: { type: "object", additionalProperties: false, properties: { view: filterSchema.view } } } },
    async (req) => ({ items: await eventLists(req.query.view ?? "upcoming") }),
  );

  // Permanently deletes one archived event's Event Interest list, with its emails. Only a Super Admin can,
  // after typing the event's name. The activity log keeps the count and the event's name, nobody's details.
  app.post<{ Body: { event: string; confirm: string } }>(
    "/api/admin/submissions/events/delete",
    {
      preHandler: superAdminOnly,
      schema: {
        body: {
          type: "object",
          required: ["event", "confirm"],
          additionalProperties: false,
          properties: { event: { type: "string", pattern: EVENT_KEY }, confirm: { type: "string", maxLength: 300 } },
        },
      },
    },
    async (req, reply) => {
      const [list] = await eventLists("archived", req.body.event);
      if (!list) {
        const [open] = await eventLists("upcoming", req.body.event);
        if (open) return reply.code(409).send({ error: "upcoming", message: "This event hasn't happened yet, so its list can't be deleted. It moves to Archived the day after the event, or when the event is archived." });
        return reply.code(404).send({ error: "not_found", message: "There is no archived list for this event." });
      }
      if (sameName(req.body.confirm) !== sameName(list.title)) {
        return reply.code(400).send({ error: "confirm", message: "Type the event name exactly as it is shown to confirm." });
      }
      const deleted = await db.deleteFrom("submissions").where("type", "=", "event_interest").where(forEvents([req.body.event])).where(inView("archived")).returning("id").execute();
      await audit(db, req, {
        action: "submission.deleted",
        target: { type: "event", id: req.body.event },
        summary: `Deleted ${deleted.length} event interest ${deleted.length === 1 ? "entry" : "entries"} for "${list.title}"${list.date ? ` (event date ${list.date})` : ""}`,
      });
      return { deleted: deleted.length };
    },
  );

  // Unread ("New") counts for the sidebar, counting Event Interest for upcoming events only. An in-charge
  // gets only their desk's figures.
  app.get("/api/admin/summary", async (req) => {
    const desk = deskOf(req.staff!.role);
    const rows = await db
      .selectFrom("submissions")
      .select(["type", (eb) => eb.fn.countAll<string>().as("n")])
      .where("status", "=", "new")
      .where((eb) => eb.or([eb("type", "<>", "event_interest"), upcoming()]))
      .$if(desk !== null, (qb) => qb.where("type", "=", desk!))
      .groupBy("type")
      .execute();
    const failed = await db
      .selectFrom("email_outbox")
      .select((eb) => eb.fn.countAll<string>().as("n"))
      .where("status", "=", "failed")
      .$if(desk !== null, (qb) => qb.where("submission_id", "in", db.selectFrom("submissions").select("id").where("type", "=", desk!)))
      .executeTakeFirstOrThrow();
    const counts = { new: Object.fromEntries((desk ? [desk] : TYPES).map((t) => [t, Number(rows.find((r) => r.type === t)?.n ?? 0)])), failedEmails: Number(failed.n) };
    if (desk) return counts;
    const subscribers = await db
      .selectFrom("newsletter_subscribers")
      .select((eb) => eb.fn.countAll<string>().as("n"))
      .where("status", "=", "confirmed")
      .executeTakeFirstOrThrow();
    return { ...counts, subscribers: Number(subscribers.n) };
  });

  // Figures and recent changes for the dashboard.
  app.get("/api/admin/dashboard", async () => {
    const rows = await db
      .selectFrom("documents")
      .select(["type", "status", sql<number>`count(*)`.as("n"), sql<number>`count(*) filter (where has_changes and status <> 'draft')`.as("changed")])
      .where("deleted_at", "is", null)
      .groupBy(["type", "status"])
      .execute();
    const count = (type: string, status: string) => Number(rows.find((r) => r.type === type && r.status === status)?.n ?? 0);
    const recent = await db
      .selectFrom("documents")
      .select(["id", "type", "slug", "title", "status", "has_changes", "publish_at", "updated_at"])
      .where("deleted_at", "is", null)
      .orderBy("updated_at", "desc")
      .limit(6)
      .execute();
    return {
      published: { event: count("event", "published"), article: count("article", "published"), publication: count("publication", "published"), review: count("review", "published") },
      waiting: rows.reduce((n, r) => n + (r.status === "draft" && r.n ? Number(r.n) : 0) + Number(r.changed), 0),
      recent: recent.map((d) => ({ id: d.id, type: d.type, single: d.slug === null, title: d.title, status: d.status, hasChanges: d.has_changes, publishAt: d.publish_at, updatedAt: d.updated_at })),
    };
  });

  const refParam = {
    type: "object",
    required: ["reference"],
    properties: { reference: { type: "string", pattern: "^FTCCI-[A-Z]{2}-[0-9]{4}-[0-9]{6,}$" } },
  } as const;

  /** One submission with its emails; for an in-charge, only from their desk. */
  async function detail(reference: string, desk: SubmissionType | null) {
    const submission = await db
      .selectFrom("submissions")
      .select(["id", "type", "reference", "status", "name", "email", "phone", "organisation", "summary", "data", "notes", "repeat_of", "created_at", "updated_at"])
      .where("reference", "=", reference)
      .$if(desk !== null, (qb) => qb.where("type", "=", desk!))
      .executeTakeFirst();
    if (!submission) return null;
    const emails = await db
      .selectFrom("email_outbox")
      .select(["id", "kind", "to_address", "subject", "status", "attempts", "last_error", "next_attempt_at", "sent_at", "created_at"])
      .where("submission_id", "=", submission.id)
      .orderBy("id")
      .execute();
    const { id: _id, ...rest } = submission;
    return { submission: rest, emails };
  }

  app.get<{ Params: { reference: string } }>("/api/admin/submissions/:reference", { schema: { params: refParam } }, async (req, reply) => {
    const found = await detail(req.params.reference, deskOf(req.staff!.role));
    return found ?? notFound(reply);
  });

  app.patch<{ Params: { reference: string }; Body: { status?: SubmissionStatus; notes?: string } }>(
    "/api/admin/submissions/:reference",
    {
      schema: {
        params: refParam,
        body: {
          type: "object",
          additionalProperties: false,
          minProperties: 1,
          properties: { status: { type: "string", enum: STATUSES }, notes: { type: "string", maxLength: 5000 } },
        },
      },
    },
    async (req, reply) => {
      const { status, notes } = req.body;
      const desk = deskOf(req.staff!.role);
      const before = await db
        .selectFrom("submissions")
        .select(["status", "notes"])
        .where("reference", "=", req.params.reference)
        .$if(desk !== null, (qb) => qb.where("type", "=", desk!))
        .executeTakeFirst();
      if (!before) return notFound(reply);
      const updated = await db
        .updateTable("submissions")
        .set({ ...(status ? { status } : {}), ...(notes !== undefined ? { notes: notes.replace(/\r\n?/g, "\n") } : {}), updated_at: new Date() })
        .where("reference", "=", req.params.reference)
        .returning("reference")
        .executeTakeFirst();
      if (!updated) return notFound(reply);
      const target = { type: "submission", id: req.params.reference };
      if (status && status !== before.status) await audit(db, req, { action: "submission.status", target, summary: `Marked ${req.params.reference} as ${status[0].toUpperCase()}${status.slice(1)}` });
      if (notes !== undefined && notes.replace(/\r\n?/g, "\n") !== before.notes) await audit(db, req, { action: "submission.notes", target, summary: `Updated the notes on ${req.params.reference}` });
      return detail(req.params.reference, desk);
    },
  );

  // Gives a failed email one more try straight away.
  app.post<{ Params: { id: number } }>(
    "/api/admin/emails/:id/retry",
    { schema: { params: { type: "object", required: ["id"], properties: { id: { type: "integer", minimum: 1 } } } } },
    async (req, reply) => {
      const desk = deskOf(req.staff!.role);
      const row = await db
        .updateTable("email_outbox")
        .set({ status: "pending", attempts: MAX_ATTEMPTS - 1, next_attempt_at: new Date(), last_error: null })
        .where("id", "=", req.params.id)
        .where("status", "=", "failed")
        .$if(desk !== null, (qb) => qb.where("submission_id", "in", db.selectFrom("submissions").select("id").where("type", "=", desk!)))
        .returning("id")
        .executeTakeFirst();
      if (!row) return reply.code(409).send({ error: "not_failed", message: "Only failed emails can be retried." });
      await audit(db, req, { action: "submission.email_retried", target: { type: "email", id: row.id }, summary: "Retried a failed email" });
      await mailer.flush();
      const email = await db
        .selectFrom("email_outbox")
        .select(["id", "kind", "to_address", "subject", "status", "attempts", "last_error", "next_attempt_at", "sent_at", "created_at"])
        .where("id", "=", row.id)
        .executeTakeFirstOrThrow();
      return { email };
    },
  );

  // Event Interest entries that match the list's filters, as a CSV or JSON file, newest first. Each export
  // is recorded in the activity log. Staff notes stay in the admin.
  app.get<{ Querystring: Filters & { type: "event_interest"; format: "csv" | "json" } }>(
    "/api/admin/submissions/export",
    {
      schema: {
        querystring: {
          type: "object",
          required: ["type", "format"],
          additionalProperties: false,
          properties: {
            type: { type: "string", enum: ["event_interest"] },
            format: { type: "string", enum: ["csv", "json"] },
            ...filterSchema,
          },
        },
      },
    },
    async (req, reply) => {
      const { type, format, ...filters } = req.query;
      const view = filters.view ?? "upcoming";
      const status = filters.status?.length ? filters.status : null;
      const query = matching(type, filters).$if(status !== null, (qb) => qb.where("status", "in", status!));
      const { n } = await query.select((eb) => eb.fn.countAll<string>().as("n")).executeTakeFirstOrThrow();
      if (Number(n) > EXPORT_MAX) {
        return reply.code(400).send({ error: "too_many", message: `That is more than ${EXPORT_MAX.toLocaleString("en-IN")} entries. Narrow the filters and export again.` });
      }
      const rows = await query
        .select(["reference", "status", "repeat_of", "data", "created_at", eventCommittee.as("committee"), eventDate.as("event_date")])
        .orderBy("created_at", "desc")
        .orderBy("id", "desc")
        .execute();
      const items = rows.map((r) => {
        const v = r.data as Record<string, any>;
        return {
          reference: r.reference,
          received: istStamp(r.created_at),
          status: r.status[0].toUpperCase() + r.status.slice(1),
          repeatOf: r.repeat_of ?? "",
          event: v.eventTitle ?? "",
          eventDate: r.event_date ?? "",
          committee: r.committee ?? "",
          name: v.name ?? "",
          email: v.email ?? "",
          mobile: v.mobile ?? "",
          organisation: v.organisation ?? "",
          designation: v.designation ?? "",
          member: displayValue("eventInterest", "member", v.member),
          attendees: v.attendees ?? "",
          message: v.message ?? "",
        };
      });

      // The filters in words, for the activity log and the JSON file.
      const lists = filters.event?.length ? await eventLists(view) : [];
      const events = (filters.event ?? []).map((k) => lists.find((l) => l.key === k)?.title ?? k);
      const quoted = (values: string[]) => values.map((v) => `"${v}"`).join(", ");
      const statuses = (status ?? []).map((s) => s[0].toUpperCase() + s.slice(1));
      const members = (filters.member ?? []).map((m) => memberLabel[m]);
      const search = filters.q?.trim() || null;
      const described = [
        `${view} events`,
        events.length && `${events.length === 1 ? "event" : "events"} ${quoted(events)}`,
        filters.committee?.length && `${filters.committee.length === 1 ? "committee" : "committees"} ${quoted(filters.committee)}`,
        statuses.length && `status ${statuses.join(", ")}`,
        members.length && `FTCCI member: ${members.join(", ")}`,
        filters.repeats && (filters.repeats === "hide" ? "repeats left out" : "repeats only"),
        filters.from && `received from ${filters.from}`,
        filters.to && `received up to ${filters.to}`,
        search && `search "${search}"`,
      ].filter(Boolean);
      await audit(db, req, {
        action: "submission.exported",
        target: { type: "submissions", id: type },
        summary: `Exported ${items.length} event interest ${items.length === 1 ? "entry" : "entries"} as ${format.toUpperCase()} (${described.join("; ")})`,
      });

      const name = `event-interest-${view}-${todayInIndia()}.${format}`;
      reply.header("content-disposition", `attachment; filename="${name}"`);
      if (format === "json") {
        const used = { view, events, committees: filters.committee ?? [], statuses, member: members, repeats: filters.repeats ?? "include", receivedFrom: filters.from ?? null, receivedTo: filters.to ?? null, search };
        return reply.type("application/json; charset=utf-8").send(JSON.stringify({ exportedAt: new Date().toISOString(), filters: used, items }, null, 2));
      }
      const head = ["Reference", "Received (IST)", "Status", "Repeat of", "Event", "Event date", "Committee", "Name", "Email", "Mobile", "Organisation", "Designation", "FTCCI member", "Attendees", "Message"];
      const lines = [head, ...items.map((i) => Object.values(i))].map((cells) => cells.map(csvCell).join(","));
      // The byte order mark makes Excel read the file as UTF-8.
      return reply.type("text/csv; charset=utf-8").send(`\uFEFF${lines.join("\r\n")}\r\n`);
    },
  );

  // Option lists for the admin's forms and filters that come from other content (the committees on the
  // Services page).
  app.get<{ Params: { list: "committees" } }>(
    "/api/admin/choices/:list",
    { schema: { params: { type: "object", required: ["list"], properties: { list: { type: "string", enum: ["committees"] } } } } },
    async (req) => ({ items: (await choiceLists(db))[req.params.list] }),
  );

  app.get<{ Querystring: { status?: "pending" | "confirmed" | "unsubscribed"; q?: string; page?: number } }>(
    "/api/admin/newsletter",
    {
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: {
            status: { type: "string", enum: ["pending", "confirmed", "unsubscribed"] },
            q: { type: "string", maxLength: 100 },
            page: { type: "integer", minimum: 1, maximum: 10_000 },
          },
        },
      },
    },
    async (req) => {
      const { status, q, page = 1 } = req.query;
      let query = db.selectFrom("newsletter_subscribers");
      const term = q?.trim();
      if (term) {
        const pattern = like(term);
        query = query.where((eb) => eb.or(["email", "first_name", "last_name", "business", "query"].map((col) => eb(sql.ref(col), "ilike", pattern))));
      }
      const counts = await query.select(["status", (eb) => eb.fn.countAll<string>().as("n")]).groupBy("status").execute();
      const filtered = status ? query.where("status", "=", status) : query;
      const items = await filtered
        .select(["id", "email", "first_name", "last_name", "phone", "business", "query", "source", "status", "confirmed_at", "created_at"])
        .orderBy("created_at", "desc")
        .orderBy("id", "desc")
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)
        .execute();
      const byStatus = Object.fromEntries(["pending", "confirmed", "unsubscribed"].map((s) => [s, Number(counts.find((c) => c.status === s)?.n ?? 0)]));
      const total = status ? byStatus[status] : Object.values(byStatus).reduce((a, b) => a + b, 0);
      return { items, total, page, pageSize: PAGE_SIZE, counts: byStatus };
    },
  );
}
