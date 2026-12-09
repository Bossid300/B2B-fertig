import { test } from 'node:test';
import { deepStrictEqual, strictEqual } from 'node:assert';
import { checklistGroups, getChecklist } from './checklistItems.js';

test('old checklist entries are replaced without carrying over their checks', () => {
  const checklist = getChecklist([
    { id: 'location-confirmed', label: 'Location bestätigt', checked: true },
    { id: 'artist-confirmed', label: 'Künstler bestätigt', checked: true },
  ]);
  strictEqual(checklist.some((item) => item.checked), false);
  strictEqual(checklist.some((item) => item.id === 'location-confirmed'), false);
  strictEqual(new Set(checklist.map((item) => item.id)).size, checklist.length);
  strictEqual(checklist.length, checklistGroups.reduce((total, group) => total + group.items.length + 1, 0));
});

test('phase and item checks are stored independently', () => {
  const checklist = getChecklist([
    { id: 'phase-preparation', label: 'Vorbereitungsphase', checked: true },
    { id: 'concept', label: 'Konzept', checked: false },
    { id: 'phase-organization', label: 'Organisationsphase', checked: false },
    { id: 'project-team', label: 'Projektteam', checked: true },
  ]);
  strictEqual(checklist.find((item) => item.id === 'phase-preparation').checked, true);
  strictEqual(checklist.find((item) => item.id === 'concept').checked, false);
  strictEqual(checklist.find((item) => item.id === 'phase-organization').checked, false);
  strictEqual(checklist.find((item) => item.id === 'project-team').checked, true);
});

test('new checklist checks survive reopening while missing entries start unchecked', () => {
  const checklist = getChecklist([
    { id: 'location', label: 'Alter Text', checked: true },
    { id: 'artists', label: 'Künstler', checked: false },
  ]);
  deepStrictEqual(checklist.find((item) => item.id === 'location'), {
    id: 'location', label: 'Location auswählen und fixieren', checked: true,
  });
  strictEqual(checklist.find((item) => item.id === 'artists').checked, false);
  strictEqual(checklist.find((item) => item.id === 'concept').checked, false);
});
