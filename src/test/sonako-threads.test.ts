import { describe, expect, it } from 'vitest';
import { ownedSonakoThread, sonakoInput, sonakoConversationDays, sonakoMoodPercent } from '../lib/sonako-threads';

describe('Sonako account conversations', () => {
  it('adds 5% per active day to 65%, with a seven-day maximum of 100%', () => {
    expect(sonakoMoodPercent(0)).toBe(65);
    expect(sonakoMoodPercent(1)).toBe(70);
    expect(sonakoMoodPercent(7)).toBe(100);
    expect(sonakoMoodPercent(20)).toBe(100);
  });
  it('counts today and the preceding six days using Ulaanbaatar midnight', () => {
    const days = sonakoConversationDays(Date.parse('2026-12-31T18:00:00Z'));
    expect(days).toHaveLength(7);
    expect(days[0]?.from).toBe('2026-12-25T16:00:00.000Z');
    expect(days[6]).toEqual({ from: '2026-12-31T16:00:00.000Z', to: '2027-01-01T16:00:00.000Z' });
    expect(new Set(days.map(day => day.from)).size).toBe(7);
  });
  it('requires a valid thread id to resume a conversation', () => {
    expect(sonakoInput.safeParse({ action: 'select' }).success).toBe(false);
    expect(sonakoInput.safeParse({ action: 'select', threadId: 'not-an-id' }).success).toBe(false);
    expect(sonakoInput.safeParse({ action: 'select', threadId: 'b7efec49-b439-4e77-9c62-6176f4dc0b9a' }).success).toBe(true);
    expect(sonakoInput.safeParse({ action: 'new' }).success).toBe(true);
    expect(sonakoInput.safeParse({ action: 'chat', threadId: 'b7efec49-b439-4e77-9c62-6176f4dc0b9a' }).success).toBe(true);
  });
  it('resumes only the signed-in owner’s thread', () => {
    expect(ownedSonakoThread({ id: 'saved-chat', user_id: 'owner' }, 'owner')).toBe('saved-chat');
    expect(() => ownedSonakoThread({ id: 'private-chat', user_id: 'other' }, 'owner')).toThrow('Чат олдсонгүй.');
    expect(() => ownedSonakoThread(null, 'owner')).toThrow('Чат олдсонгүй.');
  });
  it('requires an explicit valid conversation id for deletion', () => {
    expect(sonakoInput.safeParse({ action: 'delete' }).success).toBe(false);
    expect(sonakoInput.safeParse({ action: 'delete', threadId: 'not-an-id' }).success).toBe(false);
    expect(sonakoInput.safeParse({ action: 'delete', threadId: 'b7efec49-b439-4e77-9c62-6176f4dc0b9a' }).success).toBe(true);
  });
  it('bounds conversation and older-message page requests', () => {
    expect(sonakoInput.safeParse({ action: 'messages', offset: 40 }).success).toBe(true);
    expect(sonakoInput.safeParse({ action: 'threads', offset: -1 }).success).toBe(false);
    expect(sonakoInput.safeParse({ action: 'threads', offset: 0.5 }).success).toBe(false);
  });
});