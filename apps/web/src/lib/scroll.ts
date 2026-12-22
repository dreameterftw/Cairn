import type { Location } from "react-router-dom";

/** Freshly opened pages all share the key "default", so remember those by address instead. */
export const scrollKey = (location: Location) => (location.key === "default" ? location.pathname : location.key);
