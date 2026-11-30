import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { bumpContentVersion } from "../src/content/cache.ts";
import { type Client, HALLS, addEvent, db, hallBooking, inDays, makeApp, proof, resetDb, signedIn, staffUser, testImage, upload } from "./helpers.ts";

type App = Awaited<ReturnType<typeof makeApp>>["app"];
const COMMITTEES = ["Agriculture & Food Processing Committee", "Banking & Finance Committee", "=HYPERLINK Committee"];
let visitor = 0;
const post = (app: App, form: string, data: object) =>
  proof(app).then((altcha) => app.inject({ method: "POST", url: `/api/forms/${form}`, payload: { data, altcha }, remoteAddress: `203.0.113.${++visitor}` }));

const membership = {
  organisation: "Sri Lakshmi Polymers", constitution: "LLP", panel: "e", business: ["Manufacturing"], activities: "PVC pipes",
  address: "Plot 12, IDA Cherlapally", city: "Hyderabad", pin: "500051", email: "info@slp.example", repName: "K. Srinivas",
  repDesignation: "Director", repEmail: "k@slp.example", repMobile: "+91 90000 11122",
};
const interest = (event: string, overrides: object = {}) => ({ event, eventTitle: `Title of ${event}`, name: "Anita Rao", email: "anita@example.org", mobile: "+91 98480 00011", attendees: 2, ...overrides });
const notified = (kind: string) =>
  db.selectFrom("email_outbox").select("to_address").where("kind", "=", kind).orderBy("id").execute().then((rows) => rows.map((r) => r.to_address));

async function publishServices(committees = COMMITTEES) {
  const data = JSON.stringify({ halls: HALLS.map((name) => ({ name })), expertCommittees: committees });
  await db.deleteFrom("documents").where("type", "=", "services").execute();
  await db
    .insertInto("documents")
    .values({ type: "services", slug: null, status: "published", data, published_data: data, title: "Services page", sort_date: null, publish_at: null, published_at: new Date(), has_changes: false })
    .execute();
  bumpContentVersion();
}

const createEvent = (admin: Client, data: object) => admin.inject({ method: "POST", url: "/api/admin/content/event", payload: { data: { title: "Agri Summit", date: inDays(20), ...data } } });

