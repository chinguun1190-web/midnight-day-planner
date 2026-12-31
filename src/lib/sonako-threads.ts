import { z } from 'zod';

export const sonakoInput = z.object({
  action: z.enum(['get', 'equip', 'feed', 'chat', 'thresholds', 'new', 'select', 'threads', 'messages', 'delete']),
  threadId: z.string().uuid().optional(),
  offset: z.number().int().min(0).max(1000000).optional(),
  thresholds: z.tuple([z.number().int().min(0).max(100), z.number().int().min(0).max(100), z.number().int().min(0).max(100)])
    .refine(v => v[0] <= v[1] && v[1] <= v[2]).optional(),
  outfit: z.enum(['home', 'cozy', 'work', 'glamour', 'winter', 'hoodie', 'pajama', 'sport']).optional(),
}).strict().superRefine((data, ctx) => {
  if (['select', 'delete'].includes(data.action) && !data.threadId)
    ctx.addIssue({ code: 'custom', path: ['threadId'], message: 'Яриагаа сонгоно уу.' });
});

export function ownedSonakoThread(row: { id: string; user_id: string } | null, userId: string): string {
  if (!row || row.user_id !== userId) throw new Error('Чат олдсонгүй.');
  return row.id;
}

export function sonakoConversationDays(now: number) {
  const day = 86400000, offset = 8 * 3600000;
  const midnight = Math.floor((now + offset) / day) * day - offset;
  return Array.from({ length: 7 }, (_, i) => ({
    from: new Date(midnight - (6 - i) * day).toISOString(),
    to: new Date(midnight - (5 - i) * day).toISOString(),
  }));
}

export function sonakoMoodPercent(activeDays: number) {
  return 65 + 5 * Math.min(7, Math.max(0, Math.floor(activeDays)));
}