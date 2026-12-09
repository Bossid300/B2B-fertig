import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { getPortfolioVisibleProfile } from './portfolioVisibility.js';

test('portfolio excludes private entries without changing the owner profile', () => {
  const profile = {
    id: 'GIGS-1',
    skills: ['Privat', 'Öffentlich', 'Standard'],
    skills_visibility: [false, true],
    certificates: ['Privat', 'Öffentlich'],
    certificate_visibility: [false, true],
    equipment: [{ item: 'Privat', visible: false }, { item: 'Öffentlich' }],
  };
  const result = getPortfolioVisibleProfile(profile);

  deepStrictEqual(result, {
    id: 'GIGS-1',
    skills: ['Öffentlich', 'Standard'],
    certificates: ['Öffentlich'],
    equipment: [{ item: 'Öffentlich' }],
  });
  deepStrictEqual(profile.skills, ['Privat', 'Öffentlich', 'Standard']);
  deepStrictEqual(getPortfolioVisibleProfile(result), result);
});

test('portfolio hides whole sections even when their entries are public', () => {
  const result = getPortfolioVisibleProfile({
    show_skills: false,
    show_certificates: false,
    show_equipment: false,
    skills: ['Skill'],
    certificates: ['Nachweis'],
    equipment: [{ item: 'Equipment', visible: true }],
  });

  deepStrictEqual(result.skills, []);
  deepStrictEqual(result.certificates, []);
  deepStrictEqual(result.equipment, []);
});
