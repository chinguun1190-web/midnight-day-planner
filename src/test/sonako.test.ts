import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const { summary, reaction } = createRequire(import.meta.url)('../../tools/dash/sonako.cjs');
describe('Sonako read-only finance context', () => {
  it('uses this month’s income and received salary minus expenses, not loans', () => {
    expect(summary([{date:'2026-12-01',type:'income',amount:100},{date:'2026-12-02',type:'payroll',amount:200},{date:'2026-12-03',type:'expense',amount:80},{date:'2026-12-03',type:'debt',amount:1000},{date:'2026-11-03',type:'income',amount:999}], '2026-12')).toEqual({income:300,expense:80,balance:220,entries:3});
  });
  it('shows concern for negative recorded cash flow without inventing missing data', () => {
    expect(reaction('',summary([{date:'2026-12-01',type:'expense',amount:100}],'2026-12'))).toBe(2);
    expect(reaction('',summary([],'2026-12'))).toBe(0);
  });
  it('matches conversation reactions and leaves finance records untouched', () => {
    const records=[{date:'2026-12-01',type:'income',amount:10}]; const before=JSON.stringify(records);
    expect(reaction('Мундаг, баяр хүргэе!',summary(records,'2026-12'))).toBe(1);
    expect(reaction('Амттай хооллолоо',null)).toBe(7);
    expect(JSON.stringify(records)).toBe(before);
  });
});
const math = createRequire(import.meta.url)('../../tools/dash/sonako.cjs');
it('shows food at 100% when fed and 50% after 24 hours, never below 50%', () => {
  const fed = '2026-12-31T10:00:00Z', now = Date.parse(fed);
  expect(math.foodPercent(fed, now)).toBe(100);
  expect(math.foodPercent(fed, now + 12 * 3600000)).toBe(75);
  expect(math.foodPercent(fed, now + 24 * 3600000)).toBe(50);
  expect(math.foodPercent(fed, now + 48 * 3600000)).toBe(50);
  expect(math.foodPercent(null, now)).toBe(50);
  expect(math.foodPercent(fed, now - 3600000)).toBe(100);
});
it('opens financial rewards at the exact configured percentage, keeping basics open', () => {
  expect(math.unlocked(0,0)).toBe(true);
  expect(math.unlocked(4.99,5)).toBe(false);
  expect(math.unlocked(5,5)).toBe(true);
  expect(math.unlocked(10,10)).toBe(true);
  expect(math.unlocked(19.99,20)).toBe(false);
  expect(math.unlocked(20,20)).toBe(true);
});
it('permits adjustable ordered thresholds but rejects invalid ones', () => {
  expect(math.validThresholds([5,10,20])).toBe(true);
  expect(math.validThresholds([0,15,30])).toBe(true);
  expect(math.validThresholds([20,10,5])).toBe(false);
  expect(math.validThresholds([-1,5,10])).toBe(false);
  expect(math.validThresholds([5,10,101])).toBe(false);
});
