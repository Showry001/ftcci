// Staff roles. Admins and Super Admins see the whole admin. An in-charge sees one desk only: the website
// submissions of one kind, nothing else (no content, media, newsletter or other desks). The server
// enforces this on every request; the admin only hides what the server would refuse.
import type { StaffRole, SubmissionType } from "../db/schema.ts";

export const ROLES: StaffRole[] = ["super_admin", "admin", "hall_booking_incharge", "membership_incharge"];

export const roleLabel: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  hall_booking_incharge: "Hall Booking In-charge",
  membership_incharge: "Membership In-charge",
};

// The one kind of submission each in-charge handles. In-charges also receive the notification email
// for each new submission of that kind (see ../lib/submissions.ts).
const desks: Partial<Record<StaffRole, SubmissionType>> = {
  hall_booking_incharge: "hall_booking",
  membership_incharge: "membership",
};

/** The kind of submission this role is limited to, or null for Admins and Super Admins. */
export const deskOf = (role: StaffRole): SubmissionType | null => desks[role] ?? null;

/** The in-charge role for this kind of submission, if it has one. */
export const inChargeFor = (type: SubmissionType): StaffRole | null =>
  (Object.keys(desks) as StaffRole[]).find((role) => desks[role] === type) ?? null;
