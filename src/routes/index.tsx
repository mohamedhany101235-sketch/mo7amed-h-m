import { createFileRoute } from "@tanstack/react-router";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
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
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <h1 className="text-5xl font-semibold tracking-tight text-foreground sm:text-7xl">
        Go Healthy
      </h1>
    </main>
  );
}
