import { queryOptions } from '@tanstack/react-query';
import { readSpot } from './spots.functions';
export const spotQuery=(id:string)=>queryOptions({queryKey:['spot',id],queryFn:()=>readSpot({data:{id}}),refetchInterval:15000});
