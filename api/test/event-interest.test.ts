import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { sql } from "kysely";
import { bumpContentVersion } from "../src/content/cache.ts";
import { addEvent, db, hallBooking, inDays, makeApp, proof, publishHalls, resetDb, signedIn } from "./helpers.ts";

type App = Awaited<ReturnType<typeof makeApp>>["app"];
let visitor = 0;
const post = (app: App, form: string, data: object) =>
  proof(app).then((altcha) => app.inject({ method: "POST", url: `/api/forms/${form}`, payload: { data, altcha }, remoteAddress: `198.51.100.${(++visitor % 250) + 1}` }));
const interest = (event: string, overrides: object = {}) => ({ event, eventTitle: "Whatever the browser sent", name: "Anita Rao", email: "anita@example.org", mobile: "+91 98480 00011", attendees: 2, ...overrides });
const send = async (app: App, form: string, data: object) => {
  const res = await post(app, form, data);
  assert.equal(res.statusCode, 201, res.body);
  return res.json().reference as string;
};
const row = (reference: string) => db.selectFrom("submissions").selectAll().where("reference", "=", reference).executeTakeFirstOrThrow();
const emailsFor = async (reference: string) => {
  const { id } = await row(reference);
  return db.selectFrom("email_outbox").select(["kind", "to_address"]).where("submission_id", "=", id).orderBy("id").execute();
};
async function moveEvent(id: number, changes: Record<string, unknown>) {
  const doc = await db.selectFrom("documents").select("data").where("id", "=", id).executeTakeFirstOrThrow();
  const data = JSON.stringify({ ...doc.data, ...changes });
  await db.updateTable("documents").set({ data, published_data: data }).where("id", "=", id).execute();
  bumpContentVersion();
}

