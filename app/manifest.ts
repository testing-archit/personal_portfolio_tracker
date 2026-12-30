import type { MetadataRoute } from "next";
import { APP_BY, APP_NAME } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME} ${APP_BY}`,
    short_name: APP_NAME,
    description: "Your mutual funds and ETFs",
    start_url: "/",
    display: "standalone",
    background_color: "#2450d3",
    theme_color: "#1c2027",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
  };
}
