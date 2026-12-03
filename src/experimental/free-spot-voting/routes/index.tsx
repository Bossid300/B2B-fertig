import {createFileRoute} from '@tanstack/react-router';
import {SpotView} from '@/components/spot-view';
import {spotQuery} from '@/lib/spot-query';
import {DEMO_ID} from '@/lib/spot-rules';
import {pageHead} from '@/lib/page-head';
export const Route=createFileRoute('/')({head:()=>pageHead('Free Spot Voting','Entdecke neue Talente und entscheide, wer im Club Neon auf die Bühne kommt.'),loader:({context})=>context.queryClient.ensureQueryData(spotQuery(DEMO_ID)),component:Index});
function Index(){return <SpotView id={DEMO_ID}/>}
