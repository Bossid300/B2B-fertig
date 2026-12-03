import {beforeAll,describe,expect,it} from 'vitest';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/integrations/supabase/types';
const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
describe.skipIf(!url||!key)('Persistente Voting-Regeln',()=>{
 let db:SupabaseClient<Database>;let spotId='';let candidateId='';const manager=crypto.randomUUID();const voter=crypto.randomUUID();
 beforeAll(async()=>{
  if(!url||!key)throw new Error('Cloud-Verbindung fehlt');
  db=createClient<Database>(url,key,{auth:{persistSession:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
  const start=Date.now();
  const s=await db.rpc('create_free_spot',{p_key:manager,p_data:{title:'Voting-Regeltest',venue_name:'Test Venue',event_date:'2028-12-12',start_time:'20:00',genre:'Indie',capacity:120,description:'Automatisierter Regeltest',application_ends_at:new Date(start+86400000).toISOString(),voting_ends_at:new Date(start+864000000).toISOString()}});
  if(s.error||!s.data)throw new Error(s.error?.message||'Spot fehlt');spotId=s.data;
  const c=await db.rpc('apply_to_spot',{p_spot:spotId,p_name:'Regeltest Talent',p_image:'https://example.com/photo.jpg',p_genre:'Indie',p_pitch:'Ein Talent für den Regeltest.'});
  if(c.error||!c.data)throw new Error(c.error?.message||'Talent fehlt');candidateId=c.data;
 },20000);
 it('verbietet Votes während der Bewerbungsphase',async()=>{
  const r=await db.rpc('cast_spot_vote',{p_spot:spotId,p_candidate:candidateId,p_voter:voter});expect(r.error?.message).toContain('nicht live');
 });
 it('verbietet Phasenwechsel ohne die Venue-Kennung',async()=>{
  const r=await db.rpc('set_spot_phase',{p_spot:spotId,p_phase:'voting_live',p_key:crypto.randomUUID()});expect(r.error?.message).toContain('Keine Berechtigung');
 });
 it('lässt genau eine Stimme pro voter_key und Spot zu',async()=>{
  const phase=await db.rpc('set_spot_phase',{p_spot:spotId,p_phase:'voting_live',p_key:manager});expect(phase.error).toBeNull();
  const first=await db.rpc('cast_spot_vote',{p_spot:spotId,p_candidate:candidateId,p_voter:voter});expect(first.error).toBeNull();
  const second=await db.rpc('cast_spot_vote',{p_spot:spotId,p_candidate:candidateId,p_voter:voter});expect(second.error?.message).toContain('bereits abgestimmt');
  const count=await db.from('candidates').select('votes_count').eq('id',candidateId).single();expect(count.data?.votes_count).toBe(1);
 });
 it('verbietet Bewerbungen während des Live-Votings',async()=>{
  const r=await db.rpc('apply_to_spot',{p_spot:spotId,p_name:'Zu spät',p_image:'https://example.com/photo.jpg',p_genre:'Indie',p_pitch:'Test'});expect(r.error?.message).toContain('geschlossen');
 });
 it('verbietet Votes nach dem Ergebnis',async()=>{
  const phase=await db.rpc('set_spot_phase',{p_spot:spotId,p_phase:'finished',p_key:manager});expect(phase.error).toBeNull();
  const r=await db.rpc('cast_spot_vote',{p_spot:spotId,p_candidate:candidateId,p_voter:crypto.randomUUID()});expect(r.error?.message).toContain('nicht live');
 });
});
