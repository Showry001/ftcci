import styles from "./PageTitle.module.css";

// The page's main heading. No banner: pages with section tabs or their own headings keep it for screen
// readers and search engines only; pages without one (policies, sitemap, link lists) show it as a
// plain line above the content.
export default function PageTitle({ crumb, title, visible = false }) {
  if (!visible) return <h1 className="visually-hidden">{title}</h1>;
  return (
    <div className={`container ${styles.bar}`}>
      <p className={styles.crumb}>{crumb}</p>
      <h1 className={styles.title}>{title}</h1>
    </div>
  );
}
