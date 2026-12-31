import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { ownedSonakoThread, sonakoInput, sonakoConversationDays, sonakoMoodPercent } from './sonako-threads';

export const sonakoAction = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(sonakoInput)
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const db = context.supabase;
    const found = await db.from('sonako_states').select('outfit,fed_at,thread_id,thresholds').eq('user_id', context.userId).maybeSingle();
    if (found.error) throw new Error('Sonako-ийн мэдээллийг уншиж чадсангүй.');
    let state = found.data ?? { outfit: 'home', fed_at: null, thread_id: null, thresholds: [5,10,20] };
    if (data.threadId && ['select', 'chat', 'messages', 'delete'].includes(data.action)) {
      const selected = await db.from('ai_threads').select('id,user_id').eq('id', data.threadId).eq('user_id', context.userId).maybeSingle();
      if (selected.error) throw new Error('Чатыг уншиж чадсангүй.');
      const ownedId = ownedSonakoThread(selected.data, context.userId);
      if (data.action === 'delete') {
        const removed = await db.from('ai_threads').delete().eq('id', ownedId).eq('user_id', context.userId).select('id').maybeSingle();
        if (removed.error) throw new Error('Яриаг устгаж чадсангүй.');
        if (!removed.data) throw new Error('Чат олдсонгүй.');
        const refreshed = await db.from('sonako_states').select('outfit,fed_at,thread_id,thresholds').eq('user_id', context.userId).maybeSingle();
        if (refreshed.error) throw new Error('Яриаг устгасан боловч жагсаалтыг шинэчилж чадсангүй. Дахин нээнэ үү.');
        state = refreshed.data ?? { ...state, thread_id: null };
      } else state = { ...state, thread_id: ownedId };
    }
    if (!['get', 'threads', 'messages', 'delete'].includes(data.action)) {
      let threadId = state.thread_id;
      if (data.action === 'new' || (data.action === 'chat' && !threadId)) {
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
        ...(['chat', 'new', 'select'].includes(data.action) ? { thread_id: threadId } : {}),
        ...(data.action === 'thresholds' && data.thresholds ? { thresholds: data.thresholds } : {}),
        updated_at: new Date().toISOString(),
      }).select('outfit,fed_at,thread_id,thresholds').single();
      if (saved.error || !saved.data) throw new Error('Sonako-ийн өөрчлөлтийг хадгалж чадсангүй.');
      state = saved.data;
    }
    const messageOffset = data.action === 'messages' ? (data.offset ?? 0) : 0;
    const messages = state.thread_id && ['get', 'chat', 'new', 'select', 'messages', 'delete'].includes(data.action)
      ? await db.from('ai_messages').select('id,role,parts').eq('user_id', context.userId).eq('thread_id', state.thread_id).order('created_at', { ascending: false }).order('id', { ascending: false }).range(messageOffset, messageOffset + 40)
      : null;
    if (messages?.error) throw new Error('Ярианы түүхийг уншиж чадсангүй.');
    const offset = data.action === 'threads' ? (data.offset ?? 0) : 0;
    const threads = await db.from('ai_threads').select('id,title,updated_at').eq('user_id', context.userId)
      .order('updated_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + 30);
    if (threads.error) throw new Error('Яриануудыг уншиж чадсангүй.');
    const days = sonakoConversationDays(Date.now());
    let activeDays = 0;
    for (let i = 0; i < days.length; i += 3) {
      const activity = await Promise.all(days.slice(i, i + 3).map(day => db.from('ai_messages').select('id')
        .eq('user_id', context.userId).eq('role', 'user').gte('created_at', day.from).lt('created_at', day.to).limit(1)));
      for (const result of activity) {
        if (result.error) throw new Error('Ярианы идэвхийг уншиж чадсангүй.');
        if (result.data?.length) activeDays++;
      }
    }
    return { ...state, messages: (messages?.data ?? []).slice(0, 40).reverse(),
      hasOlderMessages: (messages?.data?.length ?? 0) > 40,
      threads: (threads.data ?? []).slice(0, 30), hasMoreThreads: (threads.data?.length ?? 0) > 30,
      moodPercent: sonakoMoodPercent(activeDays), activeDays };
  });
