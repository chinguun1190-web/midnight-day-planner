import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function privateResponse() {
  setResponseHeader("Cache-Control", "private, no-store");
}

const preferencesInput = z.object({
  outfit_id: z.string().optional(),
  accessories: z.array(z.string()).optional(),
  auto_greet: z.boolean().optional(),
  movement_enabled: z.boolean().optional(),
  sound_enabled: z.boolean().optional(),
  language: z.enum(["mn", "en", "ja"]).optional(),
  hunger: z.number().int().min(0).max(100).optional(),
  happiness: z.number().int().min(0).max(100).optional(),
  last_fed_at: z.string().datetime({ offset: true }).nullable().optional(),
}).strict().optional();

export const getMimiPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    privateResponse();
    const { data, error } = await context.supabase
      .from("mimi_preferences")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    
    if (error && error.code !== "PGRST116") throw new Error("Mimi preferences-аас уншиж чадсангүй.");
    return data;
  });

export const saveMimiPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(preferencesInput)
  .handler(async ({ data, context }) => {
    privateResponse();
    const updates = data?.data ?? {};
    const { error } = await context.supabase
      .from("mimi_preferences")
      .upsert({ user_id: context.userId, ...updates, updated_at: new Date().toISOString() });
    
    if (error) throw new Error("Mimi preferences хадгалж чадсангүй.");
    return { success: true };
  });

export const updateMimiInteraction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      hunger: z.number().int().min(0).max(100).optional(),
      happiness: z.number().int().min(0).max(100).optional(),
      last_fed_at: z.string().datetime({ offset: true }).nullable().optional(),
    }).strict().optional()
  )
  .handler(async ({ data, context }) => {
    privateResponse();
    const updates = data?.data ?? {};
    const { error } = await context.supabase
      .from("mimi_preferences")
      .upsert({ 
        user_id: context.userId, 
        ...updates,
        last_interaction_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    
    if (error) throw new Error("Mimi interaction хадгалж чадсангүй.");
    return { success: true };
  });

export const createMimiConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({ title: z.string().trim().min(1).max(120).optional() }).strict().optional()
  )
  .handler(async ({ data, context }) => {
    privateResponse();
    const result = await context.supabase
      .from("mimi_conversations")
      .insert({ user_id: context.userId, title: data?.title ?? "Mimi чат" })
      .select("id,user_id,title,created_at,updated_at")
      .single();
    
    if (result.error || !result.data) throw new Error("Mimi чат үүсгэж чадсангүй.");
    return { id: result.data.id, title: result.data.title, createdAt: result.data.created_at, updatedAt: result.data.updated_at };
  });

export const listMimiConversations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    privateResponse();
    const conversations = [];
    const pageSize = 50;
    for (let offset = 0; ; offset += pageSize) {
      const result = await context.supabase
        .from("mimi_conversations")
        .select("id,user_id,title,created_at,updated_at,emotion_state,context_snapshot")
        .eq("user_id", context.userId)
        .order("updated_at", { ascending: false })
        .range(offset, offset + pageSize - 1);
      if (result.error || !result.data) throw new Error("Mimi чатуудыг уншиж чадсангүй.");
      conversations.push(...result.data);
      if (result.data.length < pageSize) break;
    }
    return conversations;
  });

export const getMimiConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ conversationId: z.string().uuid() }).strict())
  .handler(async ({ data, context }) => {
    privateResponse();
    const conv = await context.supabase
      .from("mimi_conversations")
      .select("id,user_id,title,created_at,updated_at,emotion_state,context_snapshot")
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (conv.error) throw new Error("Чатыг уншиж чадсангүй.");
    if (!conv.data) throw new Error("Чат олдсонгүй.");
    
    const messages = [];
    const pageSize = 100;
    for (let offset = 0; ; offset += pageSize) {
      const result = await context.supabase
        .from("mimi_messages")
        .select("id,conversation_id,user_id,role,content,emotion,reaction_animation,extracted_transactions,client_id,created_at")
        .eq("conversation_id", data.conversationId)
        .eq("user_id", context.userId)
        .order("created_at", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (result.error || !result.data) throw new Error("Мессежуудыг уншиж чадсангүй.");
      messages.push(...result.data);
      if (result.data.length < pageSize) break;
    }
    
    return {
      conversation: { ...conv.data, messages: [] },
      messages: messages.map(m => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        emotion: m.emotion as any,
        reactionAnimation: m.reaction_animation as any,
        extractedTransactions: m.extracted_transactions as any,
        clientId: m.client_id,
        createdAt: m.created_at,
      })),
    };
  });

export const deleteMimiConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ conversationId: z.string().uuid() }).strict())
  .handler(async ({ data, context }) => {
    privateResponse();
    const result = await context.supabase
      .from("mimi_conversations")
      .delete()
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .select("id")
      .maybeSingle();
    if (result.error) throw new Error("Чатыг устгаж чадсангүй.");
    if (!result.data) throw new Error("Чат олдсонгүй.");
    return { success: true, conversationId: result.data.id };
  });