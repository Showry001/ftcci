import { Link, useRouteLoaderData } from "react-router";
import PageTitle from "../components/common/PageTitle.jsx";
import { navLinks } from "../ui/assets.js";
import styles from "./Sitemap.module.css";

export const meta = () => [
  { title: "Sitemap – FTCCI" },
  { name: "description", content: "Every page on the FTCCI website." },
];

// Pages that are not in the main menu.
const more = [
  ["Achievements", "/achievements"],
  ["Privilege Card", "/privilege-card"],
  ["Careers", "/careers"],
];

// Every page, built from the main menu, so it stays up to date when the menu changes.
export default function Sitemap() {
  const { policies } = useRouteLoaderData("site");
  const groups = [
    { label: "Home", to: "/", children: [] },
    ...navLinks.map((l) => ({ label: l.menuLabel ?? l.label, to: l.to, children: l.children ?? [] })),
    { label: "More", children: more },
    { label: "Policies", children: policies.map((p) => [p.title, `/policies/${p.slug}`]) },
  ];
  return (
    <>
      <PageTitle visible crumb="Home > Sitemap" title="Sitemap" />
      <section className={styles.section}>
        <div className={`container ${styles.grid}`}>
          {groups.map((g) => (
            <nav key={g.label} className={styles.group} aria-label={g.label}>
              <h2>{g.to ? <Link to={g.to}>{g.label}</Link> : g.label}</h2>
              {g.children.length > 0 && (
                <ul>
                  {g.children.map(([label, to]) => (
                    <li key={to}>
                      <Link to={to}>{label}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </nav>
          ))}
        </div>
      </section>
    </>
  );
}
