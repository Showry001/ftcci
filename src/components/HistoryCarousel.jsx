import { useEffect, useRef, useState } from "react";
import { icons } from "../ui/assets.js";
import Img from "./Img.jsx";
import InfoDialog from "./InfoDialog.jsx";
import useDragScroll from "./useDragScroll.js";
import styles from "./HistoryCarousel.module.css";

const historyArrow = icons.history;
// How fast the milestones glide by on their own, in pixels per second.
const SPEED = 36;
// After the arrows or a year are used, the glide waits this long before carrying on.
const RESUME_MS = 5000;

// How far to scroll `box` so that `item` sits in its middle.
function centreOffset(box, item) {
  const b = box.getBoundingClientRect();
  const r = item.getBoundingClientRect();
  return box.scrollLeft + r.left + r.width / 2 - (b.left + b.width / 2);
}

// "A Century of Business Leadership": milestone cards that glide slowly past like a ticker, round and
// round, with a year scrubber below that follows the card in the middle. The glide stops while the pointer
// is over a card or keyboard focus is on one, and the card nearest the middle then settles in the centre.
// The arrows and years move to a milestone and centre it. A card opens in a larger view. Visitors who
// prefer reduced motion get no glide, only the arrows, years and swiping.
export default function HistoryCarousel({ timeline }) {
  const wrapRef = useRef(null);
  const trackRef = useRef(null);
  const yearsRef = useRef(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(null);
  const openRef = useRef(false);
  const pauseRef = useRef(0);
  openRef.current = Boolean(open);
  useDragScroll(trackRef);

  // The milestone nearest the middle of the track is the current one.
  useEffect(() => {
    const track = trackRef.current;
    const onScroll = () => {
      const b = track.getBoundingClientRect();
      const middle = b.left + b.width / 2;
      let best = 0;
      let dist = Infinity;
      [...track.children].forEach((slide, i) => {
        const r = slide.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - middle);
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      setActive(best);
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const years = yearsRef.current;
    years.scrollTo({ left: centreOffset(years, years.children[active]), behavior: "smooth" });
  }, [active]);

  // The glide: a little further every frame while the carousel is on screen and nothing holds it; back to
  // the first milestone after the last one.
  useEffect(() => {
    if (timeline.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wrap = wrapRef.current;
    const track = trackRef.current;
    let visible = false;
    let held = false;
    let pos = track.scrollLeft;
    let last = 0;
    let raf = 0;
    const running = () => visible && !held && !document.hidden && !openRef.current && !track.hasAttribute("data-dragging");
    const frame = (t) => {
      const dt = last ? Math.min(64, t - last) : 0;
      last = t;
      if (running() && t >= pauseRef.current) {
        track.setAttribute("data-ticking", "");
        const end = track.scrollWidth - track.clientWidth;
        if (track.scrollLeft >= end - 1) {
          track.scrollTo({ left: 0, behavior: "smooth" });
          pos = 0;
          pauseRef.current = t + 1500;
        } else {
          pos += (SPEED * dt) / 1000;
          track.scrollLeft = Math.round(pos);
        }
      } else {
        pos = track.scrollLeft;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(wrap);
    // Stopping on a card settles the one nearest the middle into the centre.
    const settle = () => {
      track.removeAttribute("data-ticking");
      const slides = [...track.children];
      const b = track.getBoundingClientRect();
      const nearest = slides.reduce((a, s) =>
        Math.abs(centreOffset(track, s) - track.scrollLeft) < Math.abs(centreOffset(track, a) - track.scrollLeft) ? s : a,
      );
      if (b.width) track.scrollTo({ left: centreOffset(track, nearest), behavior: "smooth" });
    };
    const enter = () => {
      held = true;
      settle();
    };
    const leave = () => {
      held = false;
    };
    const slides = [...track.children];
    for (const slide of slides) {
      slide.addEventListener("pointerenter", enter);
      slide.addEventListener("pointerleave", leave);
    }
    track.addEventListener("focusin", enter);
    track.addEventListener("focusout", leave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      track.removeAttribute("data-ticking");
      for (const slide of slides) {
        slide.removeEventListener("pointerenter", enter);
        slide.removeEventListener("pointerleave", leave);
      }
      track.removeEventListener("focusin", enter);
      track.removeEventListener("focusout", leave);
    };
  }, [timeline.length]);

  // The arrows and years centre a milestone, and the glide waits a moment before carrying on.
  const goTo = (i) => {
    const track = trackRef.current;
    const n = timeline.length;
    track.removeAttribute("data-ticking");
    pauseRef.current = performance.now() + RESUME_MS;
    track.scrollTo({ left: centreOffset(track, track.children[(i + n) % n]), behavior: "smooth" });
  };

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.head}>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>Our Legacy</p>
          <h2 className={styles.title}>
            A Century of Business <span>Leadership</span>
          </h2>
        </div>
        <div className={styles.arrows}>
          <button type="button" className={styles.prev} onClick={() => goTo(active - 1)} aria-label="Previous milestone">
            <img src={historyArrow} alt="" width="50" height="50" />
          </button>
          <button type="button" onClick={() => goTo(active + 1)} aria-label="Next milestone">
            <img src={historyArrow} alt="" width="50" height="50" />
          </button>
        </div>
      </div>

      <ol className={styles.track} ref={trackRef} aria-label="Milestones">
        {timeline.map((t) => (
          <li key={t.year} className={styles.slide}>
            <div className={styles.photo}>
              <Img media={t.image} alt={`FTCCI, ${t.year}`} sizes="(min-width: 1200px) 620px, 90vw" draggable="false" />
            </div>
            <div className={styles.panel}>
              <p className={styles.year}>{t.year}</p>
              <div className={styles.copy}>
                <h3>{t.title}</h3>
                <p>{t.text}</p>
                {/* Covers the whole card, so a click anywhere on it opens the larger view. */}
                <button type="button" className={styles.more} aria-haspopup="dialog" onClick={() => setOpen(t)}>
                  Read more<span className="visually-hidden"> about {t.year}: {t.title}</span> <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <ol className={styles.years} ref={yearsRef} aria-label="Jump to year">
        {timeline.map((t, i) => (
          <li key={t.year}>
            <button
              type="button"
              className={i === active ? styles.current : undefined}
              aria-current={i === active ? "step" : undefined}
              onClick={() => goTo(i)}
            >
              <span className={styles.yearLabel}>{t.year}</span>
              <span className={styles.dot} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>

      <InfoDialog
        item={open && { image: open.image, imageAlt: `FTCCI, ${open.year}`, eyebrow: open.year, title: open.title, text: open.text }}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
