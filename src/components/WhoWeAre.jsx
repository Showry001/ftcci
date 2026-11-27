import { useEffect, useId, useRef, useState } from "react";
import FadeSlides from "./FadeSlides.jsx";
import Img from "./Img.jsx";
import styles from "./WhoWeAre.module.css";

// The Vision and Mission cards sit level with the Member Voice card: same top, same bottom.
export default function WhoWeAre({ image, photos, vision, mission }) {
  return (
    <section className={styles.section} id="about" aria-labelledby="who-title" data-edit="home.whoWeAre">
      <Img className={styles.bg} media={image} alt="" aria-hidden="true" loading="eager" sizes="(min-width: 1200px) 1240px, 100vw" />
      <div className={styles.tint} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Who We Are</p>
          <h2 id="who-title" className={styles.title}>
            A Century of Standing Up for <span>Telangana's Enterprise.</span>
          </h2>
          <p className={styles.body}>
            Established in 1917, FTCCI is an apex chamber representing trade and industry across Telangana. It brings
            businesses, industry associations and government together through advocacy, knowledge, networking and
            collaboration.
          </p>
        </div>
        <FadeSlides className={styles.photo} photos={photos} sizes="(min-width: 1200px) 560px, 100vw" />
        <div className={styles.cards} data-edit="about.vision">
          <Statement title="Vision" text={vision} />
          <Statement title="Mission" text={mission} />
        </div>
        <figure className={styles.quote}>
          <span className={styles.quoteLabel}>Member Voice</span>
          <blockquote>
            FTCCI gives businesses a stronger platform to connect, collaborate, and engage with industry and government.
          </blockquote>
          <figcaption>FTCCI Member | Telangana</figcaption>
        </figure>
      </div>
    </section>
  );
}

// Shows up to four lines; longer text gets "Read more", which opens the card smoothly in place.
function Statement({ title, text }) {
  const textRef = useRef(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [fullHeight, setFullHeight] = useState(0);
  const [long, setLong] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => {
      setFullHeight(el.scrollHeight);
      setLong(el.scrollHeight > parseFloat(getComputedStyle(el).lineHeight) * 4 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  if (!text) return null;
  return (
    <article className={styles.card}>
      <h3>{title}</h3>
      <p id={id} ref={textRef} className={`${styles.statement} ${long && !open ? styles.clipped : ""}`} style={open ? { maxHeight: fullHeight } : undefined}>
        {text}
      </p>
      {long && (
        <button type="button" className={styles.more} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </article>
  );
}
