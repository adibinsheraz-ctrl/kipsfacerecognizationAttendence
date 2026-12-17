import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kips College G-9 Attendance",
    short_name: "Kips Attendance",
    description:
      "Face recognition attendance kiosk and academic roster console for Kips College G-9.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5fcff",
    theme_color: "#00447e",
    icons: [
      {
        src: "/kips-logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
