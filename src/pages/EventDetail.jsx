import { useState } from "react";
import { isRouteErrorResponse, Link, useLoaderData, useRouteError } from "react-router";
import { todayInIndia } from "../../shared/forms.js";
import BackLink from "../components/BackLink.jsx";
import EventInterestForm from "../components/EventInterestForm.jsx";
import Img from "../components/Img.jsx";
import { isPreview, item } from "../lib/content.server.js";
import { pastTab } from "../lib/events.js";
import { dayMonthYear, timeRange } from "../lib/format.js";
import { icons } from "../ui/assets.js";
import NotFound from "./NotFound.jsx";
import styles from "./EventDetail.module.css";

const eventIcons = icons.event;

export async function loader({ params, request }) {
  const event = await item("event", params.slug, request);
  const ogImage = event.image ? new URL(event.image.url, request.url).href : null;
  // Which list it is in, for the breadcrumb: Upcoming, Past Events (the last 12 months) or the Archive.
  const listed = !event.archived && event.date >= todayInIndia() ? "upcoming" : pastTab(event.date);
  return Response.json({ event, ogImage, listed }, isPreview(request) ? { headers: { "Cache-Control": "private, no-store" } } : undefined);
}

export const meta = ({ data }) =>
  data
    ? [
        { title: `${data.event.title} – FTCCI` },
        { name: "description", content: data.event.intro ?? data.event.subtitle ?? data.event.title },
        { property: "og:title", content: data.event.title },
        ...(data.ogImage ? [{ property: "og:image", content: data.ogImage }] : []),
      ]
    : [];

export function ErrorBoundary() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  throw error;
}

// An event: the flyer (shown whole, at its own shape) beside the title, the details (date, venue and
// the officer in charge) and the way to register. While the event is open, the flyer itself opens
// registration too.
export default function EventDetail() {
  const { event: ev, listed } = useLoaderData();
  const upcoming = listed === "upcoming";
  const back = {
    upcoming: ["/events", "Upcoming Events"],
    past: ["/events?tab=past", "Past Events"],
    archive: [`/events?tab=archive&year=${ev.date.slice(0, 4)}`, "Events Archive"],
  }[listed];
  const [registering, setRegistering] = useState(false);
  const officer = [ev.contactName, ev.contactPhone, ev.contactEmail].some(Boolean);

  const facts = [
    { label: "Date", value: `${dayMonthYear(ev.date)}${ev.startTime ? ` | ${timeRange(ev.startTime, ev.endTime, true)}` : ""}`, icon: eventIcons.detailCalendar },
    ev.venue && { label: "Venue", value: ev.venue, icon: eventIcons.detailPin },
    officer && {
      label: "Officer in charge",
      value: (
        <>
          {ev.contactName && <span>{ev.contactName}</span>}
          {ev.contactPhone && <a href={`tel:${ev.contactPhone.replace(/[^\d+]/g, "")}`}>{ev.contactPhone}</a>}
          {ev.contactEmail && <a href={`mailto:${ev.contactEmail}`}>{ev.contactEmail}</a>}
        </>
      ),
      icon: eventIcons.detailPerson,
    },
  ].filter(Boolean);

  const flyer = (
    <Img
      className={styles.flyerImg}
      media={ev.image}
      alt={ev.intro ? `Flyer for ${ev.title}: ${ev.intro}` : `Flyer for ${ev.title}`}
      loading="eager"
      sizes="(min-width: 768px) 460px, 100vw"
    />
  );

  return (
    <>
      <section className={styles.body}>
        <div className="container">
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">›</span>
            <BackLink to={back[0]}>{back[1]}</BackLink>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{ev.title}</span>
          </nav>

          <div className={styles.layout}>
            <div className={styles.flyer}>
              {upcoming && ev.registrationUrl ? (
                <a href={ev.registrationUrl} target="_blank" rel="noopener noreferrer" className={styles.flyerLink}>
                  {flyer}
                  <span className="visually-hidden">Register (opens in a new tab)</span>
                </a>
              ) : upcoming ? (
                <button type="button" className={styles.flyerLink} onClick={() => setRegistering(true)}>
                  {flyer}
                  <span className="visually-hidden">Register your interest</span>
                </button>
              ) : (
                flyer
              )}
            </div>

            <div className={styles.side}>
              <div className={styles.heading}>
                {ev.category && <span className={styles.tag}>{ev.category}</span>}
                <h1>{ev.title}</h1>
                {ev.subtitle && <p>{ev.subtitle}</p>}
              </div>
              <div className={styles.details}>
                <h2>Event Details</h2>
                <dl>
                  {facts.map((f) => (
                    <div key={f.label}>
                      <span className={styles.factIcon}>
                        <img src={f.icon} alt="" width="19" height="19" />
                      </span>
                      <div>
                        <dt>{f.label}</dt>
                        <dd>{f.value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
                {upcoming &&
                  (ev.registrationUrl ? (
                    <a className={styles.register} href={ev.registrationUrl} target="_blank" rel="noopener noreferrer">
                      Register <span aria-hidden="true">→</span>
                      <span className="visually-hidden"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <button type="button" className={styles.register} onClick={() => setRegistering(true)}>
                      Register Interest <span aria-hidden="true">→</span>
                    </button>
                  ))}
              </div>
              {ev.brochure && (
                <a className={styles.pdf} href={ev.brochure.url} target="_blank" rel="noreferrer">Download PDF<span className="visually-hidden"> (opens in a new tab)</span></a>
              )}
            </div>
          </div>
        </div>
      </section>
      {upcoming && !ev.registrationUrl && (
        <EventInterestForm open={registering} onClose={() => setRegistering(false)} event={ev.slug} eventTitle={ev.title} />
      )}
    </>
  );
}
