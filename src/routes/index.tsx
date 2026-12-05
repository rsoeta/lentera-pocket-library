import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

// Lentera is a vanilla app served from public/index.html; "/" just hands off to it.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lentera — Bacaan yang menyala saat lampu padam" },
      { name: "description", content: "Perpustakaan digital yang 100% jalan offline." },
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
