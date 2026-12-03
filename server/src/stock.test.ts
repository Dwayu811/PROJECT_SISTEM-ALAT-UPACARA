import assert from 'node:assert/strict';
import test from 'node:test';
import {
  orderProductQuantitiesForLock,
  stockBalance,
  stockMovementDelta,
} from './stock.js';

test('stock movement deltas preserve the stock ledger rules', () => {
  assert.equal(stockMovementDelta('IN', 8), 8);
  assert.equal(stockMovementDelta('OUT', 3), -3);
  assert.equal(stockMovementDelta('ADJUST', -2), -2);
  assert.throws(() => stockMovementDelta('UNKNOWN', 1), /Unknown stock movement type/);
});

test('stock balance sums incoming, outgoing, and adjustment movements', () => {
  assert.equal(
    stockBalance([
      { type: 'IN', quantity: 10 },
      { type: 'OUT', quantity: 4 },
      { type: 'ADJUST', quantity: -1 },
    ]),
    5,
  );
});

test('product rows are locked in ascending ID order for multi-item sales', () => {
  assert.deepEqual(
    orderProductQuantitiesForLock([[9, 1], [2, 3], [5, 2]]),
    [[2, 3], [5, 2], [9, 1]],
  );
});
