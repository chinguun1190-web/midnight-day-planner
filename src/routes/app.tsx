import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app")({
  head: () => ({ meta: [
    { title: "Санхүүгийн самбар — MPFinance" },
    { name: "description", content: "MPFinance хувийн санхүү, ажлын бүртгэл болон төлөвлөгөө." },
    { property: "og:title", content: "Санхүүгийн самбар — MPFinance" },
    { property: "og:description", content: "MPFinance хувийн санхүү, ажлын бүртгэл болон төлөвлөгөө." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
