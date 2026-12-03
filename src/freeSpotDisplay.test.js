import { test } from 'node:test';
import { strictEqual } from 'node:assert';
import { budgetInputStep, formatFreeSpotBudget, formatFreeSpotTime, freeSpotMapUrl } from './freeSpotDisplay.js';

test('requires whole euro amounts while preserving unchanged legacy decimals', () => {
  strictEqual(budgetInputStep('', null), '1');
  strictEqual(budgetInputStep('25.50', null), '1');
  strictEqual(budgetInputStep('25.50', '25.50'), 'any');
  strictEqual(budgetInputStep('25.75', '25.50'), '1');
  strictEqual(budgetInputStep('25', '25.50'), '1');
  strictEqual(budgetInputStep('25.00', '25.00'), '1');
});

test('formats times without seconds, including incomplete legacy times', () => {
  strictEqual(formatFreeSpotTime('10:00:00', '02:00:00'), '10:00 - 02:00 Uhr');
  strictEqual(formatFreeSpotTime(null, '02:00:00'), '02:00 Uhr');
  strictEqual(formatFreeSpotTime(null, null), '');
});

test('formats optional budgets and preserves zero amounts', () => {
  strictEqual(formatFreeSpotBudget({}), '');
  strictEqual(formatFreeSpotBudget({ budget_type: 'free' }), 'Kostenlos');
  strictEqual(formatFreeSpotBudget({ budget_type: 'fixed', budget_min: '0.00' }), '0,00 €');
  strictEqual(formatFreeSpotBudget({ budget_type: 'range', budget_min: '100', budget_max: '250' }), '100,00 € - 250,00 €');
  strictEqual(formatFreeSpotBudget({ budget_type: 'range', budget_max: '250' }), 'Bis 250,00 €');
});

test('builds a map link only for valid coordinates, including zero', () => {
  strictEqual(freeSpotMapUrl(null, 12), '');
  strictEqual(freeSpotMapUrl('', 12), '');
  strictEqual(freeSpotMapUrl(91, 12), '');
  strictEqual(freeSpotMapUrl('0', '12.500000'), 'https://www.google.com/maps?q=0,12.500000');
});
