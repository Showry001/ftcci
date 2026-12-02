import { sql } from "kysely";
import { displayValue } from "../../../shared/forms.js";
import type { Config } from "../config.ts";
import type { Db, SubmissionType } from "../db/schema.ts";
import { enqueue, recentlyMailed } from "../mail/outbox.ts";
import { type FormName, staffNotification, visitorAcknowledgement } from "../mail/templates.ts";
import { inChargeFor } from "../staff/roles.ts";
import { nextReference } from "./references.ts";

type Values = Record<string, any>;
const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
interface Person {
  name: string;
  email: string;
  phone: string;
  organisation: string;
}

export interface FormEntry {
  form: FormName;
  type: SubmissionType;
  prefix: string;
  /** The fixed address for this form's notifications (used when the desk has no in-charge account). */
  notify: (config: Config) => string;
  person: (v: Values) => Person;
  summary: (v: Values) => string;
}

// URL segment under /api/forms/ → how that form is stored and who hears about it.
export const formEntries: Record<string, FormEntry> = {
  "hall-booking": {
    form: "hallBooking",
    type: "hall_booking",
    prefix: "HB",
    notify: (c) => c.notify.hallBooking,
    person: (v) => ({ name: v.contact, email: v.email, phone: v.cell || v.phone || v.office || v.residence, organisation: v.company }),
    summary: (v) => `${v.halls.join(", ")} · ${shortDate(v.date)}, ${v.slots.join(", ")}`,
  },
  membership: {
    form: "membership",
    type: "membership",
    prefix: "MA",
    notify: (c) => c.notify.membership,
    person: (v) => ({ name: v.repName, email: v.repEmail, phone: v.repMobile, organisation: v.organisation }),
    summary: (v) => `${displayValue("membership", "panel", v.panel)} · ${v.membershipType || "Annual"}`,
  },
  "event-interest": {
    form: "eventInterest",
    type: "event_interest",
    prefix: "EV",
    notify: (c) => c.notify.eventInterest,
    person: (v) => ({ name: v.name, email: v.email, phone: v.mobile, organisation: v.organisation }),
    summary: (v) => `${v.eventTitle} · ${v.attendees} attending`,
  },
  contact: {
    form: "contact",
    type: "contact",
    prefix: "CT",
    notify: (c) => c.notify.contact,
    person: (v) => ({ name: v.name, email: v.email, phone: v.phone, organisation: "" }),
    summary: (v) => v.subject,
  },
};

/** Emails sent to visitor addresses; together capped per address per hour. */
export const VISITOR_KINDS = ["hall_booking_ack", "membership_ack", "event_interest_ack", "contact_ack", "newsletter_confirm"];
export const VISITOR_EMAILS_PER_HOUR = 3;

/**
 * Who is told about a new submission. Hall bookings and membership applications go to every active
 * in-charge account for that desk (one email each); while a desk has none, and for the other forms,
 * the fixed address from the settings is used.
 */
async function staffRecipients(trx: Db, config: Config, entry: FormEntry): Promise<string[]> {
  const role = inChargeFor(entry.type);
  if (role) {
    const people = await trx.selectFrom("staff_users").select("email").where("role", "=", role).where("disabled_at", "is", null).orderBy("id").execute();
    if (people.length) return people.map((p) => p.email);
  }
  return [entry.notify(config)];
}

// A form sent again unchanged within this time counts as a repeat (a double click, or a resend).
const REPEAT_WINDOW_MS = 24 * 3600_000;

/**
 * The reference of the first entry this one repeats, or null. For Event Interest that is the same email
 * for the same event, at any time; for the other forms, the same email with exactly the same details
 * within a day.
 */
async function firstCopy(trx: Db, entry: FormEntry, values: Values, email: string, eventId: number | undefined, now: Date): Promise<string | null> {
  const row = await trx
    .selectFrom("submissions")
    .select("reference")
    .where("type", "=", entry.type)
    .where((eb) => eb(eb.fn("lower", ["email"]), "=", email.toLowerCase()))
    .where("repeat_of", "is", null)
    .$if(entry.type === "event_interest", (qb) => qb.where("event_id", "=", eventId ?? null))
    .$if(entry.type !== "event_interest", (qb) =>
      qb.where("created_at", ">", new Date(now.getTime() - REPEAT_WINDOW_MS)).where(sql<boolean>`data = ${JSON.stringify(values)}::jsonb`),
    )
    .orderBy("id")
    .executeTakeFirst();
  return row?.reference ?? null;
}

/**
 * Saves a validated submission and queues its emails in one transaction. Returns the reference. A repeat
 * is saved with the first entry's reference and nobody is emailed again; the visitor's reply is the same
 * either way, so the form never shows whether an address was used before.
 */
export async function createSubmission(db: Db, config: Config, entry: FormEntry, values: Values, { now = new Date(), eventId }: { now?: Date; eventId?: number } = {}): Promise<string> {
  const person = entry.person(values);
  return db.transaction().execute(async (trx) => {
    // One sender at a time, so two copies sent together can't both count as the first.
    await sql`select pg_advisory_xact_lock(hashtext(${`${entry.type}:${person.email.toLowerCase()}`}))`.execute(trx);
    const repeatOf = await firstCopy(trx, entry, values, person.email, eventId, now);
    const reference = await nextReference(trx, entry.prefix, now);
    const { id } = await trx
      .insertInto("submissions")
      .values({
        type: entry.type,
        reference,
        name: person.name,
        email: person.email,
        phone: person.phone ?? "",
        organisation: person.organisation ?? "",
        summary: entry.summary(values),
        data: JSON.stringify(values),
        event_id: eventId ?? null,
        repeat_of: repeatOf,
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    if (repeatOf) return reference;

    const email = staffNotification(entry.form, reference, values, person, now);
    for (const to of await staffRecipients(trx, config, entry)) {
      await enqueue(trx, { kind: `${entry.type}_notify`, to, email, replyTo: person.email, submissionId: id });
    }
    if ((await recentlyMailed(trx, person.email, VISITOR_KINDS)) < VISITOR_EMAILS_PER_HOUR) {
      await enqueue(trx, {
        kind: `${entry.type}_ack`,
        to: person.email,
        email: visitorAcknowledgement(entry.form, reference, values),
        replyTo: config.mailReplyTo,
        submissionId: id,
      });
    }
    return reference;
  });
}
