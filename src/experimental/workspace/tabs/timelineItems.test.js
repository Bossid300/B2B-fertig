import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { sortTimelineItems } from './timelineItems.js';

test('sorts timeline items chronologically while retaining stable order for equal or invalid times', () => {
  const late = { id: 'late', time: '20:00' };
  const early = { id: 'early', time: '02:00' };
  const sameTimeFirst = { id: 'same-first', time: '18:30' };
  const sameTimeSecond = { id: 'same-second', time: '18:30' };
  const invalidFirst = { id: 'invalid-first', time: 'unknown' };
  const invalidSecond = { id: 'invalid-second', time: '' };

  deepEqual(
    sortTimelineItems([late, sameTimeFirst, invalidFirst, early, sameTimeSecond, invalidSecond]),
    [early, sameTimeFirst, sameTimeSecond, late, invalidFirst, invalidSecond]
  );
  equal(sortTimelineItems(null).length, 0);
});
