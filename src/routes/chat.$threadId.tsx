import { createFileRoute } from "@tanstack/react-router";
import { MpFinancePage } from "@/components/mp-finance-page";

export const Route = createFileRoute("/chat/$threadId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "AI санхүүгийн туслах — MPFinance" },
      {
        name: "description",
        content:
          "Санхүүгийн бүртгэлдээ үндэслэн AI туслахтай сэдэв бүрээр ярилцаж, шинжилгээ, зөвлөгөө аваарай.",
      },
      { property: "og:title", content: "MPFinance AI санхүүгийн туслах" },
      {
        property: "og:description",
        content: "Таны бүртгэлд хадгалагддаг хувийн санхүүгийн AI чат.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { threadId } = Route.useParams();
  return <MpFinancePage threadId={threadId} />;
}
