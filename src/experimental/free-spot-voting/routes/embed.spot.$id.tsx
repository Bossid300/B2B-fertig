import {createFileRoute} from '@tanstack/react-router';
import {SpotView} from '@/components/spot-view';
import {spotQuery} from '@/lib/spot-query';
import {pageHead} from '@/lib/page-head';
export const Route=createFileRoute('/embed/spot/$id')({head:()=>pageHead('Free Spot Voting – Einbettung','Das eingebettete GigsDA Free Spot Voting: bewirb dich oder stimme für dein Lieblings-Talent.'),loader:({context,params})=>context.queryClient.ensureQueryData(spotQuery(params.id)),component:EmbedPage});
function EmbedPage(){const {id}=Route.useParams();return <SpotView id={id} embed/>}
