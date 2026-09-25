import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, type Plugin } from "vite";

// `vite preview` only: its SPA fallback answers /work/<slug> with the HOME page's index.html (it looks for
// work/<slug>.html, not work/<slug>/index.html), and the home HTML then hydrates under a project URL: the loader
// stays at "000" over the home headings. Cloudflare Pages (the host) never does that: a prerendered folder is
// reached at /work/<slug>/ (it redirects the bare path there) and unknown paths get 404.html. This makes preview
// redirect the same way, so a direct load in preview matches the live site. verify/preview.test.ts checks it.
function previewTrailingSlash(): Plugin {
  return {
    name: "preview-trailing-slash",
    configurePreviewServer(server) {
      // the folder preview serves: React Router puts the client build in build/client (the client environment's outDir)
      const dir = resolve(server.config.root, server.config.environments.client?.build.outDir ?? server.config.build.outDir);
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://preview");
        const path = decodeURIComponent(url.pathname);
        if (!path.endsWith("/") && !path.slice(path.lastIndexOf("/")).includes(".") && existsSync(join(dir, path, "index.html"))) {
          res.statusCode = 308;
          res.setHeader("Location", `${url.pathname}/${url.search}`);
          res.end();
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), previewTrailingSlash()],
  // The lazily loaded 3D chunk (three.js + scenes) is ~590 kB raw, ~150 kB gz: within the 350 kB gz
  // budget, which verify/build-output.test.ts enforces. The default 500 kB warning does not apply to it.
  build: { chunkSizeWarningLimit: 650 },
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
});
