import { notifyOwner } from '@lovable.dev/email-js';
import type { User } from '@supabase/supabase-js';
import { isNewRegistration, registrationNotice } from './registration';

export async function sendRegistrationNotice(user: User) {
  if (!isNewRegistration(user)) return { sent: false as const, reason: 'not_new_registration' };
  return notifyOwner(registrationNotice(user), {
    apiKey: process.env['LOVABLE_API_KEY'],
    idempotencyKey: `registration-${user.id}`,
  });
}
