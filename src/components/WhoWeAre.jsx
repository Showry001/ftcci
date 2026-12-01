import { useEffect, useRef, useState } from "react";
import FadeSlides from "./FadeSlides.jsx";
import Img from "./Img.jsx";
import InfoDialog from "./InfoDialog.jsx";
import styles from "./WhoWeAre.module.css";

// The Vision and Mission cards sit level with the Voice of the Industry card: same top, same bottom.
// "Read more" opens the full statement in a pop-up, so the cards never change size.
export default function WhoWeAre({ image, photos, vision, mission }) {
  const [shown, setShown] = useState(null);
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
          <Statement title="Vision" text={vision} onMore={setShown} />
          <Statement title="Mission" text={mission} onMore={setShown} />
        </div>
        <figure className={styles.quote}>
          <figcaption className={styles.quoteLabel}>Voice of the Industry</figcaption>
          <blockquote>
            FTCCI gives businesses a stronger platform to connect, collaborate, and engage with industry and government.
          </blockquote>
        </figure>
      </div>
      <InfoDialog item={shown && { eyebrow: "FTCCI", title: shown.title, text: shown.text }} onClose={() => setShown(null)} />
    </section>
  );
}

// Shows up to four lines; longer text gets "Read more", which opens the whole statement in a pop-up.
function Statement({ title, text, onMore }) {
  const textRef = useRef(null);
  const [long, setLong] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => setLong(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  if (!text) return null;
  return (
    <article className={styles.card}>
      <h3>{title}</h3>
      <p ref={textRef} className={`${styles.statement} ${long ? styles.clipped : ""}`}>
        {text}
      </p>
      {long && (
        <button type="button" className={styles.more} aria-haspopup="dialog" onClick={() => onMore({ title, text })}>
          Read more<span className="visually-hidden"> about our {title.toLowerCase()}</span>
        </button>
      )}
    </article>
  );
}
