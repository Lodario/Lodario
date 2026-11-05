'use client';
import {useEffect} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
export function LoginEntry(){const router=useRouter();const params=useSearchParams();useEffect(()=>{router.replace(params.get('mode')==='signup'?'/player-signup':'/sign-in');},[router,params]);return null;}
