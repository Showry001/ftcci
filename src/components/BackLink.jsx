import { Link, useLocation, useNavigate } from "react-router";

// A link to a listing page that, when the visitor came from inside the site, goes back instead, so they
// land where they left off (the same section and scroll position) rather than at the top of the page.
export default function BackLink({ to, children, ...rest }) {
  const navigate = useNavigate();
  const { key } = useLocation();
  const cameFromSite = key !== "default";
  return (
    <Link
      to={to}
      onClick={(e) => {
        if (!cameFromSite || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(-1);
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
