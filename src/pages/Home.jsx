import { useLoaderData } from "react-router";
import Hero from "../components/Hero.jsx";
import NewsletterForm from "../components/NewsletterForm.jsx";
import KpiStrip from "../components/KpiStrip.jsx";
import WhoWeAre from "../components/WhoWeAre.jsx";
import Leadership from "../components/Leadership.jsx";
import Events from "../components/Events.jsx";
import Venues from "../components/Venues.jsx";
import News from "../components/News.jsx";
import Benefits from "../components/Benefits.jsx";
import PrivilegeCard from "../components/PrivilegeCard.jsx";
import { list, single } from "../lib/content.server.js";
import styles from "./Home.module.css";

export async function loader({ request }) {
  const [home, hero, about, upcoming, recent, articles] = await Promise.all([
    single("home", request),
    single("hero", request),
    single("about", request),
    // Up to eight upcoming events fill the home page carousel and list.
    list("event", { when: "upcoming", limit: 8 }),
    list("event", { when: "past", limit: 5 }),
    list("article", { limit: 4 }),
  ]);
  return {
    home,
    hero,
    bearers: about.officeBearers,
    vision: about.vision?.text,
    mission: about.mission?.text,
    upcoming: upcoming.items,
    recent: recent.items,
    articles: articles.items,
  };
}

export default function Home() {
  const { home, hero, bearers, vision, mission, upcoming, recent, articles } = useLoaderData();
  return (
    <>
        <div className={styles.topBand}>
          <div className={styles.topStack}>
            <Hero hero={hero} />
            <NewsletterForm perks={home.formPerks} />
          </div>
        </div>
        <KpiStrip kpis={home.kpis} />
        <div className={styles.whoBand}>
          <div className={styles.topStack}>
            <WhoWeAre image={home.whoWeAreImage} photos={home.whoWeArePhotos} vision={vision} mission={mission} />
          </div>
        </div>
        <Leadership bearers={bearers} />
        <Events upcoming={upcoming} recent={recent} />
        <Venues highlights={home.venueHighlights} venues={home.venues} />
        <News articles={articles} />
        <Benefits image={home.benefitsImage} photos={home.benefitsPhotos} caption={home.benefitsCaption} benefits={home.benefits} />
        <PrivilegeCard image={home.privilegeCardImage} copy={home.privilegeCard} primary={home.privilegeCardPrimary} secondary={home.privilegeCardSecondary} />
    </>
  );
}
