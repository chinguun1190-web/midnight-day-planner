import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

type Thread = Database["public"]["Tables"]["ai_threads"]["Row"];
type Message = Database["public"]["Tables"]["ai_messages"]["Row"];
const threadInput = z.object({ threadId: z.string().uuid() }).strict();
function privateResponse() {
  setResponseHeader("Cache-Control", "private, no-store");
}
function threadDto(row: Thread) {
  return { id: row.id, title: row.title, createdAt: row.created_at, updatedAt: row.updated_at };
}
function messageDto(row: Message) {
  if (row.role !== "user" && row.role !== "assistant")
    throw new Error("Харилцан ярианы өгөгдөл буруу байна.");
  return {
    id: row.id,
    threadId: row.thread_id,
    role: row.role,
    parts: row.parts,
    clientId: row.client_id,
    createdAt: row.created_at,
  };
}

export const createAiThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z
      .object({ title: z.string().trim().min(1).max(120).optional() })
      .strict()
      .optional(),
  )
  .handler(async ({ data, context }) => {
    privateResponse();
    const result = await context.supabase
      .from("ai_threads")
      .insert({ user_id: context.userId, title: data?.title ?? "Шинэ чат" })
      .select("id,user_id,title,created_at,updated_at")
      .single();
    if (result.error || !result.data) throw new Error("Шинэ чат үүсгэж чадсангүй.");
    return threadDto(result.data);
  });

export const listAiThreads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    privateResponse();
    const threads: ReturnType<typeof threadDto>[] = [],
      pageSize = 100;
    for (let offset = 0; ; offset += pageSize) {
      const result = await context.supabase
        .from("ai_threads")
        .select("id,user_id,title,created_at,updated_at")
        .eq("user_id", context.userId)
        .order("updated_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + pageSize - 1);
      if (result.error || !result.data) throw new Error("Чатын жагсаалтыг уншиж чадсангүй.");
      threads.push(...result.data.map(threadDto));
      if (result.data.length < pageSize) break;
    }
    return threads;
  });

export const getAiThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(threadInput)
  .handler(async ({ data, context }) => {
    privateResponse();
    const thread = await context.supabase
      .from("ai_threads")
      .select("id,user_id,title,created_at,updated_at")
      .eq("id", data.threadId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (thread.error) throw new Error("Чатыг уншиж чадсангүй.");
    if (!thread.data) throw new Error("Чат олдсонгүй.");
    const messages: ReturnType<typeof messageDto>[] = [],
      pageSize = 100;
    for (let offset = 0; ; offset += pageSize) {
      const result = await context.supabase
        .from("ai_messages")
        .select("id,thread_id,user_id,role,parts,client_id,created_at")
        .eq("thread_id", data.threadId)
        .eq("user_id", context.userId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (result.error || !result.data) throw new Error("Чатын мессежүүдийг уншиж чадсангүй.");
      messages.push(...result.data.map(messageDto));
      if (result.data.length < pageSize) break;
    }
    return { thread: threadDto(thread.data), messages };
  });

export const deleteAiThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(threadInput)
  .handler(async ({ data, context }) => {
    privateResponse();
    const result = await context.supabase
      .from("ai_threads")
      .delete()
      .eq("id", data.threadId)
      .eq("user_id", context.userId)
      .select("id")
      .maybeSingle();
    if (result.error) throw new Error("Чатыг устгаж чадсангүй.");
    if (!result.data) throw new Error("Чат олдсонгүй.");
    return { success: true, threadId: result.data.id };
  });
