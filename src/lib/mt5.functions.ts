import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const input = z.object({
  accountId: z.string().uuid(),
  token: z
    .string()
    .trim()
    .min(1)
    .max(8192)
    .regex(/^[^\r\n]+$/),
  region: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
  startTime: z.string().datetime({ offset: true }).optional(),
});
const deal = z.object({
  id: z.string().max(128),
  positionId: z.string().max(128).optional(),
  type: z.string().max(32),
  entryType: z.string().max(32).optional(),
  symbol: z.string().max(64).optional(),
  time: z.string().datetime({ offset: true }),
  profit: z.number().finite().optional(),
  commission: z.number().finite().optional(),
  swap: z.number().finite().optional(),
  fee: z.number().finite().optional(),
});
const accountSchema = z.object({ currency: z.string().max(16) });

export const syncMt5 = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  // Validate inside the handler so neither Zod nor provider errors expose input.
  .inputValidator((value: unknown) => input.safeParse(value))
  .handler(async ({ data }) => {
    if (!data.success)
      return { ok: false as const, error: "Данс, токен, бүс болон хугацаагаа шалгана уу." };
    const { accountId, token, region, startTime } = data.data;
    const end = new Date();
    const start = startTime ?? "1970-01-01T00:00:00.000Z";
    if (Date.parse(start) > end.getTime())
      return { ok: false as const, error: "Эхлэх хугацаа ирээдүйд байж болохгүй." };
    const base = `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${accountId}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55_000);
    try {
      const get = async (path: string): Promise<unknown> => {
        const response = await fetch(base + path, {
          headers: { "auth-token": token },
          signal: controller.signal,
          redirect: "manual",
        });
        if (!response.ok) throw new Error("provider");
        return response.json();
      };
      const account = accountSchema.parse(await get("/account-information"));
      if (account.currency.toUpperCase() !== "USD")
        return {
          ok: false as const,
          error: "Одоогоор зөвхөн USD данс дэмжинэ. Валют хөрвүүлэхгүй.",
        };
      const deals: z.infer<typeof deal>[] = [];
      let truncated = false;
      for (let page = 0; page < 10; page++) {
        const batch = z
          .array(deal)
          .max(1000)
          .parse(
            await get(
              `/history-deals/time/${encodeURIComponent(start)}/${encodeURIComponent(end.toISOString())}?limit=1000&offset=${page * 1000}`,
            ),
          );
        deals.push(...batch);
        if (batch.length < 1000) break;
        if (page === 9) truncated = true;
      }
      const trading = deals.filter(
        (d) => d.type === "DEAL_TYPE_BUY" || d.type === "DEAL_TYPE_SELL",
      );
      const entries = new Set(
        trading.filter((d) => d.entryType === "DEAL_ENTRY_IN").map((d) => d.positionId),
      );
      const missing = [
        ...new Set(
          trading
            .filter(
              (d) =>
                d.positionId &&
                (d.entryType === "DEAL_ENTRY_OUT" || d.entryType === "DEAL_ENTRY_OUT_BY") &&
                !entries.has(d.positionId),
            )
            .map((d) => d.positionId!),
        ),
      ];
      if (missing.length > 20) truncated = true;
      for (const id of missing.slice(0, 20)) {
        const extra = z
          .array(deal)
          .max(1000)
          .parse(await get(`/history-deals/position/${encodeURIComponent(id)}`));
        deals.push(...extra.filter((d) => d.positionId === id));
      }
      return {
        ok: true as const,
        account,
        deals: [...new Map(deals.map((d) => [d.id, d])).values()],
        truncated,
      };
    } catch {
      return {
        ok: false as const,
        error:
          "MT5 мэдээлэл татаж чадсангүй. Токен, бүс, дансны холболтоо шалгаад дахин оролдоно уу.",
      };
    } finally {
      clearTimeout(timer);
    }
  });
