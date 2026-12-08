import { createFileRoute } from "@tanstack/react-router";
import { MpFinancePage } from "@/components/mp-finance-page";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Миний мөнгө — санхүү, хуваарь, арилжаа" },
      {
        name: "description",
        content:
          "Бүртгүүлээд санхүү, өдрийн хуваарь, арилжааны тэмдэглэлээ 1 сар үнэгүй ашиглаарай.",
      },
      { property: "og:title", content: "Миний мөнгө — 1 сар үнэгүй" },
      {
        property: "og:description",
        content: "Хувийн санхүү, өдрийн хуваарь, арилжааны тэмдэглэл — нэг дор.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  return <MpFinancePage />;
}
