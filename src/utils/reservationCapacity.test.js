import { test } from 'node:test';
import { strictEqual } from 'node:assert/strict';
import { hasReservationCapacity, isValidReservationCapacity } from './reservationCapacity.js';

test('capacity accepts a blank or positive whole number within the database range', () => {
  for (const value of ['', null, '1', '4294967295']) strictEqual(isValidReservationCapacity(value), true);
  for (const value of ['0', '-1', '1.5', '4294967296', 'abc']) strictEqual(isValidReservationCapacity(value), false);
  strictEqual(hasReservationCapacity(''), false);
  strictEqual(hasReservationCapacity('12'), true);
});
