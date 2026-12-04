import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ExamAce: CBSE & JEE mock tests",
    short_name: "ExamAce",
    description: "Fresh CBSE and JEE papers in the real pattern, marked in minutes. XP, streaks and a mistake notebook. Works offline.",
    id: "/",
    start_url: "/dashboard?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFF5EA",
    theme_color: "#FFF5EA",
    categories: ["education", "productivity"],
    lang: "en-IN",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Quick 10", short_name: "Quick 10", description: "10 MCQs in 10 minutes", url: "/setup?quick=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "New paper", short_name: "New paper", description: "A full paper in the real pattern", url: "/setup", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Flashcards", short_name: "Flashcards", description: "Review your mistake notebook", url: "/review", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
