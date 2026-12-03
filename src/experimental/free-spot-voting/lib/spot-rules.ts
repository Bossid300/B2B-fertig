export const DEMO_ID = '11111111-1111-4111-8111-111111111111';
export type Phase = 'application_open' | 'voting_live' | 'finished';
export const phaseLabels: Record<Phase,string> = { application_open:'Bewerbung offen', voting_live:'Voting Live', finished:'Beendet' };
export function percentage(votes:number,total:number) { return total === 0 ? 0 : votes / total * 100; }
export function effectivePhase(spot: {status:string;is_demo:boolean;application_ends_at:string;voting_ends_at:string}, now=Date.now()):Phase {
 if(spot.is_demo) return spot.status as Phase;
 if(spot.status==='finished'||now>=Date.parse(spot.voting_ends_at)) return 'finished';
 if(spot.status==='voting_live'||now>=Date.parse(spot.application_ends_at)) return 'voting_live';
 return 'application_open';
}
export const descriptionLimit=120;
export const pitchLimit=150;
