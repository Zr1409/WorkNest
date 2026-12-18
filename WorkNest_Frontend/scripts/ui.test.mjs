import test from 'node:test';
import assert from 'node:assert/strict';
import { filterLedger, NO_FILTER, isValidTopUp, MAX_TOPUP } from '../src/lib/walletLedger.ts';
import { notificationTarget } from '../src/lib/notificationTarget.ts';
import { rememberReturnTo, takeReturnTo } from '../src/lib/returnTo.ts';

test('reject external, malformed or ambiguous notice links', () => {
  for (const link of ['https://example.org', '//example.org', ' //example.org', 'a\\b', 'http:\n//example.org', null]) {
    assert.equal(notificationTarget(link), null);
  }
});

test('route legacy notifications according to current role', () => {
  globalThis.localStorage = { getItem: () => JSON.stringify({ role: 'CLIENT' }) };
  assert.equal(notificationTarget('jobs/details'), '/client/posted-jobs');
  globalThis.localStorage = { getItem: () => JSON.stringify({ role: 'FREELANCER' }) };
  assert.equal(notificationTarget('/jobs/details'), '/applications');
  assert.equal(notificationTarget('payments'), '/wallet');
});

test('consume only a valid internal return destination once', () => {
  const entries = new Map();
  globalThis.sessionStorage = {
    getItem: key => entries.get(key), removeItem: key => entries.delete(key),
    setItem: (key, value) => entries.set(key, value),
  };
  rememberReturnTo('//example.org');
  assert.equal(takeReturnTo(), '/');
  rememberReturnTo('/jobs?keyword=React');
  assert.equal(takeReturnTo(), '/jobs?keyword=React');
  assert.equal(takeReturnTo(), '/');
});

test('generic topup validation requires whole amounts within bounds', () => {
  for (const invalid of [NaN, Infinity, -1, 9999, 10000.1, MAX_TOPUP + 1]) assert.equal(isValidTopUp(invalid), false);
  assert.ok(isValidTopUp(10000) && isValidTopUp(MAX_TOPUP));
});

test('ledger combines inclusive local dates with method and status without mutating input', () => {
  const row = { paymentMethod: 'MOMO', status: 'SUCCESS', createdAt: '2026-01-01T23:59:59' };
  const input = [{ ...row, status: 'PENDING' }, row, { ...row, paymentMethod: 'VNPAY' }];
  const result = filterLedger(input, { ...NO_FILTER, method: 'MOMO', status: 'SUCCESS', from: '2026-01-01', to: '2026-01-01' });
  assert.deepEqual(result, [row]);
  assert.equal(input.length, 3);
});
