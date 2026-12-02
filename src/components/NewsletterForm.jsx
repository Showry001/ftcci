import { useState } from "react";
import { helpAnswer, helpTopics, validate } from "../../shared/forms.js";
import { assets } from "../ui/assets.js";
import { FormError, firstError, joinNewsletter, prepareProof } from "../lib/api.js";
import Arrow from "./Arrow.jsx";
import { Honeypot } from "./FormDialog.jsx";
import styles from "./NewsletterForm.module.css";

const fields = [
  { name: "firstName", placeholder: "First Name *", icon: "user", required: true, type: "text", autoComplete: "given-name", maxLength: 100 },
  { name: "lastName", placeholder: "Last Name *", icon: "user", required: true, type: "text", autoComplete: "family-name", maxLength: 100 },
  { name: "phone", placeholder: "Phone Number *", icon: "phone", required: true, type: "tel", autoComplete: "tel", maxLength: 20 },
  { name: "email", placeholder: "Email Address *", icon: "mail", required: true, type: "email", autoComplete: "email", maxLength: 254 },
  { name: "business", placeholder: "Business / Occupation", icon: "building", required: false, type: "text", autoComplete: "organization", maxLength: 150 },
];
const order = [...fields.map((f) => f.name), "help", "query", "consent"];

// Line icons for the fields, drawn the same size and weight so they sit level with the text.
const iconPaths = {
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </>
  ),
  building: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1.5" />
      <path d="M9 7h1.5M13.5 7H15M9 11h1.5M13.5 11H15M9 15h1.5M13.5 15H15M10.5 21v-2.5h3V21" />
    </>
  ),
  chat: <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />,
  pencil: (
    <>
      <path d="M15 4.5 19.5 9 9 19.5H4.5V15z" />
      <path d="m12.5 7 4.5 4.5" />
    </>
  ),
};

function FieldIcon({ name, top }) {
  return (
    <svg className={`${styles.icon} ${top ? styles.iconTop : ""}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {iconPaths[name]}
    </svg>
  );
}

export default function NewsletterForm({ perks }) {
  const [values, setValues] = useState({});
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);

  const fail = (form, errors, msg) => {
    const field = firstError(errors, order);
    setStatus({ ok: false, field, msg: field ? errors[field] : msg });
    if (field) form.elements[field]?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const { ok, values: clean, errors } = validate("newsletter", { ...values, consent });
    if (!ok) return fail(form, errors);
    const help = helpAnswer(clean);
    if (help.error) return fail(form, { query: help.error });
    setSending(true);
    try {
      await joinNewsletter("home", clean, hp);
      setStatus({ ok: true, msg: `Thanks ${clean.firstName}! Please check your inbox and confirm your email to start receiving FTCCI updates.` });
      setValues({});
      setConsent(false);
    } catch (err) {
      fail(form, err instanceof FormError ? err.fields : {}, err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="stay-connected-title" data-edit="home.stayConnected">
      <div className={styles.left}>
        <p className={styles.eyebrow}>Stay Connected</p>
        <h2 id="stay-connected-title" className={styles.title}>
          Stay Connected with <span>FTCCI</span>
        </h2>
        <p className={styles.lead}>
          Get updates on FTCCI events, industry developments, business opportunities and initiatives.
        </p>
        <ul className={styles.perks}>
          {perks.map((p, i) => (
            <li key={p}>
              <img src={assets.checks[i]} alt="" width="14.3" height="14.3" />
              {p}
            </li>
          ))}
        </ul>
      </div>

      <form className={styles.form} onSubmit={onSubmit} onFocus={prepareProof} noValidate>
        <div className={styles.row3}>
          {fields.slice(0, 3).map((f) => (
            <Field key={f.name} f={f} values={values} setValues={setValues} invalid={status?.field === f.name} />
          ))}
        </div>
        <div className={styles.row2}>
          {fields.slice(3).map((f) => (
            <Field key={f.name} f={f} values={values} setValues={setValues} invalid={status?.field === f.name} />
          ))}
        </div>
        {/* What the visitor wants from FTCCI; FTCCI sees it in the admin's Newsletter list. Only "Others"
            asks them to write. */}
        <label className={`${styles.field} ${styles.queryField}`}>
          <span className="visually-hidden">How can FTCCI help you? (optional)</span>
          <FieldIcon name="chat" />
          <select
            name="help"
            className={values.help ? undefined : styles.placeholder}
            value={values.help || ""}
            aria-invalid={status?.field === "help" || undefined}
            aria-describedby={status?.field === "help" ? "newsletter-status" : undefined}
            onChange={(e) => setValues((v) => ({ ...v, help: e.target.value }))}
          >
            <option value="">How can FTCCI help you?</option>
            {helpTopics.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
        {values.help === "Others" && (
          <label className={`${styles.field} ${styles.queryField}`}>
            <span className="visually-hidden">Tell us how FTCCI can help (required)</span>
            <FieldIcon name="pencil" top />
            <textarea
              name="query"
              rows={2}
              maxLength={500}
              required
              placeholder="Tell us how FTCCI can help *"
              aria-invalid={status?.field === "query" || undefined}
              aria-describedby={status?.field === "query" ? "newsletter-status" : undefined}
              value={values.query || ""}
              onChange={(e) => setValues((v) => ({ ...v, query: e.target.value }))}
            />
          </label>
        )}
        <div className={styles.bottom}>
          <label className={styles.consent}>
            <input name="consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
              aria-invalid={status?.field === "consent" || undefined} aria-describedby={status?.field === "consent" ? "newsletter-status" : undefined} />
            <span>I agree to receive marketing emails and event updates from FTCCI. Consent is not a condition of purchase.</span>
          </label>
          <button type="submit" className={styles.submit} disabled={sending}>
            {sending ? "Sending…" : "Join FTCCI Updates"} <Arrow tone="navy" />
          </button>
        </div>
        <Honeypot value={hp} onChange={setHp} />
        {status && (
          <p id="newsletter-status" className={status.ok ? styles.ok : styles.err} role="status">{status.msg}</p>
        )}
      </form>
    </section>
  );
}

function Field({ f, values, setValues, invalid }) {
  return (
    <label className={styles.field}>
      <span className="visually-hidden">{f.placeholder.replace(" *", "")}</span>
      <FieldIcon name={f.icon} />
      <input
        type={f.type}
        name={f.name}
        placeholder={f.placeholder}
        required={f.required}
        maxLength={f.maxLength}
        autoComplete={f.autoComplete}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? "newsletter-status" : undefined}
        value={values[f.name] || ""}
        onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
      />
    </label>
  );
}
