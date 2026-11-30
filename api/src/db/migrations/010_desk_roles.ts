import { type Kysely, sql } from "kysely";

// Two roles for FTCCI's desks: a Hall Booking In-charge and a Membership In-charge each see and handle
// only their own kind of website submission, and receive its notification emails.
export async function up(db: Kysely<any>): Promise<void> {
  await sql`alter table staff_users drop constraint staff_users_role_check,
    add constraint staff_users_role_check check (role in ('super_admin', 'admin', 'hall_booking_incharge', 'membership_incharge'))`.execute(db);
}

// Refuses while any in-charge account exists, so no account is left with a role the admin doesn't know.
export async function down(db: Kysely<any>): Promise<void> {
  await sql`alter table staff_users drop constraint staff_users_role_check,
    add constraint staff_users_role_check check (role in ('super_admin', 'admin'))`.execute(db);
}
