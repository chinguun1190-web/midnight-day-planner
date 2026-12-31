import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const sonakoAction = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ action: z.enum(['get', 'equip', 'feed', 'chat', 'thresholds']), thresholds: z.tuple([z.number().int().min(0).max(100),z.number().int().min(0).max(100),z.number().int().min(0).max(100)]).refine(v => v[0] <= v[1] && v[1] <= v[2]).optional(), outfit: z.enum(['home','cozy','work','glamour','winter','hoodie','pajama','sport']).optional() }).strict())
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const db = context.supabase;
    const found = await db.from('sonako_states').select('outfit,fed_at,thread_id,thresholds').eq('user_id', context.userId).maybeSingle();
    if (found.error) throw new Error('Sonako-ийн мэдээллийг уншиж чадсангүй.');
    let state = found.data ?? { outfit: 'home', fed_at: null, thread_id: null, thresholds: [5,10,20] };
    if (data.action !== 'get') {
      let threadId = state.thread_id;
      if (data.action === 'chat' && !threadId) {
        const thread = await db.from('ai_threads').insert({ user_id: context.userId, title: 'Sonako · Хамтдаа ярилцъя' }).select('id').single();
        if (thread.error || !thread.data) throw new Error('Яриаг эхлүүлж чадсангүй.');
        threadId = thread.data.id;
      }
      if (data.action === 'equip' && !data.outfit) throw new Error('Хувцсаа сонгоно уу.');
      const saved = await db.from('sonako_states').upsert({
        user_id: context.userId,
        ...(found.data ? {} : { outfit: 'home' }),
        ...(data.action === 'equip' ? { outfit: data.outfit! } : {}),
        ...(data.action === 'feed' ? { fed_at: new Date().toISOString() } : {}),
        ...(data.action === 'chat' ? { thread_id: threadId } : {}),
        ...(data.action === 'thresholds' && data.thresholds ? { thresholds: data.thresholds } : {}),
        updated_at: new Date().toISOString(),
      }).select('outfit,fed_at,thread_id,thresholds').single();
      if (saved.error || !saved.data) throw new Error('Sonako-ийн өөрчлөлтийг хадгалж чадсангүй.');
      state = saved.data;
    }
    const messages = state.thread_id && (data.action === 'get' || data.action === 'chat')
      ? await db.from('ai_messages').select('id,role,parts').eq('user_id', context.userId).eq('thread_id', state.thread_id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(40)
      : null;
    if (messages?.error) throw new Error('Ярианы түүхийг уншиж чадсангүй.');
    return { ...state, messages: (messages?.data ?? []).reverse() };
  });
