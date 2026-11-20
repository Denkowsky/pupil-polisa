import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate } from '../src/lib/calculator.ts';

const premium = { min: 70, max: 160 };
const ivdd = { name: 'Dyskopatia', avgTreatmentCostPLN: { min: 7000, max: 15000 }, costBasis: 'one-off', coveredUsually: true } as const;
const boas = { name: 'BOAS', avgTreatmentCostPLN: { min: 3000, max: 7500 }, costBasis: 'one-off', coveredUsually: false } as const;

test('dorosły, rozszerzony: zwrot 80% kosztu w limicie', () => {
  const r = calculate({ premiumRangePLN: premium, condition: ivdd, age: 'adult', cover: 'extended' });
  assert.equal(r.monthlyPremium, 160);
  assert.equal(r.annualPremium, 1920);
  assert.equal(r.treatmentCost, 11000);
  assert.equal(r.refund, 8800);
  assert.equal(r.ownShare, 2200);
  assert.equal(r.aboveLimit, 0);
  assert.equal(r.netSavings, 6880);
  assert.equal(r.outOfPocketWithPolicy, 1920 + 2200);
});

test('podstawowy: zwrot ucięty limitem 5000 zł, nadwyżka liczona osobno', () => {
  const r = calculate({ premiumRangePLN: premium, condition: ivdd, age: 'adult', cover: 'basic' });
  assert.equal(r.refund, 5000);
  assert.equal(r.aboveLimit, 3800);
  assert.equal(r.ownShare + r.aboveLimit + r.refund, r.treatmentCost);
});

test('podstawowy: schorzenie zwykle wyłączone = brak zwrotu', () => {
  const r = calculate({ premiumRangePLN: premium, condition: boas, age: 'young', cover: 'basic' });
  assert.equal(r.covered, false);
  assert.equal(r.refund, 0);
  assert.equal(r.outOfPocketWithPolicy, r.annualPremium + r.treatmentCost);
  assert.equal(r.monthlyPremium, 60);
});

test('senior: składka ×1,5', () => {
  const r = calculate({ premiumRangePLN: premium, condition: ivdd, age: 'senior', cover: 'basic' });
  assert.equal(r.monthlyPremium, 105);
});
