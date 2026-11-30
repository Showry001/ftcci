import { useState } from "react";
import { isRouteErrorResponse, Link, useLoaderData, useRouteError } from "react-router";
import { todayInIndia } from "../../shared/forms.js";
import EventInterestForm from "../components/EventInterestForm.jsx";
import Img from "../components/Img.jsx";
import { isPreview, item } from "../lib/content.server.js";
import { dayMonthYear, timeRange } from "../lib/format.js";
import { icons } from "../ui/assets.js";
import NotFound from "./NotFound.jsx";
import styles from "./EventDetail.module.css";

const eventIcons = icons.event;

export async function loader({ params, request }) {
  const event = await item("event", params.slug, request);
  const ogImage = event.image ? new URL(event.image.url, request.url).href : null;
  return Response.json({ event, ogImage, upcoming: !event.archived && event.date >= todayInIndia() }, isPreview(request) ? { headers: { "Cache-Control": "private, no-store" } } : undefined);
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

// An event: a short banner with its name, then the flyer (shown whole) beside a card with the date, venue,
// status and the way to register, as on the old ftcci.in event pages.
export default function EventDetail() {
  const { event: ev, upcoming } = useLoaderData();
  const [registering, setRegistering] = useState(false);

  const facts = [
    { label: "Date", value: `${dayMonthYear(ev.date)}${ev.startTime ? ` | ${timeRange(ev.startTime, ev.endTime, true)}` : ""}`, icon: eventIcons.detailCalendar },
    ev.venue && { label: "Venue", value: ev.venue, icon: eventIcons.detailPin },
    { label: "Status", value: upcoming ? "Upcoming" : "Past event", icon: eventIcons.detailStatus },
  ].filter(Boolean);

  return (
    <>
      <section className={styles.banner}>
        <div className={styles.bannerText}>
          {ev.category && <span className={styles.tag}>{ev.category}</span>}
          <h1>{ev.title}</h1>
          {ev.subtitle && <p>{ev.subtitle}</p>}
        </div>
      </section>

      <section className={styles.body}>
        <div className={styles.inner}>
          <nav className={styles.crumbs} aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">›</span>
            <Link to="/events">Events</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{ev.title}</span>
          </nav>

          <div className={styles.layout}>
            {/* The flyer carries the event's details; its description is read out to screen readers. */}
            <div className={styles.flyer}>
              <Img className={styles.flyerBg} media={ev.image} alt="" aria-hidden="true" loading="eager" sizes="(min-width: 768px) 420px, 100vw" />
              <Img
                className={styles.flyerImg}
                media={ev.image}
                alt={ev.intro ? `Flyer for ${ev.title}: ${ev.intro}` : `Flyer for ${ev.title}`}
                loading="eager"
                sizes="(min-width: 768px) 420px, 100vw"
              />
            </div>

            <aside className={styles.side}>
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
                    <a className={styles.register} href={ev.registrationUrl} target="_blank" rel="noreferrer">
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
            </aside>
          </div>
        </div>
      </section>
      {upcoming && !ev.registrationUrl && (
        <EventInterestForm open={registering} onClose={() => setRegistering(false)} event={ev.slug} eventTitle={ev.title} />
      )}
    </>
  );
}
