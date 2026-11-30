import { useEffect, useId, useRef, useState } from "react";
import { icons } from "./sections.js";
import styles from "./ui.module.css";

export function PageHead({ title, intro, children }) {
  return (
    <div className={styles.head}>
      <div>
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function SearchBox({ value, onChange, label }) {
  return (
    <label className={styles.search}>
      <img src={icons.search} alt="" width="17" height="17" />
      <span className="visually-hidden">{label}</span>
      <input type="search" value={value} placeholder="Search" maxLength={100} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Select({ label, value, onChange, options }) {
  return (
    <label className={styles.select}>
      <span className="visually-hidden">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <img src={icons.chevron} alt="" width="8" height="14" />
    </label>
  );
}

/**
 * A filter where several options can be ticked; nothing ticked means all of them. It looks like Select.
 * `all` is shown when nothing is ticked ("All committees"), `plural` when several are ("3 committees").
 */
export function MultiSelect({ label, all, plural, value, onChange, options, wide }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const button = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === "keydown" ? e.key !== "Escape" : ref.current.contains(e.target)) return;
      setOpen(false);
      if (e.type === "keydown") button.current.focus();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const summary = value.length === 0 ? all : value.length === 1 ? (options.find((o) => o.value === value[0])?.label ?? value[0]) : `${value.length} ${plural}`;
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div ref={ref} className={`${styles.select} ${styles.multi} ${wide ? styles.selectWide : ""}`}>
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} title={summary} onClick={() => setOpen((o) => !o)}>
        <span className="visually-hidden">{label}: </span>
        {summary}
      </button>
      <img src={icons.chevron} alt="" width="8" height="14" />
      {open && (
        <fieldset id={id} className={styles.multiPanel}>
          <legend className="visually-hidden">{label}</legend>
          {options.length === 0 && <p className={styles.multiNote}>Nothing to choose from yet.</p>}
          {options.map((o) => (
            <label key={o.value} className={styles.multiOption}>
              <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
              <span>
                {o.label}
                {o.note && <small>{o.note}</small>}
              </span>
            </label>
          ))}
          {value.length > 0 && (
            <button type="button" className={styles.multiClear} onClick={() => onChange([])}>
              Clear: show {all.toLowerCase()}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}

/** A date filter ("From", "To") the same height as the other filters. */
export function DateFilter({ label, value, onChange, min, max }) {
  return (
    <label className={styles.date}>
      <span>{label}</span>
      <input type="date" value={value} min={min || undefined} max={max || undefined} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

const tones = { new: "blue", contacted: "orange", closed: "green", pending: "orange", confirmed: "green", unsubscribed: "grey", sent: "green", failed: "red", queued: "blue", retrying: "orange" };
export function Pill({ tone, children }) {
  return <span className={`${styles.pill} ${styles[tones[tone] ?? tone]}`}>{children}</span>;
}

export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  return (
    <nav className={styles.pages} aria-label="Pages">
      <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        <img src={icons.prev} alt="" width="6" height="10" />
      </button>
      {shown.map((p, i) => (
        <span key={p} className={styles.pageGroup}>
          {i > 0 && p - shown[i - 1] > 1 && <span className={styles.gap}>…</span>}
          <button type="button" aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)}>
            {p}
          </button>
        </span>
      ))}
      <button type="button" disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="Next page">
        <img src={icons.next} alt="" width="6" height="10" className={styles.flip} />
      </button>
    </nav>
  );
}

export function Message({ tone = "info", children }) {
  return <p className={`${styles.message} ${styles[tone]}`} role={tone === "error" ? "alert" : "status"}>{children}</p>;
}

