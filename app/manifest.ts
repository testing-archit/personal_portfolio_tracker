import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Folio",
    short_name: "Folio",
    description: "Your mutual funds and ETFs",
    start_url: "/",
    display: "standalone",
    background_color: "#14171c",
    theme_color: "#1c2027",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }, { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}
