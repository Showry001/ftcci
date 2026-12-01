import { useEffect, useRef } from "react";
import { Outlet, useLoaderData, useLocation, useNavigationType } from "react-router";
import { adminOrigin, isPreview, list, single } from "../lib/content.server.js";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import { HallBookingProvider } from "./HallBooking.jsx";
import PreviewBridge from "./PreviewBridge.jsx";
import useReveal from "./useReveal.js";

// Footer details, the policy links and the hall list for the booking dialog are needed on every page.
// Previews also get the admin's address, for the page editor's preview bridge.
export async function loader({ request }) {
  const [site, services, policies] = await Promise.all([single("site", request), single("services", request), list("policy", { limit: 20 })]);
  const preview = isPreview(request);
  return {
    site,
    policies: policies.items.map((p) => ({ title: p.title, slug: p.slug })),
    halls: services.halls,
    hallForm: services.hallForm,
    preview,
    editorOrigin: preview ? adminOrigin() : null,
  };
}

// Shared shell: header + page + footer. A new page opens at its top (or at its #hash section); Back and
// Forward leave the scroll position to ScrollRestoration (root.jsx), which returns to where the visitor was.
export default function Layout() {
  const { preview, editorOrigin } = useLoaderData();
  const { pathname, hash } = useLocation();
  const mainRef = useRef(null);
  const prevPath = useRef(pathname);
  const navigation = useNavigationType();
  useReveal(mainRef, pathname);
  useEffect(() => {
    const samePage = prevPath.current === pathname;
    prevPath.current = pathname;
    if (navigation === "POP") return;
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView();
        return;
      }
      // Tabbed pages pick their section from the hash: on a tab switch, keep the reader at the tab's top.
      const tabs = samePage && document.querySelector("[data-tabs]");
      if (tabs) {
        const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) + tabs.offsetHeight;
        const top = tabs.nextElementSibling.getBoundingClientRect().top + window.scrollY - offset;
        if (window.scrollY > top) window.scrollTo({ top, behavior: "instant" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <HallBookingProvider>
      <Header />
      <main id="main" key={pathname} ref={mainRef} className="page-enter">
        <Outlet />
      </main>
      <Footer />
      {preview && <PreviewBridge adminOrigin={editorOrigin} />}
    </HallBookingProvider>
  );
}
