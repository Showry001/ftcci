import { isRouteErrorResponse, useLoaderData, useRouteError } from "react-router";
import PageTitle from "../components/common/PageTitle.jsx";
import { isPreview, item } from "../lib/content.server.js";
import { dayMonthYear } from "../lib/format.js";
import NotFound from "./NotFound.jsx";
import article from "./Article.module.css";
import styles from "./Policy.module.css";

export async function loader({ params, request }) {
  const policy = await item("policy", params.slug, request);
  return Response.json({ policy }, isPreview(request) ? { headers: { "Cache-Control": "private, no-store" } } : undefined);
}

export function ErrorBoundary() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  throw error;
}

export const meta = ({ data }) =>
  data
    ? [
        { title: `${data.policy.title} – FTCCI` },
        { name: "description", content: `${data.policy.title} of the Federation of Telangana Chambers of Commerce and Industry.` },
      ]
    : [];

// A policy page (Privacy Policy, Terms & Conditions, …), edited under Policies in the admin.
export default function Policy() {
  const { policy: p } = useLoaderData();
  return (
    <>
      <PageTitle visible crumb={`Home > ${p.title}`} title={p.title} />
      <section className={styles.section}>
        <article className={`container ${styles.policy}`}>
          {p.updated && (
            <p className={styles.updated}>
              Last updated <time dateTime={p.updated}>{dayMonthYear(p.updated)}</time>
            </p>
          )}
          {/* Stored HTML is cleaned by the API when it is saved: basic formatting and safe links only. */}
          <div className={article.body} dangerouslySetInnerHTML={{ __html: p.body }} />
        </article>
      </section>
    </>
  );
}
