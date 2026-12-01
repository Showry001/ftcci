import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { assets } from "../ui/assets.js";
import { CoverImage } from "./Img.jsx";
import Dots from "./Dots.jsx";
import styles from "./Venues.module.css";

// Each hall stays on screen this long before the next one fades in.
const SLIDE_MS = 4500;

// Home "Right Space" section: the text and the Book a Hall button beside one large photo that moves
// through the halls by itself, with the hall's name and capacity beside it. It stops while the pointer
// or keyboard focus is on it, so visitors can read the capacity, and never moves for people who prefer
// reduced motion.
export default function Venues({ highlights, venues }) {
  const [active, setActive] = useState(0);
  const box = useRef(null);
  const count = venues.length;

  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = box.current;
    let held = false;
    let visible = false;
    let timer = 0;
    const schedule = () => {
      clearTimeout(timer);
      if (held || !visible || document.hidden) return;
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

  return (
    <section className={styles.section} id="venues" aria-labelledby="venues-title" data-edit="home.halls">
      <div className={`container ${styles.top}`}>
        <div className={styles.copy}>
          <h2 id="venues-title" className={styles.title}>
            The Right Space for Your Next <span>Business Event</span>
          </h2>
          <p className={styles.lead}>
            From conferences and seminars to meetings, exhibitions, and industry forums, FTCCI offers professional
            venues designed to host impactful business gatherings.
          </p>
          <ul className={styles.list}>
            {highlights.map((h, i) => (
              <li key={h}>
                <img src={i === 0 ? assets.venueCheckFirst : assets.venueCheck} alt="" width="20" height="20" />
                {h}
              </li>
            ))}
          </ul>
          <Link to="/services#hall-booking" className={styles.cta}>Book a Hall&nbsp;&nbsp;→</Link>
        </div>

        {count > 0 && (
          <div className={styles.halls} ref={box} role="region" aria-roledescription="carousel" aria-label="FTCCI halls">
            <div className={styles.stage}>
              {venues.map((v, i) => (
                <figure
                  key={i}
                  className={styles.hall}
                  data-active={i === active || undefined}
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${count}`}
                  aria-hidden={i === active ? undefined : "true"}
                >
                  <CoverImage media={v.image} alt={v.name} className={styles.photo} sizes="(min-width: 1200px) 640px, 100vw" loading={i === 0 ? "eager" : "lazy"} />
                  <figcaption className={styles.caption}>
                    <h3>{v.name}</h3>
                    {v.detail && <p>{v.detail}</p>}
                  </figcaption>
                </figure>
              ))}
            </div>
            <Dots count={count} active={active} onSelect={setActive} tone="gold" label="Halls" />
          </div>
        )}
      </div>
    </section>
  );
}
