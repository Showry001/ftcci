import { type Kysely, sql } from "kysely";

// Event Interest entries point at their event's record, so changing the event's web address keeps them
// together, and an entry stays with its event until the event has passed or been archived. A repeat
// (the same email for the same event, or the same form sent again unchanged within a day) keeps the
// reference of the first one.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`alter table submissions
    add column event_id integer references documents (id) on delete set null,
    add column repeat_of text`.execute(db);
  await sql`update submissions s set event_id = (
      select d.id from documents d where d.type = 'event' and d.slug = s.data->>'event' order by d.deleted_at nulls first, d.id desc limit 1)
    where s.type = 'event_interest'`.execute(db);
  await sql`update submissions s set repeat_of = f.reference
    from (select distinct on (event_id, lower(email)) id, reference, event_id, lower(email) as email
          from submissions where type = 'event_interest' and event_id is not null order by event_id, lower(email), id) f
    where s.type = 'event_interest' and s.event_id = f.event_id and lower(s.email) = f.email and s.id <> f.id`.execute(db);
  await sql`create index submissions_event_idx on submissions (event_id) where type = 'event_interest'`.execute(db);
  await sql`create index submissions_sender_idx on submissions (type, lower(email), created_at)`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`drop index submissions_sender_idx`.execute(db);
  await sql`drop index submissions_event_idx`.execute(db);
  await sql`alter table submissions drop column repeat_of, drop column event_id`.execute(db);
}
