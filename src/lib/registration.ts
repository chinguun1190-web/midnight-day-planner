import type { User } from '@supabase/supabase-js';

// Existing accounts never generate a signup alert on their next login.
export const REGISTRATION_ALERTS_SINCE = Date.parse('2026-12-27T08:19:00Z');
export function isNewRegistration(user: User, now = Date.now()): boolean {
  const created = Date.parse(user.created_at);
  return Boolean(user.email && user.identities?.length && created >= REGISTRATION_ALERTS_SINCE && created <= now && now - created <= 10 * 60 * 1000);
}
export function registrationNotice(user: User) {
  const name = String(user.user_metadata['full_name'] ?? user.user_metadata['name'] ?? user.user_metadata['display_name'] ?? '').replace(/[\r\n]/g, ' ').slice(0, 100);
  const provider = user.app_metadata['provider'] === 'google' ? 'Google' : 'Имэйл';
  return {
    subject: 'MPFinance — шинэ хэрэглэгч бүртгүүллээ',
    text: `Нэр: ${name || 'Оруулаагүй'}\nИмэйл: ${user.email ?? 'Оруулаагүй'}\nБүртгэлийн арга: ${provider}\nБүртгүүлсэн цаг (Улаанбаатар): ${new Date(user.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Ulaanbaatar' })}\nИмэйл баталгаажсан: ${user.email_confirmed_at ? 'Тийм' : 'Хүлээгдэж байна'}`,
  };
}
