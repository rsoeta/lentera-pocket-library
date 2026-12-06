<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Lentera
- The app is vanilla HTML/CSS/JS in public/ (index.html, app.js, style.css, manifest.json, sw.js); the React "/" route only redirects to /index.html. Why: user required vanilla files.
- Format parsing lives in public/formats.js; PDF uses pdf.js, EPUB uses vendored epub.js with JSZip fallback, DOCX uses fflate, all from public/vendor so every reader works offline.
- Offline shell caching uses vite-plugin-pwa generateSW at /sw.js and public/offline.js as its only guarded registrar; development/preview do not register, preventing stale previews.
- PDF reading uses public/pdf-reader.js with a single pdf.js canvas and vendored Panzoom; persist exact page numbers on successful renders in IndexedDB so zoom and resizing never change reading position.
- The vanilla screens are separate static HTML documents with shared public/shell.js markup; each owns head metadata, preserving lightweight offline navigation without a React UI.
- Reading activity uses an IndexedDB activity store with serialized updates and public/activity.js rules; unique PDF pages/EPUB chapters and visibility-aware sessions prevent duplicate or background counting.
