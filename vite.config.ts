// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { VitePWA } from "vite-plugin-pwa";

const isVercel = Boolean(process.env.VERCEL);
const isLovableSandbox = Boolean(process.env.LOVABLE_PREVIEW_HOST || process.env.LOVABLE_NITRO_PRESET || process.env.LOVABLE_SANDBOX);

function makeBuildVersion() {
  const sha = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "").trim();
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  return sha ? `${stamp}-${sha.slice(0, 7)}` : stamp;
}

const buildVersion = makeBuildVersion();
const cacheId = `lentera-cache-v${buildVersion}`;

function stampDistFiles(distDir) {
  const lifecyclePath = resolve(distDir, "sw-lifecycle.js");
  if (existsSync(lifecyclePath)) {
    const raw = readFileSync(lifecyclePath, "utf8");
    writeFileSync(lifecyclePath, raw.replace(/__LENTERA_CACHE_VERSION__/g, cacheId), "utf8");
  }

  for (const name of ["index.html", "rak.html", "statistik.html", "pengaturan.html"]) {
    const htmlPath = resolve(distDir, name);
    if (!existsSync(htmlPath)) continue;
    let html = readFileSync(htmlPath, "utf8");
    if (!html.includes('name="lentera-version"')) {
      html = html.replace(
        '<meta name="theme-color"',
        `<meta name="lentera-version" content="${buildVersion}"><meta name="theme-color"`,
      );
    }
    html = html
      .replace(/\/style\.css(?:\?v=[^"']*)?/g, `/style.css?v=${buildVersion}`)
      .replace(/\/shell\.js(?:\?v=[^"']*)?/g, `/shell.js?v=${buildVersion}`);
    writeFileSync(htmlPath, html, "utf8");
  }

  const shellPath = resolve(distDir, "shell.js");
  if (existsSync(shellPath)) {
    const shell = readFileSync(shellPath, "utf8").replace(
      /import\((['"])\.\/app\.js(?:\?v=[^'"]*)?\1\)/g,
      `import('./app.js?v=${buildVersion}')`,
    );
    writeFileSync(shellPath, shell, "utf8");
  }
}

function staticDistPlugin() {
  let root = process.cwd();
  let clientOutDir = "dist/client";
  let pwaApi = null;
  return {
    name: "lentera-static-dist",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      root = config.root;
      clientOutDir = config.environments?.client?.build?.outDir || "dist/client";
      pwaApi = config.plugins.find(p => p.name === "vite-plugin-pwa")?.api || null;
    },
    buildApp: {
      order: "post",
      async handler() {
        if (isLovableSandbox) return;
        const srcDir = resolve(root, clientOutDir);
        const distDir = resolve(root, "dist");
        if (!existsSync(srcDir) || srcDir === distDir) return;
        if (isVercel) {
          cpSync(srcDir, distDir, { recursive: true });
          rmSync(resolve(distDir, "client"), { recursive: true, force: true });
          rmSync(resolve(distDir, "server"), { recursive: true, force: true });
          stampDistFiles(distDir);
          await pwaApi?.generateSW();
        } else {
          rmSync(distDir, { recursive: true, force: true });
          mkdirSync(distDir, { recursive: true });
          cpSync(srcDir, distDir, { recursive: true });
          stampDistFiles(distDir);
          if (!existsSync(resolve(distDir, "sw.js"))) await pwaApi?.generateSW();
        }
      },
    },
  };
}

export default defineConfig({
  nitro: isVercel ? false : undefined,
  vite: {
    plugins: [
      {
        name: "lentera-offline-build-flag",
        apply: "build",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "offline-enabled.json",
            source: JSON.stringify({ production: true, version: buildVersion, cacheName: cacheId }),
          });
        },
      },
      VitePWA({
        strategies: "generateSW",
        filename: "sw.js",
        injectRegister: null,
        registerType: "autoUpdate",
        manifest: false,
        integration: {
          configureOptions(viteConfig, options) {
            options.outDir = isVercel ? "dist" : (viteConfig.environments?.client?.build?.outDir || "dist/client");
          },
        },
        devOptions: { enabled: false },
        workbox: {
          cacheId,
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          importScripts: ["/sw-lifecycle.js"],
          navigateFallback: null,
          globPatterns: [
            "vendor/**/*.{js,mjs}",
            "assets/**/*.{js,css}",
            "**/*.{png,svg,ico}",
            "manifest.json",
            "offline-enabled.json",
            "sw-lifecycle.js",
          ],
          globIgnores: ["sw.js", "workbox-*.js"],
          maximumFileSizeToCacheInBytes: 10000000,
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com",
              handler: "StaleWhileRevalidate",
              options: {
                cacheName: `${cacheId}-fonts-css`,
                cacheableResponse: { statuses: [0, 200] },
                expiration: { maxEntries: 60, maxAgeSeconds: 31536000 },
              },
            },
            {
              urlPattern: ({ url }) => url.origin === "https://fonts.gstatic.com",
              handler: "CacheFirst",
              options: {
                cacheName: `${cacheId}-fonts-files`,
                cacheableResponse: { statuses: [0, 200] },
                expiration: { maxEntries: 120, maxAgeSeconds: 31536000 },
              },
            },
            {
              urlPattern: ({ request, url }) => request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
              options: {
                cacheName: `${cacheId}-pages`,
                networkTimeoutSeconds: 3,
              },
            },
            {
              urlPattern: ({ request, url }) =>
                (request.destination === "script" || request.destination === "style" || /\.(js|mjs|css)$/i.test(url.pathname)) &&
                !url.pathname.startsWith("/vendor/") &&
                url.pathname !== "/sw.js",
              handler: "NetworkFirst",
              options: {
                cacheName: `${cacheId}-assets`,
                networkTimeoutSeconds: 3,
              },
            },
            {
              urlPattern: ({ request, url }) => request.destination === "image" || /\.(png|svg|ico|jpe?g|webp)$/i.test(url.pathname),
              handler: "CacheFirst",
              options: {
                cacheName: `${cacheId}-media`,
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 2592000,
                },
              },
            },
          ],
        },
      }),
      staticDistPlugin(),
    ],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
