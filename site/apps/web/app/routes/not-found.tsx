import { NotFound } from "../components/NotFound";
import { notFoundMeta } from "../lib/seo";

// phase 9b: noindex, no canonical link or share tags (lib/seo.ts)
export const meta = notFoundMeta;

export default function NotFoundRoute() {
  return <NotFound />;
}
