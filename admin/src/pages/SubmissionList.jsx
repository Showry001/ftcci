import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api, query } from "../api.js";
import { sectionBySlug, statuses } from "../sections.js";
import { Message, PageHead, Pagination, SearchBox, Select } from "../ui.jsx";
import ui from "../ui.module.css";
import NotFound from "./NotFound.jsx";
import SubmissionTable from "./SubmissionTable.jsx";

// List of one kind of website submission. Event Interest has its own page (EventInterest.jsx).
export default function SubmissionList() {
  const { type } = useParams();
  const section = sectionBySlug[type];
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const page = Number(params.get("page")) || 1;
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => setSearch(q), [q, type]);

  // Search as you type, a moment after the last key.
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => update({ q: search, page: "" }), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!section) return;
    let live = true;
    setError("");
    api.get(`/submissions${query({ type: section.type, status, q, page })}`).then(
      (d) => live && setData(d),
      (e) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [section, status, q, page]);

  if (!section) return <NotFound />;

  function update(next) {
    const merged = { status, q, page: String(page), ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([, v]) => v && v !== "1")));
  }

  const counts = data?.counts;
  const all = counts ? counts.new + counts.contacted + counts.closed : null;
  const statusOptions = [
    { value: "", label: all === null ? "All Status" : `All Status (${all})` },
    ...statuses.map((s) => ({ value: s.value, label: counts ? `${s.label} (${counts[s.value]})` : s.label })),
  ];

  return (
    <>
      <PageHead title={section.title} intro={section.intro} />
      <div className={ui.filters}>
        <SearchBox label={`Search ${section.label.toLowerCase()}`} value={search} onChange={setSearch} />
        <Select label="Status" value={status} onChange={(v) => update({ status: v, page: "" })} options={statusOptions} />
      </div>

      {error && <Message tone="error">{error}</Message>}

      <SubmissionTable
        slug={type}
        items={data?.items ?? null}
        loading={!data && !error}
        empty={q || status ? "Nothing matches these filters." : `No ${section.label.toLowerCase()} yet. New ones appear here as soon as they are sent.`}
      />
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => update({ page: String(p) })} />}
    </>
  );
}
