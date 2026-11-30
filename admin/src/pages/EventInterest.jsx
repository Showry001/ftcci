import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, download, query } from "../api.js";
import { useAuth } from "../auth.jsx";
import { useChoices } from "../choices.js";
import fields from "../cms/Fields.module.css";
import media from "../cms/Media.module.css";
import { useSummary } from "../Layout.jsx";
import { sectionBySlug, statuses } from "../sections.js";
import { DateFilter, Message, MultiSelect, PageHead, Pagination, SearchBox, Select } from "../ui.jsx";
import ui from "../ui.module.css";
import styles from "./EventInterest.module.css";
import SubmissionTable from "./SubmissionTable.jsx";

const section = sectionBySlug["event-interest"];
const views = [
  { value: "upcoming", label: "Upcoming events" },
  { value: "archived", label: "Archived" },
];
const memberOptions = [
  { value: "yes", label: "Member" },
  { value: "no", label: "Not a member" },
  { value: "none", label: "Not answered" },
];
const repeatOptions = [
  { value: "", label: "Include repeats" },
  { value: "hide", label: "Leave out repeats" },
  { value: "only", label: "Repeats only" },
];
const eventDate = (iso) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const entries = (n) => `${n} ${n === 1 ? "entry" : "entries"}`;
const sameName = (s) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
// Where an archived event is now, when that isn't simply "its date has passed".
const eventState = { archived: "Event archived", bin: "Event is in the Bin" };

