import { test } from 'node:test';
import assert from 'node:assert/strict';
import { annualFromHourly, calc, fedTax, housingMonthly } from './budget';
import { ssFactor, plan } from './wealth';
import { bandOf, loanCost, nextBand, paydownTo, totals, util } from './credit';

const near = (a: number, b: number, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('federal tax applies the 2026 standard deduction and 10% then 12% brackets', () => {
  assert.equal(fedTax(16100, 'single'), 0);
  near(fedTax(16100 + 12400, 'single'), 1240);
  near(fedTax(16100 + 22400, 'single'), 1240 + 1200);
  near(fedTax(24150 + 17700, 'hoh'), 1770);
});

test('take-home is pay minus federal tax and 7.65% payroll tax, and pay is capped at $150,000', () => {
  const r = calc(annualFromHourly(20), 'single', 'studio');
  assert.equal(r.grossYear, 41600);
  near(r.takeHomeMonth, (41600 - fedTax(41600, 'single') - 41600 * 0.0765) / 12);
  near(r.left, r.takeHomeMonth - r.costMonth);
  assert.equal(calc(400000, 'single', 'mit').grossYear, 150000);
});

test('shared two-bedroom is half the HUD two-bedroom rent', () => {
  assert.equal(housingMonthly('single', 'roommate'), 1817 / 2);
  assert.equal(housingMonthly('parent', 'mit'), 22884 / 12);
});

test('Social Security pays 70% at 62, the full benefit at 67 and 124% at 70', () => {
  near(ssFactor(62), 0.7, 1e-9); near(ssFactor(67), 1, 1e-9); near(ssFactor(70), 1.24, 1e-9);
});

test('saving nothing with no growth leaves net worth at starting savings minus debt', () => {
  const out = plan({ household: 'single', housing: 'mit', grossYear: 50000, costMonth: 3500, childMonth: 0, age: 60, yearsWorked: 0, savePct: 0, startSavings: 1000, startDebt: 400, debtApr: 0.025, debtPay: 0, inflation: 0.025, realReturn: 0, realRaise: 0, withdrawal: 0.04 });
  near(out.rows[out.rows.length - 1].net, 600, 0.01);
  assert.equal(out.saveMonth0, 0);
});

test('credit ranges, card use and loan payment', () => {
  assert.equal(bandOf(579).name, 'Poor'); assert.equal(bandOf(580).name, 'Fair'); assert.equal(bandOf(670).name, 'Good');
  assert.equal(bandOf(740).name, 'Very Good'); assert.equal(bandOf(800).name, 'Exceptional');
  assert.equal(nextBand(650)?.lo, 670); assert.equal(nextBand(820), null);
  assert.equal(util(300, 1000), 0.3); assert.ok(Number.isNaN(util(100, 0)));
  const t = totals([{ id: 1, name: 'a', balance: 800, limit: 1000 }, { id: 2, name: 'b', balance: 200, limit: 1000 }]);
  assert.equal(t.util, 0.5); assert.equal(paydownTo(t.balance, t.limit, 0.3), 400); assert.equal(paydownTo(100, 1000, 0.3), 0);
  near(loanCost(15000, 0.07, 60).pmt, 297.02); near(loanCost(12000, 0, 60).pmt, 200);
});

test('adjusted monthly expenses update total, leftover and housing share without changing taxes', () => {
  const baseline = calc(41600, 'single', 'mit');
  const adjusted = calc(41600, 'single', 'mit', { food: 500, housing: 1200 });
  near(adjusted.costMonth, baseline.costMonth - 4159 / 12 - 18213 / 12 + 500 + 1200);
  near(adjusted.left, adjusted.takeHomeMonth - adjusted.costMonth);
  near(adjusted.housingPct, 1200 / adjusted.takeHomeMonth);
  assert.equal(adjusted.fed, baseline.fed);
  assert.equal(adjusted.rows.find(r => r.key === 'food')?.tag, 'A');
  assert.equal(calc(41600, 'single', 'mit', {}).costMonth, baseline.costMonth);
});

test('expense adjustments cannot make negative costs and retirement uses adjusted costs minus adjusted child care', () => {
  const r = calc(50000, 'parent', 'mit', { food: -100, child: 600, housing: 1000 });
  assert.equal(r.rows.find(x => x.key === 'food')?.monthly, 0);
  const out = plan({ household: 'parent', housing: 'mit', grossYear: r.grossYear, costMonth: r.costMonth, childMonth: 600, age: 60, yearsWorked: 0, savePct: 0.1, startSavings: 0, startDebt: 0, debtApr: 0, debtPay: 0, inflation: 0, realReturn: 0, realRaise: 0, withdrawal: 0.04 });
  near(out.spendMonth, r.costMonth - 600);
});
