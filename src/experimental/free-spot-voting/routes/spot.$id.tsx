import {createFileRoute} from '@tanstack/react-router';
import {useEffect,useState} from 'react';
import {SpotView,ShareDialog} from '@/components/spot-view';
import {spotQuery} from '@/lib/spot-query';
import {pageHead} from '@/lib/page-head';
export const Route=createFileRoute('/spot/$id')({validateSearch:(search:Record<string,unknown>):{share?:boolean}=>search['share']===true||search['share']==='true'?{share:true}:{},head:()=>pageHead('Dein Free Spot','Entdecke Talente, bewirb dich und entscheide, wer auf die Bühne kommt.'),loader:({context,params})=>context.queryClient.ensureQueryData(spotQuery(params.id)),component:SpotPage});
function SpotPage(){const {id}=Route.useParams();const search=Route.useSearch();const [open,setOpen]=useState(false);useEffect(()=>{if(search.share)setOpen(true)},[search.share]);return <><SpotView id={id}/><ShareDialog id={id} open={open} onOpenChange={setOpen}/></>}
