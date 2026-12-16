import { createFileRoute } from "@tanstack/react-router";
import { createAiThread } from "@/lib/ai-chat.functions";
import { redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/chat/new")({
  head: () => ({ meta: [
    { title: "Шинэ AI чат — MPFinance" },
    { name: "description", content: "MPFinance санхүүгийн туслахтай шинэ яриа эхлүүлэх." },
    { property: "og:title", content: "Шинэ AI чат — MPFinance" },
    { property: "og:description", content: "MPFinance санхүүгийн туслахтай шинэ яриа эхлүүлэх." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: async () => {
    const result = await createAiThread({ data: {} });
    if (result?.id) {
      throw redirect({ to: "/chat/$threadId", params: { threadId: result.id }, replace: true });
    }
    throw redirect({ to: "/", replace: true });
  },
  component: () => null,
});