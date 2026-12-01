import { useEffect, useRef } from "react";
import { CoverImage } from "./Img.jsx";
import styles from "./InfoDialog.module.css";

// A larger look at one card: its photo beside a small label, a title and the full text. Used for history
// milestones and, without a photo, for the Vision and Mission statements. `variant="person"` is the
// compact version for office bearers' bios: a small round photo beside the name and role. `item` is what
// to show ({ image, imageAlt, eyebrow, title, text }), or null when closed. Escape, the close button or a
// click outside closes it.
export default function InfoDialog({ item, onClose, variant }) {
  const ref = useRef(null);
  const open = Boolean(item);

  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${variant === "person" || (item && !item.image) ? styles.narrow : ""}`}
      aria-labelledby="info-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      {item && (
        <div className={`${styles.panel} ${variant === "person" ? styles.person : ""} ${item.image ? "" : styles.textOnly}`}>
          {item.image && variant === "person" && <CoverImage media={item.image} alt={item.imageAlt} className={styles.avatar} sizes="96px" />}
          {item.image && variant !== "person" && <CoverImage media={item.image} alt={item.imageAlt} className={styles.photo} sizes="(min-width: 768px) 300px, 100vw" />}
          <div className={styles.text}>
            <p className={styles.eyebrow}>{item.eyebrow}</p>
            <h2 id="info-title" className={styles.title}>{item.title}</h2>
            <p className={styles.body}>{item.text}</p>
          </div>
          <form method="dialog">
            <button className={styles.close} aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}
