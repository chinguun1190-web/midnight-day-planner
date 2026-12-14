import { createFileRoute } from "@tanstack/react-router";
import { createAiThread } from "@/lib/ai-chat.functions";
import { redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/chat/new")({
  beforeLoad: async () => {
    const result = await createAiThread({ data: {} });
    if (result?.id) {
      throw redirect({ to: "/chat/$threadId", params: { threadId: result.id }, replace: true });
    }
    throw redirect({ to: "/", replace: true });
  },
  component: () => null,
});