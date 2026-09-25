import type { Config } from "@react-router/dev/config";
import { PROJECT_SLUGS } from "@portfolio/content";

export default {
  ssr: false,
  // "/404" is rendered by the catch-all route so the build writes a not-found HTML file.
  prerender: ["/", ...PROJECT_SLUGS.map((s) => `/work/${s}`), "/404"],
} satisfies Config;
