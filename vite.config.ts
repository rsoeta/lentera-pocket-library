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
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { VitePWA } from "vite-plugin-pwa";

const isVercel = Boolean(process.env.VERCEL);
const isLovableSandbox = Boolean(process.env.LOVABLE_PREVIEW_HOST || process.env.LOVABLE_NITRO_PRESET || process.env.LOVABLE_SANDBOX);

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
          await pwaApi?.generateSW();
        } else {
          rmSync(distDir, { recursive: true, force: true });
          mkdirSync(distDir, { recursive: true });
          cpSync(srcDir, distDir, { recursive: true });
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
      { name: 'lentera-offline-build-flag', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'offline-enabled.json', source: '{"production":true}' }); } },
      VitePWA({ strategies: 'generateSW', filename: 'sw.js', injectRegister: null, registerType: 'autoUpdate', manifest: false,
        integration: {
          configureOptions(viteConfig, options) {
            options.outDir = isVercel ? 'dist' : (viteConfig.environments?.client?.build?.outDir || 'dist/client');
          },
        },
        devOptions: { enabled: false },
        workbox: { navigateFallback: null, globPatterns: ['**/*.{js,mjs,css,json,png,svg,ico}'], globIgnores: ['sw.js', 'workbox-*.js'], maximumFileSizeToCacheInBytes: 10000000, cleanupOutdatedCaches: true,
          runtimeCaching: [{ urlPattern: ({ request, url }) => request.mode === 'navigate' && !url.pathname.startsWith('/~oauth'), handler: 'NetworkFirst', options: { networkTimeoutSeconds: 3 } }],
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
