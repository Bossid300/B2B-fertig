import {createFileRoute} from '@tanstack/react-router';
import {SpotView} from '@/components/spot-view';
import {spotQuery} from '@/lib/spot-query';
import {pageHead} from '@/lib/page-head';
export const Route=createFileRoute('/spot/$id_/event')({head:()=>pageHead('Free Spot Live Event','Alle Details zum bestätigten Free Spot Event und dem Gewinner-Talent.'),loader:({context,params})=>context.queryClient.ensureQueryData(spotQuery(params.id)),component:EventPage});
function EventPage(){const {id}=Route.useParams();return <SpotView id={id} event/>}
