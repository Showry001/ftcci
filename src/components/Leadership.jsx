import { useState } from "react";
import InfoDialog from "./InfoDialog.jsx";
import { CoverImage } from "./Img.jsx";
import { plainName, seniority } from "../lib/format.js";
import styles from "./Leadership.module.css";

export default function Leadership({ bearers }) {
  const [shown, setShown] = useState(null);
  return (
    <section className={styles.section} aria-labelledby="leadership-title" data-edit="about.officeBearers">
      <div className={`container ${styles.inner}`}>
        <div className={styles.intro}>
          <h2 id="leadership-title" className={styles.title}>
            FTCCI <span>Leadership</span>
          </h2>
          <p className={styles.body}>
            Meet the leadership team steering FTCCI towards stronger industry collaboration, business growth, and a more
            prosperous Telangana.
          </p>
        </div>
        <ul className={styles.cards}>
          {bearers.map((l) => (
            <li key={l.name} className={styles.card} style={{ "--rank": seniority(l.role) }}>
              <CoverImage media={l.image} alt={`Portrait of ${plainName(l.name)}`} className={styles.photo} sizes="180px" />
              <div className={styles.caption}>
                <div className={styles.captionInner}>
                  <h3>{plainName(l.name)}</h3>
                  <p>{l.role}</p>
                  {/* The whole card opens the bio; this button is what keyboards and screen readers reach. */}
                  {l.bio && (
                    <button type="button" className={styles.profile} aria-haspopup="dialog" onClick={() => setShown(l)}>
                      View profile<span className="visually-hidden"> of {plainName(l.name)}</span> <span aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <InfoDialog variant="person" item={shown && { image: shown.image, imageAlt: `Portrait of ${plainName(shown.name)}`, eyebrow: shown.role, title: plainName(shown.name), text: shown.bio }} onClose={() => setShown(null)} />
    </section>
  );
}
