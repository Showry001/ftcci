import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { longDate, scheduleDate, time12, timeRange } from "../lib/format.js";
import { assets } from "../ui/assets.js";
import Img from "./Img.jsx";
import styles from "./Events.module.css";

// Each flyer stays on screen this long before the next one slides in.
const SLIDE_MS = 5000;

// The mobile frame uses outline icons; desktop uses the filled ones.
function Icon({ src, mobileSrc, className }) {
  return (
    <picture>
      <source media="(max-width: 767px)" srcSet={mobileSrc} />
      <img className={className} src={src} alt="" />
    </picture>
  );
}

// Home "Upcoming Events": every upcoming event's flyer in a carousel (featured events first), beside the
// list of the same events in date order, with the one on show highlighted. Staff manage both under
// Events in the admin. When nothing is scheduled yet, the most recent events are shown instead.
export default function Events({ upcoming, recent }) {
  const live = upcoming.length > 0;
  const events = live ? upcoming : recent;
  const slides = [...events.filter((e) => e.featured), ...events.filter((e) => !e.featured)];
  const [active, setActive] = useState(0);
  const box = useRef(null);
  const listRef = useRef(null);
  const count = slides.length;
  const go = (i) => setActive((i + count) % count);

  // Moves on by itself, but not while the pointer or keyboard focus is on it, while it is off screen or
  // the tab is hidden, and never for people who prefer reduced motion.
  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = box.current;
    let visible = false;
    let held = false;
    let timer = 0;
    const schedule = () => {
      clearTimeout(timer);
      if (!visible || held || document.hidden) return;
      timer = setTimeout(() => {
        setActive((i) => (i + 1) % count);
        schedule();
      }, SLIDE_MS);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    io.observe(el);
    const hold = (on) => () => {
      held = on;
      schedule();
    };
    const enter = hold(true);
    const leave = hold(false);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", enter);
    el.addEventListener("focusout", leave);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", enter);
      el.removeEventListener("focusout", leave);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [count]);

  // Keeps the highlighted event in view when the list scrolls (it scrolls only the list, not the page).
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector("[data-active]");
    if (!row || list.scrollHeight <= list.clientHeight) return;
    const above = row.offsetTop < list.scrollTop;
    const below = row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight;
    if (!above && !below) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ top: row.offsetTop - (list.clientHeight - row.offsetHeight) / 2, behavior: smooth ? "smooth" : "auto" });
  }, [active]);

  if (!count) return null;
  const current = slides[active];
  return (
    <section className={styles.section} id="events" aria-labelledby="events-title" data-edit="link.event">
      <div className={styles.grid}>
        <h2 id="events-title" className={styles.title}>
          {live ? "Upcoming" : "Recent"} <span>Events</span>
        </h2>
        <Link to="/events" className={styles.outline}>See all events</Link>

        <div className={styles.carousel} ref={box} role="region" aria-roledescription="carousel" aria-label={`${live ? "Upcoming" : "Recent"} event flyers`}>
          <div className={styles.track} style={{ transform: `translateX(${-100 * active}%)` }}>
            {slides.map((e, i) => (
              <article
                key={e.slug}
                className={styles.slide}
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={i === active ? undefined : "true"}
                inert={i === active ? undefined : ""}
              >
                {/* The whole flyer, never cropped, on a soft blurred copy of itself. */}
                <div className={styles.flyer}>
                  <Img className={styles.flyerBg} media={e.image} alt="" aria-hidden="true" loading="eager" sizes="(min-width: 1200px) 600px, 100vw" />
                  <Img className={styles.flyerImg} media={e.image} alt={`Flyer for ${e.title}`} loading="eager" sizes="(min-width: 1200px) 600px, 100vw" />
                </div>
                <div className={styles.overlay}>
                  <h3 className={styles.name}>{e.title}</h3>
                  <div className={styles.overlayRow}>
                    <div className={styles.metaList}>
                      <p className={styles.meta}>
                        <Icon src={assets.iconCalendar} mobileSrc={assets.iconCalendarMobile} />
                        {longDate(e.date)}
                        {e.startTime && ` · ${timeRange(e.startTime, e.endTime)}`}
                      </p>
                      {e.venue && (
                        <p className={styles.meta}>
                          <Icon src={assets.iconLocation} mobileSrc={assets.iconLocationMobile} />
                          {e.venue}
                        </p>
                      )}
                    </div>
                    <Link to={`/events/${e.slug}`} className={styles.cta}>View details →</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {count > 1 && (
            <div className={styles.controls}>
              <button type="button" className={styles.arrow} aria-label="Previous event" onClick={() => go(active - 1)}>
                <span aria-hidden="true">‹</span>
              </button>
              <div className={styles.dots}>
                {slides.map((e, i) => (
                  <button key={e.slug} type="button" aria-label={`Show ${e.title}`} aria-current={i === active || undefined} onClick={() => go(i)} />
                ))}
              </div>
              <button type="button" className={styles.arrow} aria-label="Next event" onClick={() => go(active + 1)}>
                <span aria-hidden="true">›</span>
              </button>
            </div>
          )}
        </div>

        <ul className={styles.schedule} ref={listRef}>
          {events.map((e) => (
            <li key={e.slug} className={`${styles.row} ${e === current ? styles.rowActive : ""}`} data-active={e === current || undefined}>
              <p className={styles.when}>
                <strong>{scheduleDate(e.date)}</strong>
                <span>{time12(e.startTime, true)}</span>
              </p>
              <Img className={styles.thumb} media={e.image} alt="" sizes="120px" />
              <div className={styles.what}>
                <h3>{e.title}</h3>
                {e.venue && (
                  <p>
                    <Icon src={assets.iconPin} mobileSrc={assets.iconPinMobile} />
                    {e.venue}
                  </p>
                )}
              </div>
              <Link to={`/events/${e.slug}`} className={styles.join} aria-label={`${live ? "Join now" : "View"}: ${e.title}`}>
                {live ? "JOIN NOW" : "VIEW"}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
