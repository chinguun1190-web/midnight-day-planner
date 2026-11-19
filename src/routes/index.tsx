import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Миний мөнгө — санхүү, төлөвлөгөө, арилжаа" },
      {
        name: "description",
        content:
          "Өдөр тутмын санхүү, ажлын бүртгэл, өдрийн хуваарь болон арилжааны тэмдэглэлээ нэг дор хөтлөх хувийн апп.",
      },
      { property: "og:title", content: "Миний мөнгө — санхүү, төлөвлөгөө, арилжаа" },
      {
        property: "og:description",
        content: "Хувийн санхүү, өдрийн хуваарь, арилжааны тэмдэглэл — нэг дор, хар загвартай.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// The whole app is a self-contained offline HTML file served from /public.
function Index() {
  return (
    <iframe
      src="/minii-mungu.html"
      title="Миний мөнгө"
      className="block h-screen w-screen border-0 bg-background"
    />
  );
}
