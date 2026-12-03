import {describe,it,expect} from 'vitest';
import {percentage,effectivePhase,descriptionLimit,pitchLimit} from '@/lib/spot-rules';
describe('Free Spot Regeln',()=>{
 it('berechnet den prozentualen Anteil aus den Gesamtstimmen',()=>expect(percentage(186,500)).toBe(37.2));
 it('zeigt bei null Stimmen null Prozent',()=>expect(percentage(0,0)).toBe(0));
 it('begrenzt Kurzbeschreibungen auf 120 Zeichen',()=>expect(descriptionLimit).toBe(120));
 it('begrenzt Talent-Pitches auf 150 Zeichen',()=>expect(pitchLimit).toBe(150));
 const spot={status:'application_open',is_demo:false,application_ends_at:'2026-11-21T12:00:00Z',voting_ends_at:'2026-11-23T12:00:00Z'};
 it('öffnet das Voting zur Bewerbungsfrist',()=>expect(effectivePhase(spot,Date.parse('2026-11-21T12:00:00Z'))).toBe('voting_live'));
 it('beendet das Voting zur Votingfrist',()=>expect(effectivePhase(spot,Date.parse('2026-11-23T12:00:00Z'))).toBe('finished'));
 it('hält manuelle Demo-Phasen unabhängig von Fristen',()=>expect(effectivePhase({...spot,is_demo:true},Date.parse('2026-12-01T00:00:00Z'))).toBe('application_open'));
});
