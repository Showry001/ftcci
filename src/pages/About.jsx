import { useState } from "react";
import { useLoaderData } from "react-router";
import { panels } from "../../shared/content.js";
import PageHero from "../components/common/PageHero.jsx";
import SubNav from "../components/common/SubNav.jsx";
import SectionTitle from "../components/common/SectionTitle.jsx";
import CtaBand from "../components/common/CtaBand.jsx";
import InfoDialog from "../components/InfoDialog.jsx";
import HistoryCarousel from "../components/HistoryCarousel.jsx";
import Img, { CoverImage } from "../components/Img.jsx";
import { single } from "../lib/content.server.js";
import { subNav } from "../ui/assets.js";
import styles from "./About.module.css";

export async function loader({ request }) {
  return { about: await single("about", request) };
}

export const meta = () => [
  { title: "About Us – FTCCI" },
  { name: "description", content: "FTCCI's history since 1917, vision and objectives, office bearers, managing committee, secretariat and past presidents." },
];

export default function About() {
  const { about } = useLoaderData();
  const { committee, mission, objectives, objectivesImage, officeBearers, pastPresidents, secretariat, timeline, vision } = about;
  const panelKeys = Object.keys(panels).filter((p) => committee.some((m) => m.panel === p));
  const [panel, setPanel] = useState(panelKeys[0]);
  const [bio, setBio] = useState(null);
  const members = committee.filter((m) => m.panel === panel);

  return (
    <>
      <PageHero crumb="Home > About" title="About Us" image={`${import.meta.env.BASE_URL}assets/pages/about-hero.png`} />
      <SubNav items={subNav.about} label="About sections" />

      {/* History */}
      <section id="history" className={styles.history} data-edit="about.history">
        <HistoryCarousel timeline={timeline} />
      </section>

      {/* Vision & Mission */}
      <section id="vision" className={styles.vision} data-edit="about.vision">
        <div className="container">
          <SectionTitle eyebrow="Core Values" title="Our Vision &" accent="Mission" className={styles.titleVision} />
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
          <SectionTitle eyebrow="Objectives" title="How We Empower" accent="Industry" className={styles.titleObjectives} />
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
          <SectionTitle eyebrow="Leadership" title="Office" accent="Bearers" className={styles.titleBearers} />
          <ul className={styles.bearerRow}>
            {officeBearers.map((l) => (
              <li key={l.name} className={styles.bearer}>
                <CoverImage media={l.image} alt={`Portrait of ${l.name}`} className={styles.bearerPhoto} sizes="200px" />
                <div className={styles.bearerCaption}>
                  <h3>{l.name}</h3>
                  <p>{l.role}</p>
                  {l.bio && (
                    <button type="button" className={styles.bearerProfile} aria-haspopup="dialog" onClick={() => setBio(l)}>
                      View profile<span className="visually-hidden"> of {l.name}</span> <span aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <InfoDialog item={bio && { image: bio.image, imageAlt: `Portrait of ${bio.name}`, eyebrow: bio.role, title: bio.name, text: bio.bio }} onClose={() => setBio(null)} />
      </section>

      {/* Managing committee */}
      <section id="managing-committee" className={styles.committee} data-edit="about.committee">
        <div className="container">
          <SectionTitle eyebrow="Managing Committee" title="Meet the Managing" accent="Committee" className={styles.titleCommittee} />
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
          <div className={styles.memberGrid} role="tabpanel">
            {members.map((m) => (
              <article key={m.name} className={styles.member}>
                <h3>{m.name}</h3>
                <p>{m.company}</p>
                <span>{panels[m.panel]}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Secretariat */}
      <section id="secretariat" className={styles.secretariat} data-edit="about.secretariat">
        <div className="container">
          <SectionTitle title="FTCCI" accent="Secretariat" className={styles.titleSecretariat} />
          <p className={styles.secretariatIntro}>
            The work of the Federation is carried out by a Secretariat consisting of Secretary, Sr.Director, Director,
            Joint Directors, Deputy Director, Assistant Directors and Junior Officers in various Departments.
          </p>
          <ul className={styles.staffGrid}>
            {/* Two card styles for the client to choose from: A on odd cards, B on even ones. Once one is
                chosen, every card uses it and the other style is removed. */}
            {secretariat.map((s, i) => (
              <StaffCard key={s.name} person={s} style={i % 2 === 0 ? "a" : "b"} />
            ))}
          </ul>
        </div>
      </section>

      {/* Past presidents */}
      <section id="past-presidents" className={styles.presidents} data-edit="about.pastPresidents">
        <div className="container">
          <SectionTitle title="Past" accent="Presidents" light className={styles.titlePresidents} />
          <ul className={styles.presidentGrid}>
            {pastPresidents.map((p) => (
              <li key={p.name} className={styles.president}>
                <h3>{p.name}</h3>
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

// Initials for the style B badge, without titles such as Smt., Sri or Dr.
const initials = (name) => {
  const words = name.replace(/^((smt|sri|shri|mr|mrs|ms|dr)\.?\s+)+/i, "").split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)[0] : "")).toUpperCase();
};

// A Secretariat member: name and role in a highlighted header, their subjects, then the main email and
// phone. Any other emails stay folded away until "more" is pressed.
function StaffCard({ person: s, style }) {
  const [allEmails, setAllEmails] = useState(false);
  const [main, ...more] = s.emails ?? [];
  const id = `staff-emails-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <li className={`${styles.staff} ${style === "a" ? styles.staffA : styles.staffB}`}>
      <div className={styles.staffHead}>
        {style === "b" && <span className={styles.staffBadge} aria-hidden="true">{initials(s.name)}</span>}
        <div>
          <h3>{s.name}</h3>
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
                {allEmails ? "Show fewer emails" : `+${more.length} more email${more.length > 1 ? "s" : ""}`}
              </button>
            </>
          )}
          {s.phone && <span>{s.phone}</span>}
        </div>
      </div>
    </li>
  );
}
