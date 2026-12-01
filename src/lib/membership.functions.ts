import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { memberListSchema, membershipInput, membershipStatus } from "./membership";

export const getMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, membership, role] = await Promise.all([
      context.supabase.from("profiles").select("trial_ends_at").eq("id", context.userId).single(),
      context.supabase.from("memberships").select("plan,expires_at").eq("user_id", context.userId).single(),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    if (profile.error || membership.error || role.error) throw new Error("Багцын мэдээллийг уншиж чадсангүй.");
    return { ...membershipStatus(membership.data.plan, membership.data.expires_at, profile.data.trial_ends_at),
      assignedPlan: membership.data.plan, trialEndsAt: profile.data.trial_ends_at,
      expiresAt: membership.data.expires_at, isAdmin: role.data === true };
  });

export const listMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ search: z.string().max(200), page: z.number().int().min(0).max(100000) }))
  .handler(async ({ data, context }) => {
    // The RPC validates the authenticated caller's protected role before reading auth.users.
    const { data: members, error } = await context.supabase.rpc("admin_list_members", { _search: data.search, _page: data.page });
    if (error) throw new Error("Хэрэглэгчдийн жагсаалтыг харах админ эрх шаардлагатай.");
    return memberListSchema.parse(members);
  });

export const updateMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(membershipInput)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_update_membership", {
      _user_id: data.userId, _plan: data.plan, _trial_ends_at: data.trialEndsAt,
      // The free-plan RPC ignores this value and stores NULL.
      _expires_at: data.expiresAt ?? data.trialEndsAt,
    });
    if (error) throw new Error("Хадгалж чадсангүй. Админ эрх болон оруулсан хугацаагаа шалгана уу.");
    return { success: true };
  });