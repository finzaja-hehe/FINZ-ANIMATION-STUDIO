'use client';
import dynamic from 'next/dynamic';
export default dynamic(()=>import('@/components/Editor'),{ssr:false});
