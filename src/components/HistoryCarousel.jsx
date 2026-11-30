import { useEffect, useRef, useState } from "react";
import { icons } from "../ui/assets.js";
import Img from "./Img.jsx";
import InfoDialog from "./InfoDialog.jsx";
import useDragScroll from "./useDragScroll.js";
import styles from "./HistoryCarousel.module.css";

const historyArrow = icons.history;
// How long each milestone stays before the next one slides in.
const STEP_MS = 4500;

// Scrolls the track so milestone `i` lines up with the content column, wrapping past either end.
function showSlide(track, i) {
  const slides = track.children;
  const slide = slides[(i + slides.length) % slides.length];
  track.scrollTo({ left: slide.offsetLeft - track.firstElementChild.offsetLeft, behavior: "smooth" });
}

// "A Century of Business Leadership": scroll-snap milestone cards (drag, swipe or arrows) and a year
// scrubber that follows the slide aligned to the left edge. The cards move on by themselves, round and
// round, and stop only while the pointer is over a card or keyboard focus is on one. A card opens in a
// larger view.
export default function HistoryCarousel({ timeline }) {
  const wrapRef = useRef(null);
  const trackRef = useRef(null);
  const yearsRef = useRef(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(null);
  const activeRef = useRef(0);
  const openRef = useRef(false);
  const restartRef = useRef(() => {});
  activeRef.current = active;
  openRef.current = Boolean(open);
  useDragScroll(trackRef);

  useEffect(() => {
    const track = trackRef.current;
    const onScroll = () => {
      const start = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
      const edge = track.getBoundingClientRect().left + start;
      let best = 0;
      let dist = Infinity;
      [...track.children].forEach((slide, i) => {
        const d = Math.abs(slide.getBoundingClientRect().left - edge);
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
    const item = years.children[active];
    years.scrollTo({ left: item.offsetLeft - years.firstElementChild.offsetLeft, behavior: "smooth" });
  }, [active]);

  // Moves on by itself, except while the pointer is over a card (not the gaps, arrows or years) or keyboard
  // focus is on one, while it is off screen, the tab is hidden or a milestone is open, and never for
  // people who prefer reduced motion.
  useEffect(() => {
    if (timeline.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const wrap = wrapRef.current;
    const track = trackRef.current;
    const slides = [...track.children];
    let visible = false;
    let held = false;
    let timer = 0;
    const schedule = () => {
      clearTimeout(timer);
      if (!visible || held || document.hidden || openRef.current) return;
      timer = setTimeout(() => showSlide(trackRef.current, activeRef.current + 1), STEP_MS);
    };
    restartRef.current = schedule;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    io.observe(wrap);
    const hold = (on) => () => {
      held = on;
      schedule();
    };
    const enter = hold(true);
    const leave = hold(false);
    for (const slide of slides) {
      slide.addEventListener("pointerenter", enter);
      slide.addEventListener("pointerleave", leave);
    }
    track.addEventListener("focusin", enter);
    track.addEventListener("focusout", leave);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      restartRef.current = () => {};
      io.disconnect();
      for (const slide of slides) {
        slide.removeEventListener("pointerenter", enter);
        slide.removeEventListener("pointerleave", leave);
      }
      track.removeEventListener("focusin", enter);
      track.removeEventListener("focusout", leave);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [timeline.length]);

  // A new milestone on show (by hand or by itself), or the larger view closing, starts a fresh wait.
  useEffect(() => restartRef.current(), [active, open]);

  const goTo = (i) => showSlide(trackRef.current, i);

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
