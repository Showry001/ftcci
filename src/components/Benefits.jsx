import { pickIcons } from "../ui/assets.js";
import FadeSlides from "./FadeSlides.jsx";
import Img from "./Img.jsx";
import styles from "./Benefits.module.css";

export default function Benefits({ image, photos, caption, benefits }) {
  const hasCaption = caption && (caption.eyebrow || caption.title || caption.text);
  return (
    <section className={styles.section} id="membership" aria-labelledby="benefits-title" data-edit="home.benefits">
      <div className={styles.bg} aria-hidden="true">
        <Img media={image} alt="" sizes="100vw" />
      </div>
      <div className={styles.gradient} aria-hidden="true" />
      <div className={styles.inner}>
        <figure className={styles.media}>
          <FadeSlides className={styles.photo} photos={photos} sizes="(min-width: 1200px) 600px, 100vw" />
          {hasCaption && (
            <figcaption className={styles.badge}>
              {caption.eyebrow && <span className={styles.badgeEyebrow}>{caption.eyebrow}</span>}
              {caption.title && <span className={styles.badgeTitle}>{caption.title}</span>}
              {caption.text && <span className={styles.badgeSub}>{caption.text}</span>}
            </figcaption>
          )}
        </figure>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>JOIN OUR NETWORK</p>
          <h2 id="benefits-title" className={styles.title}>Member Benefits</h2>
          <p className={styles.lead}>Be known as a leader in Telangana business with the network and resources to succeed.</p>
          <ul className={styles.grid}>
            {benefits.map((b) => (
              <li key={b.label} className={styles.item}>
                <span className={styles.iconTile}>
                  <img src={pickIcons.homeBenefit[b.icon]} alt="" width="15.12" height="15.12" />
                </span>
                {b.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