describe("event interest", () => {
  beforeEach(async () => {
    await resetDb();
    await publishHalls();
  });

  it("accepts interest only for open events and takes the title from FTCCI's own records", async () => {
    const { app, mailer, transport } = await makeApp();
    await addEvent({ slug: "open-day", title: "Open Day" });
    await addEvent({ slug: "draft-day", status: "draft" });
    await addEvent({ slug: "old-day", date: inDays(-1) });
    await addEvent({ slug: "shelved-day", status: "archived" });
    await addEvent({ slug: "linked-day", registrationUrl: "https://example.org/register" });
    for (const slug of ["no-such-event", "draft-day", "old-day", "shelved-day", "linked-day"]) {
      const res = await post(app, "event-interest", interest(slug));
      assert.equal(res.statusCode, 400, slug);
      assert.equal(res.json().error, "closed", slug);
    }
    assert.equal((await db.selectFrom("submissions").select("id").execute()).length, 0);

    // An event on today's date is still open.
    await addEvent({ slug: "today-day", date: inDays(0) });
    await send(app, "event-interest", interest("today-day", { email: "today@example.org" }));

    // Whatever the browser says the event is called, FTCCI's title is used, and the visitor's name stays
    // out of the email that goes to the address they typed.
    const reference = await send(app, "event-interest", interest("open-day", { eventTitle: "Your account is locked. Visit evil.example to unlock it", name: "Secure-login.example.com" }));
    const saved = await row(reference);
    assert.equal((saved.data as any).eventTitle, "Open Day");
    assert.match(saved.summary, /^Open Day · /);
    await mailer.flush();
    const ack = transport.sent.find((m) => m.to.address === "anita@example.org")!;
    for (const text of [ack.subject, ack.text, ack.html]) {
      assert.ok(!/evil\.example|Secure-login/i.test(text), "nothing the visitor typed reaches their inbox");
    }
    assert.match(ack.text, /Registration of interest received/);
    assert.match(ack.text, /Event: Open Day/);
    const staff = transport.sent.find((m) => m.to.address === "events@ftcci.test" && m.subject.includes(reference))!;
    assert.match(staff.text, /typed by the visitor and haven't been checked/);
  });

  it("saves a repeat with the first entry's reference and emails nobody again", async () => {
    const { app } = await makeApp();
    await addEvent({ slug: "open-day" });
    await addEvent({ slug: "other-day" });
    const first = await send(app, "event-interest", interest("open-day"));
    const again = await send(app, "event-interest", interest("open-day", { email: "ANITA@example.org", attendees: 4 }));
    const elsewhere = await send(app, "event-interest", interest("other-day"));
    assert.notEqual(again, first, "the visitor gets a reference as usual");
    assert.equal((await row(first)).repeat_of, null);
    assert.equal((await row(again)).repeat_of, first);
    assert.equal((await row(elsewhere)).repeat_of, null, "another event is not a repeat");
    assert.deepEqual(await emailsFor(again), []);
    assert.deepEqual((await emailsFor(first)).map((e) => e.kind), ["event_interest_notify", "event_interest_ack"]);
    assert.equal((await emailsFor(elsewhere)).length, 2);

    // Other forms: the same details sent again within a day are a repeat; changed details are not.
    const booking = await send(app, "hall-booking", hallBooking());
    const resent = await send(app, "hall-booking", hallBooking());
    const changed = await send(app, "hall-booking", { ...hallBooking(), purpose: "Board meeting" });
    assert.equal((await row(resent)).repeat_of, booking);
    assert.deepEqual(await emailsFor(resent), []);
    assert.equal((await row(changed)).repeat_of, null);
    await sql`update submissions set created_at = now() - interval '25 hours' where reference in (${sql.join([booking, resent, changed])})`.execute(db);
    assert.equal((await row(await send(app, "hall-booking", hallBooking()))).repeat_of, null, "a day later it counts as new");
  });

  it("moves an event's list to Archived after the event, or once it is archived, and keeps it with its event", async () => {
    const { app, admin } = await makeApp();
    const agri = await addEvent({ slug: "agri-summit", title: "Agri Summit", date: inDays(10) });
    const bank = await addEvent({ slug: "bank-meet", title: "Bank Meet", date: inDays(3) });
    const craft = await addEvent({ slug: "craft-fair", title: "Craft Fair", date: inDays(5) });
    await send(app, "event-interest", interest(agri.slug));
    await send(app, "event-interest", interest(agri.slug, { email: "kiran@example.org" }));
    await send(app, "event-interest", interest(bank.slug, { email: "meena@example.org" }));
    await send(app, "event-interest", interest(craft.slug, { email: "omar@example.org" }));
    const total = (view: string) => admin.inject({ url: `/api/admin/submissions?type=event_interest&view=${view}` }).then((r) => r.json().total);
    assert.equal(await total("upcoming"), 4);
    assert.equal(await total("archived"), 0);

    // A new web address keeps the entries with their event; a past date or archiving moves them.
    await db.updateTable("documents").set({ slug: "agri-summit-2027" }).where("id", "=", agri.id).execute();
    await moveEvent(bank.id, { date: inDays(-1) });
    await db.updateTable("documents").set({ status: "archived" }).where("id", "=", craft.id).execute();
    assert.equal(await total("upcoming"), 2);
    assert.equal(await total("archived"), 2);
    assert.equal((await admin.inject({ url: "/api/admin/summary" })).json().new.event_interest, 2, "the sidebar counts upcoming events only");

    const lists = (view: string) => admin.inject({ url: `/api/admin/submissions/events?view=${view}` }).then((r) => r.json().items);
    assert.deepEqual(await lists("upcoming"), [{ key: agri.key, title: "Agri Summit", date: inDays(10), committee: null, entries: 2, new: 2, repeats: 0, event: { id: agri.id, state: "published" } }]);
    assert.deepEqual((await lists("archived")).map((l: any) => [l.title, l.event.state]), [["Craft Fair", "archived"], ["Bank Meet", "published"]]);

    // An event deleted for good leaves its list in Archived under its old web address.
    await db.deleteFrom("documents").where("id", "=", craft.id).execute();
    const orphan = (await lists("archived")).find((l: any) => l.title === "Craft Fair");
    assert.deepEqual([orphan.key, orphan.event, orphan.entries], ["s:craft-fair", null, 1]);
  });

  it("filters by several events, committees, statuses and member answers at once", async () => {
    const { app, admin } = await makeApp();
    const a = await addEvent({ slug: "agri", title: "Agri", committee: "Agri Committee" });
    const b = await addEvent({ slug: "bank", title: "Bank", committee: "Bank Committee" });
    const c = await addEvent({ slug: "craft", title: "Craft", committee: "Craft Committee" });
    await send(app, "event-interest", interest(a.slug, { member: "yes" }));
    const kiran = await send(app, "event-interest", interest(a.slug, { email: "kiran@example.org", member: "no" }));
    await send(app, "event-interest", interest(b.slug, { email: "meena@example.org" }));
    await send(app, "event-interest", interest(c.slug, { email: "omar@example.org", member: "yes" }));
    await send(app, "event-interest", interest(a.slug, { attendees: 3, member: "yes" }));
    await admin.inject({ method: "PATCH", url: `/api/admin/submissions/${kiran}`, payload: { status: "contacted" } });

    const total = (qs: string) => admin.inject({ url: `/api/admin/submissions?type=event_interest&${qs}` }).then((r) => r.json().total);
    assert.equal(await total(`event=${a.key}&event=${c.key}`), 4);
    assert.equal(await total(`event=${b.key}`), 1);
    assert.equal(await total("committee=Agri%20Committee&committee=Bank%20Committee"), 4);
    assert.equal(await total("status=new&status=contacted"), 5);
    assert.equal(await total("status=contacted"), 1);
    assert.equal(await total("member=yes"), 3);
    assert.equal(await total("member=none"), 1);
    assert.equal(await total("member=no&member=none"), 2);
    assert.equal(await total("repeats=only"), 1);
    assert.equal(await total("repeats=hide"), 4);
    assert.equal(await total(`event=${a.key}&member=yes&repeats=hide`), 1);

    // Received dates are days in India, both ends included.
    await sql`update submissions set created_at = now() - interval '10 days' where reference = ${kiran}`.execute(db);
    assert.equal(await total(`from=${inDays(-3)}`), 4);
    assert.equal(await total(`to=${inDays(-10)}`), 1);
    assert.equal(await total(`from=${inDays(0)}&to=${inDays(0)}`), 4);

    for (const qs of ["from=2026-02-31", "event=bogus", "event=e:99999999999", "member=maybe", "view=past"]) {
      assert.equal((await admin.inject({ url: `/api/admin/submissions?type=event_interest&${qs}` })).statusCode, 400, qs);
    }
  });

  it("exports an archived event's list, then lets only a Super Admin delete it after typing its name", async () => {
    const { app, admin } = await makeApp();
    const plain = await signedIn(app, "admin");
    const agri = await addEvent({ slug: "agri", title: "Agri Summit" });
    const bank = await addEvent({ slug: "bank", title: "Bank Meet", date: inDays(2) });
    const kept = await send(app, "event-interest", interest(agri.slug));
    const gone = [await send(app, "event-interest", interest(bank.slug, { email: "meena@example.org" })), await send(app, "event-interest", interest(bank.slug, { email: "omar@example.org" }))];
    const del = (client: typeof admin, event: string, confirm: string) => client.inject({ method: "POST", url: "/api/admin/submissions/events/delete", payload: { event, confirm } });

    assert.equal((await del(admin, bank.key, "Bank Meet")).statusCode, 409, "not while the event is upcoming");
    await moveEvent(bank.id, { date: inDays(-30) });

    const csv = await admin.inject({ url: `/api/admin/submissions/export?type=event_interest&format=csv&view=archived&event=${bank.key}` });
    assert.match(csv.headers["content-disposition"] as string, /filename="event-interest-archived-\d{4}-\d{2}-\d{2}\.csv"/);
    assert.equal(csv.body.split("\r\n").length, 4);
    const exported = await db.selectFrom("audit_log").select("summary").where("action", "=", "submission.exported").executeTakeFirstOrThrow();
    assert.equal(exported.summary, 'Exported 2 event interest entries as CSV (archived events; event "Bank Meet")');

    assert.equal((await del(plain, bank.key, "Bank Meet")).statusCode, 403, "Admins can't delete");
    assert.equal((await del(admin, bank.key, "Bank")).statusCode, 400, "the name must match");
    const ids = (await db.selectFrom("submissions").select("id").where("reference", "in", gone).execute()).map((r) => r.id);
    const done = await del(admin, bank.key, "  bank   MEET ");
    assert.equal(done.statusCode, 200);
    assert.deepEqual(done.json(), { deleted: 2 });

    assert.deepEqual((await db.selectFrom("submissions").select("reference").execute()).map((r) => r.reference), [kept]);
    assert.equal((await db.selectFrom("email_outbox").select("id").where("submission_id", "in", ids).execute()).length, 0, "their emails go too");
    const logged = await db.selectFrom("audit_log").select(["summary", "target_id"]).where("action", "=", "submission.deleted").executeTakeFirstOrThrow();
    assert.deepEqual(logged, { summary: `Deleted 2 event interest entries for "Bank Meet" (event date ${inDays(-30)})`, target_id: bank.key });
    assert.equal((await del(admin, bank.key, "Bank Meet")).statusCode, 404);
  });
});
