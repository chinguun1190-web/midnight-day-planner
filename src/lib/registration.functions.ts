import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const registerAccount = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ email: z.string().trim().email().max(254), password: z.string().min(8).max(256), name: z.string().trim().max(100), trap: z.string().max(200).default('') }))
  .handler(async ({ data }) => {
    const { createClient } = await import('@supabase/supabase-js');
    const { getRequestHeader } = await import('@tanstack/react-start/server');
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY'];
    const url = process.env['SUPABASE_URL'];
    if (!key || !url) return { error: 'Бүртгүүлэх үйлчилгээ түр боломжгүй байна.', session: null, confirm: false };
    const allowed = new Set(['http://localhost:8080', 'https://mpfinance.app', 'https://www.mpfinance.app', 'https://midnight-day-planner.lovable.app', 'https://id-preview--9b68fbea-a855-41ed-84ed-66924fb16028.lovable.app']);
    const origin = getRequestHeader('origin') ?? '';
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      } },
    });
    const { data: result, error } = await client.auth.signUp({ email: data.email, password: data.password,
      options: { emailRedirectTo: allowed.has(origin) ? origin : 'https://mpfinance.app', data: { display_name: data.name } } });
    if (error) return { error: error.message, session: null, confirm: false };
    // Fake duplicate-signup users have no identities; they must not email the owner.
    if (result.user && !data.trap) {
      const { sendRegistrationNotice } = await import('./registration.server');
      await sendRegistrationNotice(result.user);
    }
    return { error: null, confirm: !result.session, session: result.session ? { access_token: result.session.access_token, refresh_token: result.session.refresh_token } : null };
  });

export const notifyNewAccount = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.auth.getUser();
    if (error || !data.user || data.user.id !== context.userId) throw new Error('Нэвтрэх шаардлагатай.');
    const { sendRegistrationNotice } = await import('./registration.server');
    const result = await sendRegistrationNotice(data.user);
    return { sent: result.sent };
  });