describe("in-charge roles", () => {
  beforeEach(async () => {
    await resetDb();
    await publishServices();
  });

  it("lets an in-charge see and handle only their own desk", async () => {
    const { app, admin } = await makeApp();
    const booking = (await post(app, "hall-booking", hallBooking())).json().reference;
    const application = (await post(app, "membership", membership)).json().reference;
    const desk = await signedIn(app, "hall_booking_incharge");

    const own = (await desk.inject({ url: "/api/admin/submissions?type=hall_booking" })).json();
    assert.deepEqual(own.items.map((i: any) => i.reference), [booking]);
    assert.equal((await desk.inject({ url: "/api/admin/submissions?type=membership" })).statusCode, 403);
    assert.equal((await desk.inject({ url: `/api/admin/submissions/${booking}` })).statusCode, 200);
    assert.equal((await desk.inject({ url: `/api/admin/submissions/${application}` })).statusCode, 404);
    assert.equal((await desk.inject({ method: "PATCH", url: `/api/admin/submissions/${application}`, payload: { status: "closed" } })).statusCode, 404);
    assert.equal((await desk.inject({ method: "PATCH", url: `/api/admin/submissions/${booking}`, payload: { status: "contacted" } })).json().submission.status, "contacted");

    const summary = (await desk.inject({ url: "/api/admin/summary" })).json();
    assert.deepEqual(summary, { new: { hall_booking: 0 }, failedEmails: 0 });

    // Failed emails of another desk can't be retried.
    await db.updateTable("email_outbox").set({ status: "failed", attempts: 8 }).execute();
    const { emails } = (await admin.inject({ url: `/api/admin/submissions/${application}` })).json();
    assert.equal((await desk.inject({ method: "POST", url: `/api/admin/emails/${emails[0].id}/retry` })).statusCode, 409);
    assert.equal((await desk.inject({ url: "/api/admin/summary" })).json().failedEmails, 2, "only this desk's failed emails count");

    for (const url of ["/api/admin/dashboard", "/api/admin/newsletter", "/api/admin/content/event", "/api/admin/pages", "/api/admin/media", "/api/admin/choices/committees", "/api/admin/staff", "/api/admin/activity", "/api/admin/submissions/export?type=event_interest&format=csv", "/api/admin/submissions/events"]) {
      assert.equal((await desk.inject({ url })).statusCode, 403, url);
    }
    assert.equal((await desk.inject({ method: "POST", url: "/api/admin/content/event", payload: { data: { title: "x" } } })).statusCode, 403);
    const file = await upload(desk, { name: "a.jpg", data: await testImage() });
    assert.equal(file.statusCode, 403);
    assert.equal((await db.selectFrom("media").select("id").execute()).length, 0);

    // Admins still see every desk.
    assert.equal((await admin.inject({ url: "/api/admin/submissions?type=membership" })).json().total, 1);
  });

  it("emails new bookings and applications to the desk's active in-charges instead of the fixed address", async () => {
    const { app, admin } = await makeApp();
    await post(app, "hall-booking", hallBooking());
    assert.deepEqual(await notified("hall_booking_notify"), ["bookings@ftcci.test"], "no in-charge yet: the fixed address");

    // A Super Admin adds the in-charges.
    const added = await admin.inject({ method: "POST", url: "/api/admin/staff", payload: { name: "Ravi", email: "ravi@ftcci.test", role: "hall_booking_incharge" } });
    assert.equal(added.statusCode, 201);
    await staffUser("hall_booking_incharge", { email: "sita@ftcci.test" });
    const away = await staffUser("hall_booking_incharge", { email: "away@ftcci.test" });
    await db.updateTable("staff_users").set({ disabled_at: new Date() }).where("id", "=", away.id).execute();
    await staffUser("membership_incharge", { email: "members@ftcci.test" });

    await db.deleteFrom("email_outbox").execute();
    await post(app, "hall-booking", { ...hallBooking(), purpose: "Annual general meeting" });
    await post(app, "membership", membership);
    await post(app, "contact", { name: "Asha", email: "asha@example.org", subject: "Events", message: "Hello", agree: true });
    assert.deepEqual(await notified("hall_booking_notify"), ["ravi@ftcci.test", "sita@ftcci.test"]);
    assert.deepEqual(await notified("membership_notify"), ["members@ftcci.test"]);
    assert.deepEqual(await notified("contact_notify"), ["info@ftcci.test"], "other forms keep their fixed address");
  });
});

