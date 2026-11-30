import { useEffect, useState } from "react";
import { api } from "./api.js";

/** An option list that comes from other content, such as the committees on the Services page. Pass
 * null when the list isn't needed. */
export function useChoices(list) {
  const [state, setState] = useState({ items: null, error: "" });
  useEffect(() => {
    if (!list) return;
    let live = true;
    api.get(`/choices/${list}`).then(
      (d) => live && setState({ items: d.items, error: "" }),
      (e) => live && setState({ items: [], error: e.message }),
    );
    return () => {
      live = false;
    };
  }, [list]);
  return state;
}
