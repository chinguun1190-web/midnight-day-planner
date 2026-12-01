import { z } from "zod";

export const membershipInput = z.object({
  userId: z.string().uuid(),
  plan: z.enum(["free", "pro"]),
  trialEndsAt: z.string().datetime({ offset: true }),
  expiresAt: z.string().datetime({ offset: true }).nullable(),
}).refine((v) => v.plan !== "pro" || v.expiresAt !== null, {
  message: "Pro багцын дуусах хугацааг оруулна уу.",
});

export function membershipStatus(plan: string, expiresAt: string | null, trialEndsAt: string, now = Date.now()) {
  const proActive = plan === "pro" && expiresAt !== null && Date.parse(expiresAt) > now;
  const trialActive = Date.parse(trialEndsAt) > now;
  const endsAt = proActive ? expiresAt : trialActive ? trialEndsAt : plan === "pro" ? expiresAt : trialEndsAt;
  return {
    plan: proActive ? "pro" : "free",
    status: proActive ? "active" : trialActive ? "trial" : plan === "pro" ? "expired" : "free",
    endsAt,
    daysLeft: endsAt ? Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 86400000)) : 0,
  };
}

export const memberListSchema = z.object({
  total: z.number(),
  users: z.array(z.object({
    id: z.string().uuid(), email: z.string().nullable(), display_name: z.string().nullable(),
    created_at: z.string(), email_confirmed_at: z.string().nullable(),
    trial_ends_at: z.string(), plan: z.enum(["free", "pro"]), expires_at: z.string().nullable(),
  })),
});