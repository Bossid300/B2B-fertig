import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
export const readSpot = createServerFn({method:'GET'}).inputValidator(z.object({id:z.string().uuid()})).handler(async({data})=>{
 const key=process.env['SUPABASE_PUBLISHABLE_KEY']; const url=process.env['SUPABASE_URL'];
 if(!key||!url) throw new Error('Cloud ist nicht erreichbar');
 const db=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const headers=new Headers(init?.headers);if(key.startsWith('sb_')&&headers.get('Authorization')===`Bearer ${key}`)headers.delete('Authorization');headers.set('apikey',key);return fetch(input,{...init,headers});}}});
 const [s,c]=await Promise.all([db.from('spots').select('*').eq('id',data.id).single(),db.from('candidates').select('*').eq('spot_id',data.id).order('created_at')]);
 if(s.error||c.error)throw new Error('Dieser Free Spot konnte nicht geladen werden.');
 return {spot:s.data,candidates:c.data};
});
