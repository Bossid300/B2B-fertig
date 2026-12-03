import {createFileRoute} from '@tanstack/react-router';
import {CreateSpotForm} from '@/components/create-spot-form';
import {pageHead} from '@/lib/page-head';
export const Route=createFileRoute('/create-spot')({head:()=>pageHead('Free Spot erstellen','Veröffentliche den nächsten Free Spot deiner Venue und lass die Community entscheiden.'),component:CreateSpotForm});
