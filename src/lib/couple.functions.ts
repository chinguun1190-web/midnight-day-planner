import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const coupleInput = z.object({
  action: z.enum(["get", "invite", "accept", "close", "profile", "add", "toggle", "save", "remove"]),
  input: z.object({
    code: z.string().max(40).optional(), id: z.string().uuid().optional(),
    name: z.string().min(1).max(40).optional(), share: z.boolean().optional(), money: z.string().max(80).optional(),
    kind: z.enum(["goal", "date", "note"]).optional(), title: z.string().min(1).max(200).optional(),
    amount: z.number().finite().min(0).max(1e12).optional(), day: z.string().max(10).optional(), place: z.string().max(80).optional(),
  }),
});
export const coupleAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(coupleInput)
  .handler(async ({ data, context }) => {
    const { data: state, error } = await context.supabase.rpc("couple_action", {
      _action: data.action, _input: data.input,
    });
    if (error) return { error: error.code === "P0001" ? error.message : "Хадгалж чадсангүй. Дахин оролдоно уу.", state: null };
    return { error: null, state };
  });
