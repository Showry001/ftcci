import { useState } from "react";
import { useLoaderData } from "react-router";
import PageTitle from "../components/common/PageTitle.jsx";
import SubNav from "../components/common/SubNav.jsx";
import SectionTitle from "../components/common/SectionTitle.jsx";
import CtaBand from "../components/common/CtaBand.jsx";
import InfoDialog from "../components/InfoDialog.jsx";
import HistoryCarousel from "../components/HistoryCarousel.jsx";
import Img, { CoverImage } from "../components/Img.jsx";
import { panels } from "../../shared/content.js";
import { single } from "../lib/content.server.js";
import { plainName, seniority } from "../lib/format.js";
import { subNav } from "../ui/assets.js";
import styles from "./About.module.css";

export async function loader({ request }) {
  const [about, site] = await Promise.all([single("about", request), single("site", request)]);
  return { about, landline: site.phone };
}

export const meta = () => [
  { title: "About Us – FTCCI" },
  { name: "description", content: "FTCCI's history since 1917, vision and objectives, office bearers, managing committee, secretariat and past presidents." },
];

export default function About() {
  const { about, landline } = useLoaderData();
  const { committee, mission, objectives, objectivesImage, officeBearers, pastPresidents, secretariat, timeline, vision } = about;
  const [bio, setBio] = useState(null);
  // The Managing Committee one panel at a time, in panel order (A to E).
  const panelKeys = Object.keys(panels).filter((p) => committee.some((m) => m.panel === p));
  const [panel, setPanel] = useState(panelKeys[0]);
  const members = committee.filter((m) => m.panel === panel);

  return (
    <>
      <PageTitle crumb="Home > About" title="About Us" />
      <SubNav items={subNav.about} label="About sections" />

      {/* History */}
      <section id="history" className={styles.history} data-edit="about.history">
        <HistoryCarousel timeline={timeline} />
      </section>

      {/* Vision & Mission */}
      <section id="vision" className={styles.vision} data-edit="about.vision">
        <div className="container">
          <SectionTitle eyebrow="Vision & Mission" title="Core" accent="Values" />
          <div className={styles.visionRow}>
            {[vision, mission].map((v) => (
              <article key={v.title} className={styles.visionCard}>
                <h3>{v.title}</h3>
                <span className={styles.ornament} aria-hidden="true">
                  <span>✥</span>
                </span>
                <p>{v.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Objectives */}
      <section id="objectives" className={styles.objectives} data-edit="about.objectives">
        <div className="container">
          <SectionTitle eyebrow="Objectives" title="Empowering" accent="Industry" />
          <div className={styles.objectivesRow}>
            <Img media={objectivesImage} sizes="(min-width: 1200px) 560px, 100vw" />
            <ul className={styles.objectiveGrid}>
              {objectives.map((o) => (
                <li key={o.title}>
                  <h3>{o.title}</h3>
                  <p>{o.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Office bearers */}
      <section id="office-bearers" className={styles.bearers} data-edit="about.officeBearers">
        <div className="container">
          <SectionTitle eyebrow="Leadership" title="Office" accent="Bearers" />
          <ul className={styles.bearerRow}>
            {officeBearers.map((l) => (
              <li key={l.name} className={styles.bearer} style={{ "--rank": seniority(l.role) }}>
                <CoverImage media={l.image} alt={`Portrait of ${plainName(l.name)}`} className={styles.bearerPhoto} sizes="200px" />
                <div className={styles.bearerCaption}>
                  <h3>{plainName(l.name)}</h3>
                  <p>{l.role}</p>
                  {l.company && <p className={styles.bearerCompany}>{l.company}</p>}
                  {l.bio && (
                    <button type="button" className={styles.bearerProfile} aria-haspopup="dialog" onClick={() => setBio(l)}>
                      View profile<span className="visually-hidden"> of {plainName(l.name)}</span> <span aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <InfoDialog
          variant="person"
          item={bio && { image: bio.image, imageAlt: `Portrait of ${plainName(bio.name)}`, eyebrow: bio.company ? `${bio.role} · ${bio.company}` : bio.role, title: plainName(bio.name), text: bio.bio }}
          onClose={() => setBio(null)}
        />
      </section>

      {/* Managing committee */}
      <section id="managing-committee" className={styles.committee} data-edit="about.committee">
        <div className="container">
          <SectionTitle eyebrow="Managing Committee" title="Meet the Managing" accent="Committee" />
          <div className={styles.committePhoto}>
            <Img media={about.committeeImage} sizes="(min-width: 1200px) 1240px, 100vw" />
          </div>
          <div className={styles.panelTabs} role="tablist" aria-label="Committee panels">
            {panelKeys.map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={panel === p}
                className={`${styles.panelTab} ${panel === p ? styles.panelTabActive : ""}`}
                onClick={() => setPanel(p)}
              >
                {panels[p]}
              </button>
            ))}
          </div>
          <ul className={styles.memberGrid} aria-label={panels[panel]}>
            {members.map((m) => (
              <li key={m.name} className={styles.member}>
                <h3>{plainName(m.name)}</h3>
                {m.company && <p>{m.company}</p>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Secretariat */}
      <section id="secretariat" className={styles.secretariat} data-edit="about.secretariat">
        <div className="container">
          <SectionTitle title="FTCCI" accent="Secretariat" />
          <p className={styles.secretariatIntro}>
            The work of the Federation is carried out by a Secretariat consisting of Secretary, Sr.Director, Director,
            Joint Directors, Deputy Director, Assistant Directors and Junior Officers in various Departments.
          </p>
          <ul className={styles.staffGrid}>
            {secretariat.map((s) => (
              <StaffCard key={s.name} person={s} landline={landline} />
            ))}
          </ul>
        </div>
      </section>

      {/* Past presidents */}
      <section id="past-presidents" className={styles.presidents} data-edit="about.pastPresidents">
        <div className="container">
          <SectionTitle title="Past" accent="Presidents" light />
          <ul className={styles.presidentGrid}>
            {pastPresidents.map((p) => (
              <li key={p.name} className={styles.president}>
                <h3>{plainName(p.name)}</h3>
                <span>{p.term}</span>
                <p>{p.company}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaBand />
    </>
  );
}

// Initials for the card's badge, without titles such as Smt., Sri or Dr.
const initials = (name) => {
  const words = plainName(name).replace(/^dr\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)[0] : "")).toUpperCase();
};

// A Secretariat member: an initials badge, name and role in a cream header with a gold edge (the style
// FTCCI chose on 2 Dec), their subjects, then the main email, the
// office landline with their extension, and their mobile. Any other emails stay folded away until "Show
// more" is pressed.
function StaffCard({ person: s, landline }) {
  const [allEmails, setAllEmails] = useState(false);
  const [main, ...more] = s.emails ?? [];
  const id = `staff-emails-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <li className={styles.staff}>
      <div className={styles.staffHead}>
        <span className={styles.staffBadge} aria-hidden="true">{initials(s.name)}</span>
        <div>
          <h3>{plainName(s.name)}</h3>
          <p>{s.role}</p>
        </div>
      </div>
      <div className={styles.staffBody}>
        {s.subjects?.length > 0 && (
          <ul className={styles.staffSubjects}>
            {s.subjects.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        <div className={styles.staffContact}>
          {main && <a href={`mailto:${main}`}>{main}</a>}
          {more.length > 0 && (
            <>
              <div id={id} hidden={!allEmails} className={styles.staffMore}>
                {more.map((e) => (
                  <a key={e} href={`mailto:${e}`}>{e}</a>
                ))}
              </div>
              <button type="button" className={styles.staffToggle} aria-expanded={allEmails} aria-controls={id} onClick={() => setAllEmails((v) => !v)}>
                {allEmails ? "Show less" : "Show more"}
              </button>
            </>
          )}
          {s.extension && landline && (
            <span>
              Office: <a href={`tel:${landline.replace(/[^\d+]/g, "")}`}>{landline}</a>, Extn {s.extension}
            </span>
          )}
          {s.mobile && (
            <span>
              Mobile: <a href={`tel:${s.mobile.replace(/[^\d+]/g, "")}`}>{s.mobile}</a>
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
