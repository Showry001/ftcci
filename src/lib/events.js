import { todayInIndia } from "../../shared/forms.js";

const shift = (iso, years, days = 0) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y + years, m - 1, d + days)).toISOString().slice(0, 10);
};

// Finished events stay in the Past Events gallery for a year, then move to the yearly Archive. This is
// the first date the gallery covers: the same day a year ago (29 February becomes 1 March).
export const galleryStart = (today = todayInIndia()) => shift(today, -1);

/** The last date the Archive covers: the day before the gallery starts. */
export const archiveEnd = (today = todayInIndia()) => shift(galleryStart(today), 0, -1);

/** Where a finished event is listed: "past" (the gallery) or "archive". */
export const pastTab = (date, today = todayInIndia()) => (date >= galleryStart(today) ? "past" : "archive");
