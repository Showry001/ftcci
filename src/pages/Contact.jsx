import { useState } from "react";
import { useRouteLoaderData } from "react-router";
import { contactSubjects as subjects, validate } from "../../shared/forms.js";
import PageTitle from "../components/common/PageTitle.jsx";
import { Honeypot } from "../components/FormDialog.jsx";
import { FormError, firstError, prepareProof, sendForm } from "../lib/api.js";
import styles from "./Contact.module.css";

const a = (p) => `${import.meta.env.BASE_URL}assets/${p}`;
const icons = {
  chevron: a("contact/icon-chevron-down.svg"),
  send: a("contact/icon-send.svg"),
  phone: a("contact/icon-phone.svg"),
  mail: a("contact/icon-mail.svg"),
  globe: a("contact/icon-globe.svg"),
};
const order = ["name", "email", "phone", "subject", "message", "agree"];
const empty = { name: "", email: "", phone: "", subject: "", message: "" };

export default function Contact() {
  const [values, setValues] = useState(empty);
  const [agree, setAgree] = useState(false);
  const [hp, setHp] = useState("");
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const invalid = (k) => (status?.field === k ? { "aria-invalid": true, "aria-describedby": "contact-status" } : {});

  const fail = (form, errors, msg) => {
    const field = firstError(errors, order);
    setStatus({ ok: false, field, msg: field ? errors[field] : msg });
    if (field) form.elements[field]?.focus();
  };

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const { ok, values: clean, errors } = validate("contact", { ...values, agree });
    if (!ok) return fail(form, errors);
    setSending(true);
    try {
      const { reference } = await sendForm("contact", clean, hp);
      setStatus({ ok: true, msg: `Thank you — your message has been sent (reference ${reference}). Our team will get back to you shortly.` });
      setValues(empty);
      setAgree(false);
    } catch (err) {
      fail(form, err instanceof FormError ? err.fields : {}, err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageTitle crumb="Home > Contact" title="Contact Us" />
      <section className={styles.section}>
        <div className="container">
          <div className={styles.row}>
            <form className={styles.form} onSubmit={submit} onFocus={prepareProof} noValidate>
              <div>
                <h2 className={styles.formTitle}>Send Us a Message</h2>
                <p className={styles.formSub}>Fill in the details below and our team will get back to you shortly.</p>
              </div>
              <div className={styles.fields}>
                <label className={styles.field}>
                  <span>Full Name <em>*</em></span>
                  <input name="name" required maxLength={100} value={values.name} onChange={set("name")} placeholder="Enter your full name" autoComplete="name" {...invalid("name")} />
                </label>
                <label className={styles.field}>
                  <span>Email Address <em>*</em></span>
                  <input name="email" required type="email" maxLength={254} value={values.email} onChange={set("email")} placeholder="Enter your email address" autoComplete="email" {...invalid("email")} />
                </label>
                <label className={styles.field}>
                  <span>Phone Number</span>
                  <input name="phone" type="tel" maxLength={20} value={values.phone} onChange={set("phone")} placeholder="Enter your phone number" autoComplete="tel" {...invalid("phone")} />
                </label>
                <label className={styles.field}>
                  <span>Subject <em>*</em></span>
                  <span className={styles.select}>
                    <select name="subject" required value={values.subject} onChange={set("subject")} {...invalid("subject")}>
                      <option value="" disabled>Select a subject</option>
                      {subjects.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <img src={icons.chevron} alt="" width="16" height="16" />
                  </span>
                </label>
                <label className={styles.field}>
                  <span>Message <em>*</em></span>
                  <textarea name="message" required rows={5} maxLength={2000} value={values.message} onChange={set("message")} placeholder="Type your message here..." {...invalid("message")} />
                </label>
              </div>
              <label className={styles.consent}>
                <input name="agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} {...invalid("agree")} />
                <span>
                  I agree to the <PolicyLink slug="privacy-policy" label="Privacy Policy" /> and{" "}
                  <PolicyLink slug="terms-and-conditions" label="Terms & Conditions" />.
                </span>
              </label>
              <Honeypot value={hp} onChange={setHp} />
              <button type="submit" className={styles.submit} disabled={sending}>
                {sending ? "Sending…" : "Send Message"} <img src={icons.send} alt="" width="14" height="14" />
              </button>
              {status && (
                <p id="contact-status" role="status" className={status.ok ? styles.ok : styles.err}>{status.msg}</p>
              )}
            </form>

            <div className={styles.side}>
              <div className={styles.office}>
                <h2>Our Office</h2>
                <div className={styles.address}>
                  <h3>The Federation of Telangana Chambers of Commerce and Industry</h3>
                  <address>
                    Federation House
                    <br />
                    11-6-841, Red Hills,
                    <br />
                    Hyderabad 500004, Telangana. India.
                  </address>
                </div>
                <ul className={styles.details}>
                  <li><img src={icons.phone} alt="" width="16" height="16" /><a href="tel:+914023395515">91-40-23395515,16,17</a></li>
                  <li><img src={icons.mail} alt="" width="16" height="16" /><a href="mailto:info@ftcci.in">info@ftcci.in</a></li>
                  <li><img src={icons.globe} alt="" width="16" height="16" /><a href="https://www.ftcci.in" target="_blank" rel="noreferrer">www.ftcci.in</a></li>
                </ul>
                <p className={styles.desks}>
                  <strong>Certificate of Origin :</strong> <a href="tel:+914023395525">91-40-23395525</a>
                  <br />
                  <strong>Membership Desk :</strong> <a href="tel:+914023395524">91- 40-23395524</a>
                </p>
              </div>
              <div className={styles.donate}>
                <h3>DONATION TO THE FEDERATION</h3>
                <p>
                  The Cheque/DD is to be drawn in favour of FTCCI payable at Hyderabad.
                  <br />
                  For NEFT/RTGS: FTCCI, SBI, Bazarghat (Br), Hyderabad
                </p>
                <p className={styles.razor}>
                  Through Razorpay Payment Gateway:{" "}
                  <a href="https://rzp.io/rzp/donationtoftcci" target="_blank" rel="noreferrer">https://rzp.io/rzp/donationtoftcci</a>
                </p>
              </div>
            </div>
          </div>

          {/* The Figma map is a placeholder screenshot; a live map of Federation House is embedded instead. */}
          <div className={styles.map}>
            <iframe
              title="Map to Federation House, Red Hills, Hyderabad"
              src="https://www.google.com/maps?q=Federation%20House%2C%2011-6-841%20Red%20Hills%2C%20Hyderabad%20500004&output=embed"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>
    </>
  );
}

// A policy named in the consent line. It opens in a new tab, so nothing typed in the form is lost; if
// FTCCI hasn't published that policy, the name shows without a link.
function PolicyLink({ slug, label }) {
  const { policies } = useRouteLoaderData("site");
  if (!policies.some((p) => p.slug === slug)) return label;
  return (
    <a href={`${import.meta.env.BASE_URL}policies/${slug}`} target="_blank" rel="noreferrer">
      {label}
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
