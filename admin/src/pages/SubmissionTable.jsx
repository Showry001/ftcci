import { Link } from "react-router-dom";
import { formatDate, formatTime } from "../api.js";
import { icons, statusLabel } from "../sections.js";
import { Pill } from "../ui.jsx";
import ui from "../ui.module.css";

// The table on the submission list pages (Figma "Desktop - 217" Events list layout). `items` is null
// while loading. Event Interest rows also show the event's committee.
export default function SubmissionTable({ slug, items, loading, empty }) {
  return (
    <div className={ui.card}>
      <table className={ui.table}>
        <thead>
          <tr>
            <th scope="col">Reference</th>
            <th scope="col">From</th>
            <th scope="col">Details</th>
            <th scope="col">Contact</th>
            <th scope="col">Received</th>
            <th scope="col">Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items?.map((s) => (
            <tr key={s.reference}>
              <td data-label="Reference">
                <span className={`${ui.primary} ${ui.nowrap}`}>{s.reference}</span>
              </td>
              <td data-label="From">
                <span className={ui.primary}>{s.name}</span>
                {s.organisation && <span className={ui.secondary}>{s.organisation}</span>}
              </td>
              <td data-label="Details">
                {s.summary}
                {s.committee && <span className={ui.secondary}>{s.committee}</span>}
                {s.repeat_of && <span className={ui.tag}>Repeat of {s.repeat_of}</span>}
              </td>
              <td data-label="Contact">
                <span>{s.email}</span>
                {s.phone && <span className={ui.secondary}>{s.phone}</span>}
              </td>
              <td data-label="Received">
                <span className={ui.iconLine}>
                  <img src={icons.calendar} alt="" />
                  {formatDate(s.created_at)}
                </span>
                <span className={ui.iconLine}>
                  <img src={icons.clock} alt="" />
                  {formatTime(s.created_at)}
                </span>
              </td>
              <td data-label="Status">
                <Pill tone={s.status}>{statusLabel[s.status]}</Pill>
              </td>
              <td>
                <Link to={`/submissions/${slug}/${s.reference}`} className={ui.view}>
                  <img src={icons.eye} alt="" width="15" height="11" /> View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items && items.length === 0 && <p className={ui.empty}>{empty}</p>}
      {loading && <p className={ui.empty}>Loading…</p>}
    </div>
  );
}
