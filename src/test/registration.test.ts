import { describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { isNewRegistration, registrationNotice } from '@/lib/registration';
import { sendRegistrationNotice } from '@/lib/registration.server';

const notify = vi.hoisted(() => vi.fn().mockResolvedValue({ sent: true, id: 'test' }));
vi.mock('@lovable.dev/email-js', () => ({ notifyOwner: notify }));
const now = Date.parse('2026-12-27T08:30:00Z');
const user: User = {
  id: 'new-account', aud: 'authenticated', created_at: '2026-12-27T08:29:00Z',
  email: 'registration@example.com', app_metadata: { provider: 'google' },
  user_metadata: { full_name: 'Test Name', password: 'never-send', finance: 'private' },
  identities: [{ id: 'identity', identity_id: 'identity', user_id: 'new-account', provider: 'google' }],
};
describe('New registration owner notifications', () => {
  it('includes only name, email, method and registration status/time', () => {
    const notice = registrationNotice(user);
    expect(notice.text).toContain('Test Name');
    expect(notice.text).toContain('registration@example.com');
    expect(notice.text).toContain('Google');
    expect(notice.text).not.toContain('never-send');
    expect(notice.text).not.toContain('private');
  });
  it('does not alert for existing accounts at login', () => {
    expect(isNewRegistration({ ...user, created_at: '2026-12-01T00:00:00Z' }, now)).toBe(false);
    expect(isNewRegistration(user, now)).toBe(true);
  });
  it('does not notify for fake duplicate signup users or future dates', () => {
    expect(isNewRegistration({ ...user, identities: [] }, now)).toBe(false);
    expect(isNewRegistration({ ...user, created_at: '2026-12-27T09:00:00Z' }, now)).toBe(false);
  });
  it('uses the same event key for signup and subsequent login', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    await sendRegistrationNotice(user);
    await sendRegistrationNotice(user);
    expect(notify).toHaveBeenCalledTimes(2);
    expect(notify.mock.calls.map(call => call[1].idempotencyKey)).toEqual(['registration-new-account', 'registration-new-account']);
    vi.restoreAllMocks();
  });
});