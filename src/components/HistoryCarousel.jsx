import { useEffect, useRef, useState } from "react";
import { icons } from "../ui/assets.js";
import Img from "./Img.jsx";
import InfoDialog from "./InfoDialog.jsx";
import styles from "./HistoryCarousel.module.css";

const historyArrow = icons.history;
// A swipe this long (in pixels) moves to the next or previous milestone.
const SWIPE_PX = 40;

// Where a card sits relative to the one in the centre: 0 is the centre, -1 and 1 its neighbours, and so
// on, counting round the ends so the milestones loop.
function place(i, active, n) {
  let d = (((i - active) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}

// "A Century of Business Leadership": one milestone at a time in the centre, full size, with its
// neighbours smaller, dimmer and turned slightly towards it. Every few seconds the next milestone slides
// smoothly into the centre (a gold line along the foot of the centre card shows the time running); the
// arrows, the year scrubber, a click on a side card or a swipe move there at once. It waits while the
// pointer or keyboard focus is on the carousel, while it is off screen and while a milestone is open, and
// never moves by itself for people who prefer reduced motion. The centre card opens in a larger view.
export default function HistoryCarousel({ timeline }) {
  const wrapRef = useRef(null);
  const yearsRef = useRef(null);
  const swipeRef = useRef(null);
  const swipedRef = useRef(false);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(null);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const n = timeline.length;
  const goTo = (i) => setActive(((i % n) + n) % n);

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(wrapRef.current);
    return () => io.disconnect();
  }, []);

  // The current year stays in the middle of the scrubber, also when the window changes size.
  useEffect(() => {
    const years = yearsRef.current;
    const centre = (behavior) => {
      const item = years.children[active]?.firstElementChild;
      if (!item) return;
      const b = years.getBoundingClientRect();
      const r = item.getBoundingClientRect();
      years.scrollTo({ left: years.scrollLeft + r.left + r.width / 2 - (b.left + b.width / 2), behavior });
    };
    centre("smooth");
    const onResize = () => centre("auto");
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [active]);

  const paused = held || !visible || Boolean(open);

  return (
    <div
      className={styles.wrap}
      ref={wrapRef}
      data-paused={paused || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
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

      <ol
        className={styles.track}
        aria-label="Milestones"
        aria-live={paused ? "polite" : "off"}
        onPointerDown={(e) => {
          swipeRef.current = e.clientX;
          swipedRef.current = false;
        }}
        onPointerUp={(e) => {
          const dx = e.clientX - (swipeRef.current ?? e.clientX);
          swipeRef.current = null;
          if (Math.abs(dx) < SWIPE_PX) return;
          swipedRef.current = true;
          goTo(active + (dx < 0 ? 1 : -1));
        }}
      >
        {timeline.map((t, i) => {
          const at = place(i, active, n);
          const centre = at === 0;
          return (
            <li
              key={t.year}
              className={styles.slide}
              data-at={Math.min(Math.abs(at), 3)}
              style={{ "--at": at }}
              aria-hidden={centre ? undefined : "true"}
              onClick={centre ? undefined : () => !swipedRef.current && goTo(i)}
              // The gold line runs out on the centre card, then the next milestone comes in.
              onAnimationEnd={centre ? (e) => e.animationName.includes("history-run") && goTo(active + 1) : undefined}
            >
              <div className={styles.photo}>
                <Img media={t.image} alt={`FTCCI, ${t.year}`} sizes="(min-width: 1200px) 620px, 90vw" draggable="false" />
              </div>
              <div className={styles.panel}>
                <p className={styles.year}>{t.year}</p>
                <div className={styles.copy}>
                  <h3>{t.title}</h3>
                  <p>{t.text}</p>
                  {/* On the centre card it covers the whole card, so a click anywhere opens the larger view. */}
                  <button type="button" className={styles.more} tabIndex={centre ? undefined : -1} aria-haspopup="dialog" onClick={() => centre && !swipedRef.current && setOpen(t)}>
                    Read more<span className="visually-hidden"> about {t.year}: {t.title}</span> <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
              {centre && n > 1 && <span className={styles.run} aria-hidden="true" />}
            </li>
          );
        })}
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