// Event Interest: Upcoming shows events still to come (today included); each event's list moves to Archived
// on its own the day after the event, or once the event is archived. Every filter can take several values,
// and the exports give exactly what the list shows. In Archived, a Super Admin can delete an event's list.
export default function EventInterest() {
  const { user } = useAuth();
  const { refresh } = useSummary();
  const superAdmin = user.role === "super_admin";
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "archived" ? "archived" : "upcoming";
  const filters = {
    q: params.get("q") ?? "",
    event: params.getAll("event"),
    committee: params.getAll("committee"),
    status: params.getAll("status"),
    member: params.getAll("member"),
    repeats: params.get("repeats") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
  };
  const page = Number(params.get("page")) || 1;
  const filtered = Object.values(filters).some((v) => v.length > 0);
  const [search, setSearch] = useState(filters.q);
  const [data, setData] = useState(null);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [reload, setReload] = useState(0);
  const committees = useChoices("committees");
  const key = params.toString();

  useEffect(() => setSearch(filters.q), [filters.q]);

  // Search as you type, a moment after the last key.
  useEffect(() => {
    if (search === filters.q) return;
    const t = setTimeout(() => update({ q: search }), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let live = true;
    setEvents(null);
    api.get(`/submissions/events${query({ view })}`).then(
      (d) => live && setEvents(d.items),
      (e) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [view, reload]);

  useEffect(() => {
    let live = true;
    setError("");
    api.get(`/submissions${query({ type: section.type, view, ...filters, page })}`).then(
      (d) => live && setData(d),
      (e) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [key, reload]);

  /** Changes some filters and goes back to the first page. */
  function update(next) {
    const merged = { view, ...filters, ...next };
    const out = new URLSearchParams();
    for (const [name, value] of Object.entries(merged)) {
      for (const v of [].concat(value)) if (v && !(name === "view" && v === "upcoming")) out.append(name, v);
    }
    setParams(out);
  }
  const goTo = (p) => {
    const next = new URLSearchParams(params);
    if (p > 1) next.set("page", String(p));
    else next.delete("page");
    setParams(next);
  };
  // A different tab starts with no filters, since its events are different.
  const switchView = (v) => {
    setNotice("");
    setParams(v === "archived" ? { view: v } : {});
  };

  async function exportAs(format, only) {
    setExporting(only ? `${only.key}:${format}` : format);
    setError("");
    setNotice("");
    try {
      await download(`/submissions/export${query({ type: section.type, format, view, ...(only ? { event: only.key } : { ...filters }) })}`);
    } catch (e) {
      setError(e.message);
    }
    setExporting("");
  }

  function deleted(message, list) {
    setNotice(message);
    if (filters.event.includes(list.key)) update({ event: filters.event.filter((k) => k !== list.key) });
    setReload((n) => n + 1);
    refresh();
  }

  const counts = data?.counts;
  const eventOptions = (events ?? []).map((e) => ({ value: e.key, label: e.title, note: `${e.date ? eventDate(e.date) : "Date not known"} · ${entries(e.entries)}` }));
  // The Services page's committees, plus any still set on events in this view.
  const committeeOptions = [...new Set([...(committees.items ?? []), ...(events ?? []).map((e) => e.committee).filter(Boolean)])].map((c) => ({ value: c, label: c }));
  const statusOptions = statuses.map((s) => ({ value: s.value, label: s.label, note: counts ? entries(counts[s.value]) : undefined }));

  return (
    <>
      <PageHead title={section.title} intro={section.intro}>
        <div className={ui.headActions}>
          {["csv", "json"].map((format) => (
            <button key={format} type="button" className={ui.button} disabled={Boolean(exporting) || !data || data.total === 0} onClick={() => exportAs(format)}>
              {exporting === format ? "Exporting…" : `Export ${format.toUpperCase()}`}
            </button>
          ))}
        </div>
      </PageHead>

      <nav className={styles.tabs} aria-label="Show interest for">
        {views.map((v) => (
          <button key={v.value} type="button" aria-pressed={view === v.value} onClick={() => view !== v.value && switchView(v.value)}>
            {v.label}
          </button>
        ))}
      </nav>
      <p className={styles.help}>
        {view === "upcoming"
          ? "Events still to come, today's included. Each event's list moves to Archived on its own the day after the event, or as soon as the event is archived."
          : `Events that have passed or been archived. Export a list to keep a copy.${superAdmin ? " Delete it once FTCCI no longer needs the details." : " Only a Super Admin can delete a list."}`}
      </p>

      {notice && <Message tone="success">{notice}</Message>}

      {view === "archived" && (
        <section className={styles.archived} aria-labelledby="archived-title">
          <h2 id="archived-title" className={styles.heading}>Archived events</h2>
          <div className={ui.card}>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Event date</th>
                  <th scope="col">Entries</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {events?.map((e) => (
                  <tr key={e.key}>
                    <td data-label="Event">
                      <span className={ui.primary}>{e.title}</span>
                      {e.committee && <span className={ui.secondary}>{e.committee}</span>}
                      {(e.event === null || eventState[e.event.state]) && <span className={ui.secondary}>{e.event === null ? "Event deleted" : eventState[e.event.state]}</span>}
                    </td>
                    <td data-label="Event date">{e.date ? eventDate(e.date) : "Not known"}</td>
                    <td data-label="Entries">
                      <span className={ui.primary}>{e.entries}</span>
                      <span className={ui.secondary}>
                        {e.new} new · {e.repeats} {e.repeats === 1 ? "repeat" : "repeats"}
                      </span>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button type="button" className={ui.view} aria-label={`Show the entries for ${e.title}`} onClick={() => update({ event: [e.key] })}>
                          Show entries
                        </button>
                        {["csv", "json"].map((format) => (
                          <button key={format} type="button" className={ui.view} disabled={Boolean(exporting)} aria-label={`Export ${e.title} as ${format.toUpperCase()}`} onClick={() => exportAs(format, e)}>
                            {exporting === `${e.key}:${format}` ? "Exporting…" : format.toUpperCase()}
                          </button>
                        ))}
                        {superAdmin && (
                          <button type="button" className={`${ui.view} ${styles.danger}`} aria-label={`Delete the list for ${e.title}`} onClick={() => setDeleting(e)}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {events && events.length === 0 && <p className={ui.empty}>No archived events yet. An event's list moves here the day after the event.</p>}
            {!events && <p className={ui.empty}>Loading…</p>}
          </div>
          <h2 className={styles.heading}>Entries</h2>
        </section>
      )}

      <div className={`${ui.filters} ${view === "archived" ? styles.near : ""}`}>
        <SearchBox label="Search event interest" value={search} onChange={setSearch} />
        <MultiSelect wide label="Event" all="All events" plural="events" value={filters.event} onChange={(v) => update({ event: v })} options={eventOptions} />
        <MultiSelect wide label="Committee" all="All committees" plural="committees" value={filters.committee} onChange={(v) => update({ committee: v })} options={committeeOptions} />
        <MultiSelect label="Status" all="All statuses" plural="statuses" value={filters.status} onChange={(v) => update({ status: v })} options={statusOptions} />
        <MultiSelect label="FTCCI member" all="Members and others" plural="answers" value={filters.member} onChange={(v) => update({ member: v })} options={memberOptions} />
        <Select label="Repeats" value={filters.repeats} onChange={(v) => update({ repeats: v })} options={repeatOptions} />
        <DateFilter label="Received from" value={filters.from} max={filters.to} onChange={(v) => update({ from: v })} />
        <DateFilter label="Received to" value={filters.to} min={filters.from} onChange={(v) => update({ to: v })} />
        {filtered && (
          <button type="button" className={styles.clear} onClick={() => setParams(view === "archived" ? { view } : {})}>
            Clear filters
          </button>
        )}
      </div>

      {error && <Message tone="error">{error}</Message>}

      <SubmissionTable
        slug={section.slug}
        items={data?.items ?? null}
        loading={!data && !error}
        empty={
          filtered
            ? "Nothing matches these filters."
            : view === "upcoming"
              ? "No interest registered for upcoming events yet. New entries appear here as soon as they are sent."
              : "No entries for archived events."
        }
      />
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={goTo} />}

      {deleting && <DeleteList list={deleting} onClose={() => setDeleting(null)} onDeleted={deleted} />}
    </>
  );
}

// Confirms deleting one archived event's list by typing the event's name, as the server also checks.
function DeleteList({ list, onClose, onDeleted }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current.showModal();
    input.current.focus();
  }, []);

  async function remove(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { deleted } = await api.post("/submissions/events/delete", { event: list.key, confirm: typed });
      dialog.current.close();
      onDeleted(`Deleted ${entries(deleted)} for ${list.title}.`, list);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className={`${media.dialog} ${styles.dialog}`} aria-labelledby="delete-title" onClose={onClose}>
      <div className={media.dialogHead}>
        <h2 id="delete-title">Delete this list?</h2>
        <button type="button" className={media.close} onClick={() => dialog.current.close()} aria-label="Close">✕</button>
      </div>
      <form className={styles.form} onSubmit={remove}>
        <p>
          This permanently deletes all {entries(list.entries)} for <strong>{list.title}</strong>
          {list.date ? ` (${eventDate(list.date)})` : ""}, with the emails sent about them. It can't be undone.
        </p>
        <p className={fields.help}>Export the list first if FTCCI needs to keep a copy. The activity log records only the number of entries and the event's name.</p>
        <div className={fields.field}>
          <label htmlFor="delete-confirm" className={fields.label}>Type the event name to confirm</label>
          <input ref={input} id="delete-confirm" className={fields.input} autoComplete="off" spellCheck={false} maxLength={300} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <p className={fields.help}>{list.title}</p>
        </div>
        {error && <Message tone="error">{error}</Message>}
        <div className={styles.buttons}>
          <button type="submit" className={`${ui.button} ${ui.dangerButton}`} disabled={busy || sameName(typed) !== sameName(list.title)}>
            {busy ? "Deleting…" : `Delete ${entries(list.entries)}`}
          </button>
          <button type="button" className={ui.button} onClick={() => dialog.current.close()}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