describe("event committees", () => {
  beforeEach(async () => {
    await resetDb();
    await publishServices();
  });

  it("takes the committee from the Services page list and never shows it on the website", async () => {
    const { app, admin } = await makeApp();
    assert.deepEqual((await admin.inject({ url: "/api/admin/choices/committees" })).json().items, COMMITTEES);
    assert.equal((await createEvent(admin, { committee: "Made-up Committee" })).json().fields.committee, "Choose an option from the list.");
    const created = await createEvent(admin, { committee: COMMITTEES[1] });
    assert.equal(created.statusCode, 201);
    const doc = created.json();
    assert.equal(doc.data.committee, COMMITTEES[1]);

    // A committee already on the event stays valid after the Services page changes; new picks must be listed.
    await publishServices(["Banking, Finance & Taxation Committee"]);
    const save = (committee: string) => admin.inject({ method: "PUT", url: `/api/admin/content/doc/${doc.id}`, payload: { data: { ...doc.data, committee } } });
    assert.equal((await save(COMMITTEES[1])).statusCode, 200);
    assert.equal((await save(COMMITTEES[0])).statusCode, 400);

    // Published data keeps the committee for staff, but the public API leaves it out.
    const published = JSON.stringify(doc.data);
    await db.updateTable("documents").set({ status: "published", published_data: published, published_at: new Date() }).where("id", "=", doc.id).execute();
    bumpContentVersion();
    const item = (await app.inject({ url: `/api/content/item/event/${doc.slug}` })).json();
    assert.equal(item.title, "Agri Summit");
    assert.equal("committee" in item, false);
    const list = (await app.inject({ url: "/api/content/list/event?when=upcoming" })).json();
    assert.equal("committee" in list.items[0], false);

    // Changing only the committee doesn't ask staff to publish; other changes still do.
    assert.equal((await save("Banking, Finance & Taxation Committee")).json().hasChanges, false);
    const retitled = await admin.inject({ method: "PUT", url: `/api/admin/content/doc/${doc.id}`, payload: { data: { ...doc.data, title: "Agri Summit 2027" } } });
    assert.equal(retitled.json().hasChanges, true);
  });

  it("filters Event Interest by committee and exports what the filters show", async () => {
    const { app, admin } = await makeApp();
    const agriDate = inDays(45);
    const agri = await addEvent({ slug: "agri-summit", title: "Agri Summit", committee: COMMITTEES[0], date: agriDate });
    const bank = await addEvent({ slug: "bank-meet", title: "Bank Meet", committee: COMMITTEES[2] });
    await post(app, "event-interest", interest(agri.slug, { name: "Anita Rao", message: '=cmd|"/c calc"!A1\nsecond line' }));
    await post(app, "event-interest", interest(agri.slug, { name: "Kiran", email: "kiran@example.org" }));
    await post(app, "event-interest", interest(bank.slug, { name: "Meena", email: "meena@example.org" }));

    const list = (committee: string, extra = "") => admin.inject({ url: `/api/admin/submissions?type=event_interest&committee=${encodeURIComponent(committee)}${extra}` }).then((r) => r.json());
    const agriList = await list(COMMITTEES[0]);
    assert.equal(agriList.total, 2);
    assert.deepEqual(agriList.items.map((i: any) => i.committee), [COMMITTEES[0], COMMITTEES[0]]);
    assert.equal((await list(COMMITTEES[2])).items[0].name, "Meena");
    assert.equal((await list(COMMITTEES[0], "&q=kiran")).total, 1);
    assert.equal((await admin.inject({ url: "/api/admin/submissions?type=event_interest" })).json().total, 3);

    const csv = await admin.inject({ url: `/api/admin/submissions/export?type=event_interest&format=csv&committee=${encodeURIComponent(COMMITTEES[0])}` });
    assert.equal(csv.statusCode, 200);
    assert.match(csv.headers["content-type"] as string, /^text\/csv; charset=utf-8/);
    assert.match(csv.headers["content-disposition"] as string, /^attachment; filename="event-interest-upcoming-\d{4}-\d{2}-\d{2}\.csv"$/);
    const lines = csv.body.replace(/^\uFEFF/, "").split("\r\n");
    assert.equal(lines[0], '"Reference","Received (IST)","Status","Repeat of","Event","Event date","Committee","Name","Email","Mobile","Organisation","Designation","FTCCI member","Attendees","Message"');
    assert.equal(csv.body.charCodeAt(0), 0xfeff);
    assert.equal(lines.length, 4, "header, two entries (one message runs over two lines), trailing newline");
    assert.match(csv.body, /"Kiran","kiran@example\.org","'\+91 98480 00011"/, "phone numbers can't be read as formulas");
    assert.match(csv.body, /"'=cmd\|""\/c calc""!A1\nsecond line"/, "formulas are shown as text, quotes doubled");
    assert.match(csv.body, new RegExp(`"Agri Summit","${agriDate}","Agriculture & Food Processing Committee"`));

    const json = await admin.inject({ url: `/api/admin/submissions/export?type=event_interest&format=json&committee=${encodeURIComponent(COMMITTEES[2])}` });
    const body = json.json();
    assert.deepEqual(body.filters, { view: "upcoming", events: [], committees: [COMMITTEES[2]], statuses: [], member: [], repeats: "include", receivedFrom: null, receivedTo: null, search: null });
    assert.equal(body.items.length, 1);
    assert.equal(body.items[0].committee, "=HYPERLINK Committee", "JSON keeps values as they are");
    assert.equal(body.items[0].email, "meena@example.org");

    const logged = await db.selectFrom("audit_log").select(["action", "summary"]).where("action", "=", "submission.exported").orderBy("id").execute();
    assert.deepEqual(logged.map((l) => l.summary), [
      `Exported 2 event interest entries as CSV (upcoming events; committee "${COMMITTEES[0]}")`,
      `Exported 1 event interest entry as JSON (upcoming events; committee "${COMMITTEES[2]}")`,
    ]);
    assert.equal((await admin.inject({ url: "/api/admin/submissions/export?type=hall_booking&format=csv" })).statusCode, 400);
  });
});
