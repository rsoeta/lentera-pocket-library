import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

// Lentera is a vanilla app served from public/index.html; "/" just hands off to it.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lentera — Perpustakaan offline" },
      { name: "description", content: "Baca PDF, EPUB, DOCX, Markdown, HTML, dan TXT tanpa sinyal." },
      { property: "og:title", content: "Lentera — Perpustakaan offline" },
      { property: "og:description", content: "Bacaan yang menyala saat lampu padam, tersimpan sepenuhnya di perangkat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    window.location.replace("/index.html");
  }, []);
  return null;
}
