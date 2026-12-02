import { Link, useLoaderData, useSearchParams } from "react-router";
import Pagination from "../components/common/Pagination.jsx";
import PageTitle from "../components/common/PageTitle.jsx";
import Img, { CoverImage } from "../components/Img.jsx";
import { list } from "../lib/content.server.js";
import { archiveEnd, galleryStart } from "../lib/events.js";
import { dayMonthYear, timeRange } from "../lib/format.js";
import { icons } from "../ui/assets.js";
import styles from "./Events.module.css";

const eventIcons = icons.event;
const PER_PAGE = 24;

// Three views, all by event date, so staff never move anything by hand: Upcoming; Past Events, a gallery
// of the last 12 months; and the Archive, one calendar year at a time.
const tabs = [
  { key: "upcoming", label: "Upcoming", heading: "Upcoming Events" },
  { key: "past", label: "Past", heading: "Past Events" },
  { key: "archive", label: "Archive", heading: "Events Archive" },
];

export async function loader({ request }) {
  const params = new URL(request.url).searchParams;
  const tab = tabs.some((t) => t.key === params.get("tab")) ? params.get("tab") : "upcoming";
  const page = Math.max(1, Number(params.get("page")) || 1);

  if (tab === "upcoming") {
    const upcoming = await list("event", { when: "upcoming", limit: 100 });
    return { tab, events: upcoming.items };
  }
  if (tab === "past") {
    const past = await list("event", { when: "past", from: galleryStart(), page, limit: PER_PAGE });
    return { tab, events: past.items, page, pages: Math.ceil(past.total / PER_PAGE) };
  }

  // The Archive's years run from its newest event back to its oldest; it opens on the newest.
  const until = archiveEnd();
  const newest = await list("event", { when: "past", to: until, limit: 1 });
  if (!newest.total) return { tab, years: [], events: [] };
  const oldest = await list("event", { when: "past", to: until, limit: 1, page: newest.total });
  const first = Number(newest.items[0].date.slice(0, 4));
  const last = Number(oldest.items[0].date.slice(0, 4));
  const years = Array.from({ length: first - last + 1 }, (_, i) => first - i);
  const asked = Number(params.get("year"));
  const year = years.includes(asked) ? asked : first;
  const end = `${year}-12-31` < until ? `${year}-12-31` : until;
  const found = await list("event", { when: "past", from: `${year}-01-01`, to: end, page, limit: PER_PAGE });
  return { tab, years, year, events: found.items, page, pages: Math.ceil(found.total / PER_PAGE) };
}

export const meta = () => [
  { title: "Events & Conference – FTCCI" },
  { name: "description", content: "Upcoming FTCCI conferences, expos, forums and member events, a gallery of the past year's events, and the archive." },
];

function EventCard({ e }) {
  return (
    <Link to={`/events/${e.slug}`} className={styles.card}>
      <div className={styles.media}>
        <Img media={e.image} alt="" sizes="(min-width: 1200px) 400px, 100vw" />
      </div>
      <div className={styles.body}>
        <h3>{e.title}</h3>
        {e.subtitle && <p className={styles.subtitle}>{e.subtitle}</p>}
        <p className={styles.meta}>
          <img src={eventIcons.calendar} alt="" width="17" height="17" />
          <time dateTime={e.date}>{dayMonthYear(e.date)}</time>
          {e.startTime && ` | ${timeRange(e.startTime, e.endTime, true)}`}
        </p>
        {e.venue && (
          <p className={styles.meta}>
            <img src={eventIcons.pin} alt="" width="17" height="17" />
            {e.venue}
          </p>
        )}
      </div>
    </Link>
  );
}

function Archive({ years, year, events, go }) {
  if (!years.length) return <p className={styles.empty}>Events move to the Archive a year after they take place.</p>;
  return (
    <>
      <div className={styles.periods} role="group" aria-label="Choose a year">
        {years.map((y) => (
          <button
            key={y}
            type="button"
            aria-pressed={year === y}
            className={`${styles.period} ${year === y ? styles.periodOn : ""}`}
            onClick={() => go({ tab: "archive", year: String(y) })}
          >
            {y}
          </button>
        ))}
      </div>
      {events.length === 0 ? (
        <p className={styles.empty}>No events are listed in the Archive for {year}.</p>
      ) : (
        <ul className={styles.pastList}>
          {events.map((e) => (
            <li key={e.slug} className={styles.pastRow}>
              <Link to={`/events/${e.slug}`} className={styles.pastLink}>
                <CoverImage media={e.image} className={styles.pastImg} sizes="240px" />
                <div className={styles.pastBody}>
                  <h3>{e.title}</h3>
                  <p className={styles.pastDate}>
                    <img src={eventIcons.calendar} alt="" width="17.36" height="17.36" />
                    <time dateTime={e.date}>{dayMonthYear(e.date)}</time>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function Events() {
  const data = useLoaderData();
  const [, setParams] = useSearchParams();
  const { tab, events } = data;
  const go = (params) => setParams(params, { preventScrollReset: true });
  const heading = tabs.find((t) => t.key === tab).heading;
  // The page number goes with whatever else the view needs (the Archive's year).
  const toPage = (n) => go({ tab, ...(data.year ? { year: String(data.year) } : {}), ...(n > 1 ? { page: String(n) } : {}) });

  return (
    <>
      <PageTitle crumb="Home > Events" title="Events & Conference" />
      <section className={`${styles.section} ${tab === "upcoming" ? "" : styles.pastSection}`}>
        <div className="container">
          <div className={styles.headRow}>
            <h2 className={styles.heading}>{heading}</h2>
            <div className={styles.toggle} role="group" aria-label="Show events">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={tab === t.key}
                  className={tab === t.key ? styles.toggleOn : undefined}
                  onClick={() => go(t.key === "upcoming" ? {} : { tab: t.key })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {tab === "archive" ? (
            <Archive years={data.years} year={data.year} events={events} go={go} />
          ) : events.length ? (
            <>
              {tab === "past" && <p className={styles.note}>Events from the last 12 months. Older events are in the <Link to="/events?tab=archive">Archive</Link>.</p>}
              <div className={styles.grid}>
                {events.map((e) => (
                  <EventCard key={e.slug} e={e} />
                ))}
              </div>
            </>
          ) : tab === "past" ? (
            <p className={styles.empty}>
              No events have taken place in the last 12 months. Older events are in the <Link to="/events?tab=archive">Archive</Link>.
            </p>
          ) : (
            <p className={styles.empty}>
              No upcoming events are scheduled right now. <Link to="/events?tab=past">See past events</Link>.
            </p>
          )}

          {data.pages > 1 && <Pagination page={data.page} pages={data.pages} onChange={toPage} />}
        </div>
      </section>
    </>
  );
}
