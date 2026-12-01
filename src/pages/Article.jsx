import { isRouteErrorResponse, Link, useLoaderData, useRouteError } from "react-router";
import { articleTags } from "../../shared/content.js";
import BackLink from "../components/BackLink.jsx";
import Img from "../components/Img.jsx";
import { isPreview, item } from "../lib/content.server.js";
import { dayMonthYear } from "../lib/format.js";
import NotFound from "./NotFound.jsx";
import crumbs from "./EventDetail.module.css";
import styles from "./Article.module.css";

export async function loader({ params, request }) {
  const article = await item("article", params.slug, request);
  const ogImage = article.image ? new URL(article.image.url, request.url).href : null;
  return Response.json({ article, ogImage }, isPreview(request) ? { headers: { "Cache-Control": "private, no-store" } } : undefined);
}

export function ErrorBoundary() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  throw error;
}

export const meta = ({ data }) =>
  data
    ? [
        { title: `${data.article.title} – FTCCI` },
        { name: "description", content: data.article.excerpt ?? data.article.title },
        { property: "og:title", content: data.article.title },
        ...(data.ogImage ? [{ property: "og:image", content: data.ogImage }] : []),
      ]
    : [];

// A Latest News item (a representation, press note, government order or news story): no banner, just
// the type, date and headline, the photo, the summary and story, and the document itself as a PDF.
export default function Article() {
  const { article: a } = useLoaderData();
  return (
    <section className={styles.page}>
      <div className="container">
        <nav className={crumbs.crumbs} aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">›</span>
          <BackLink to="/media">Latest News</BackLink>
          <span aria-hidden="true">›</span>
          <span aria-current="page">{a.title}</span>
        </nav>
        <article className={styles.story}>
          <p className={styles.meta}>
            <span className={styles.tag}>{articleTags[a.tag] ?? a.tag}</span>
            <time dateTime={a.date}>{dayMonthYear(a.date)}</time>
          </p>
          <h1 className={styles.title}>{a.title}</h1>
          {a.addressedTo && <p className={styles.to}>{a.addressedTo}</p>}
          <Img className={styles.photo} media={a.image} alt="" sizes="(min-width: 840px) 760px, 100vw" loading="eager" />
          {a.excerpt && <p className={styles.lead}>{a.excerpt}</p>}
          {/* Stored HTML is cleaned by the API when it is saved: basic formatting and safe links only. */}
          {a.body && <div className={styles.body} dangerouslySetInnerHTML={{ __html: a.body }} />}
          {a.document && (
            <a className={styles.doc} href={a.document.url} target="_blank" rel="noreferrer">
              Read the {(articleTags[a.tag] ?? "document").toLowerCase()} (PDF)<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
          <BackLink to="/media" className={styles.back}>← All news</BackLink>
        </article>
      </div>
    </section>
  );
}
