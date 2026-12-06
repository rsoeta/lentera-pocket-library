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
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    plugins: [
      { name: 'lentera-offline-build-flag', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'offline-enabled.json', source: '{"production":true}' }); } },
      VitePWA({ strategies: 'generateSW', filename: 'sw.js', injectRegister: null, registerType: 'autoUpdate', manifest: false,
        integration: {
          configureOptions(viteConfig, options) {
            options.outDir = viteConfig.environments?.client?.build?.outDir || 'dist/client';
          },
        },
        devOptions: { enabled: false },
        workbox: { navigateFallback: null, globPatterns: ['**/*.{js,mjs,css,json,png,svg,ico}'], globIgnores: ['sw.js', 'workbox-*.js'], maximumFileSizeToCacheInBytes: 10000000, cleanupOutdatedCaches: true,
          runtimeCaching: [{ urlPattern: ({ request, url }) => request.mode === 'navigate' && !url.pathname.startsWith('/~oauth'), handler: 'NetworkFirst', options: { networkTimeoutSeconds: 3 } }],
        },
      }),
    ],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
