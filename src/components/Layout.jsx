import { useEffect, useRef } from "react";
import { Outlet, useLoaderData, useLocation, useNavigate, useNavigationType } from "react-router";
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

// A link's "#section", as the id it names (left as written if it isn't valid percent-encoding).
const decode = (fragment) => {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
};

// Shared shell: header + page + footer. A new page opens at its top (or at its #hash section); Back and
// Forward leave the scroll position to ScrollRestoration (root.jsx), which returns to where the visitor was.
export default function Layout() {
  const { preview, editorOrigin } = useLoaderData();
  const { pathname, hash, search } = useLocation();
  const here = useRef({ pathname, hash, search });
  here.current = { pathname, hash, search };
  const mainRef = useRef(null);
  const prevPath = useRef(pathname);
  const navigation = useNavigationType();
  const navigate = useNavigate();
  useReveal(mainRef, pathname);

  // Links to a section of the same page ("#id": the section tabs, "See benefits", …). The browser's own
  // jump would be undone by the router, which takes it for Back and restores the old scroll position, so
  // the router makes the move instead. Back then returns to where the visitor was.
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
      const id = link && decode(link.getAttribute("href").slice(1));
      const target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      const { pathname: path, hash: current, search: query } = here.current;
      // Already at that address (the visitor scrolled away since): go back to the section.
      if (decode(current.slice(1)) === id) target.scrollIntoView();
      else navigate({ pathname: path, search: query, hash: `#${id}` });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [navigate]);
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
