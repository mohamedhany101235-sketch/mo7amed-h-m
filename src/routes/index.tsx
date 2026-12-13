import { createFileRoute, redirect } from "@tanstack/react-router";

// The portal home page is the static hub at public/index.html.
// Send the site root straight there so the portal has one clean entry link.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ href: "/index.html" });
  },
  head: () => ({
    meta: [
      { title: "Go Healthy" },
      { name: "description", content: "Go Healthy" },
      { property: "og:title", content: "Go Healthy" },
      { property: "og:description", content: "Go Healthy" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => null,
});
