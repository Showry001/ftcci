import { Link, useLoaderData, useSearchParams } from "react-router";
import Pagination from "../components/common/Pagination.jsx";
import PageTitle from "../components/common/PageTitle.jsx";
import SectionTitle from "../components/common/SectionTitle.jsx";
import { CoverImage } from "../components/Img.jsx";
import { list } from "../lib/content.server.js";
import styles from "./Achievements.module.css";

const PER_PAGE = 12;

export async function loader({ request }) {
  const page = Math.max(1, Number(new URL(request.url).searchParams.get("page")) || 1);
  const found = await list("achievement", { page, limit: PER_PAGE });
  return { achievements: found.items, page, pages: Math.max(1, Math.ceil(found.total / PER_PAGE)) };
}

export const meta = () => [
  { title: "Achievements – FTCCI" },
  { name: "description", content: "What FTCCI has achieved for Telangana's trade and industry: representations that changed policy, delegations and new opportunities for members." },
];

const monthYear = (iso) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

// A page on this site opens in place; anything else opens in a new tab.
function MoreLink({ href, title }) {
  const label = (
    <>
      Read more<span className="visually-hidden"> about {title}</span> <span aria-hidden="true">→</span>
    </>
  );
  return href.startsWith("/") ? (
    <Link to={href} className={styles.more}>{label}</Link>
  ) : (
    <a href={href} className={styles.more} target="_blank" rel="noreferrer">
      {label}
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

// FTCCI's achievements, newest first: a photo, the date, a one-line title and two lines about it.
export default function Achievements() {
  const { achievements, page, pages } = useLoaderData();
  const [, setParams] = useSearchParams();

  return (
    <>
      <PageTitle crumb="Home > Achievements" title="Achievements" />
      <section className={styles.section} data-edit="link.achievement">
        <div className="container">
          <div className={styles.head}>
            <SectionTitle eyebrow="Achievements" title="Results for Telangana's" accent="Industry" />
            <p>Representations that changed policy, delegations that opened markets, and new opportunities for FTCCI members.</p>
          </div>

          {achievements.length === 0 ? (
            <p className={styles.empty}>FTCCI's achievements will be listed here soon.</p>
          ) : (
            <ul className={styles.grid}>
              {achievements.map((a) => (
                <li key={a.slug} className={styles.card}>
                  <CoverImage media={a.image} alt={a.image?.alt ?? ""} className={styles.photo} sizes="(min-width: 1200px) 420px, (min-width: 768px) 50vw, 100vw" />
                  <div className={styles.body}>
                    <time className={styles.date} dateTime={a.date}>{monthYear(a.date)}</time>
                    <h2>{a.title}</h2>
                    {a.text && <p>{a.text}</p>}
                    {a.link && <MoreLink href={a.link} title={a.title} />}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pages > 1 && (
            <Pagination page={page} pages={pages} onChange={(n) => setParams(n > 1 ? { page: String(n) } : {}, { preventScrollReset: false })} />
          )}
        </div>
      </section>
    </>
  );
}
