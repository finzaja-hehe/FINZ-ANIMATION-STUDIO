import {useState} from 'react';
import {Obj,Project} from '@/lib/project';
type Props={project:Project;sel?:Obj;frame:number;playing:boolean;seek:(f:number)=>void;toggle:()=>void;addKey:()=>void;delKey:()=>void;set:(p:Partial<Project>)=>void};
export default function Timeline({project:p,sel,frame,playing,seek,toggle,addKey,delKey,set}:Props){
  const [zoom,setZoom]=useState(1),end=Math.round(p.fps*p.duration);
  const num=(label:string,k:'fps'|'duration',max:number)=><label>{label} <input type="number" className="w-16" value={p[k]} onChange={e=>set({[k]:Math.min(max,Math.max(1,+e.target.value||1))})}/></label>;
  return <div className="panel space-y-2">
    <div className="flex flex-wrap gap-2 items-center">
      <button onClick={toggle}>{playing?'Jeda':'Putar'}</button>
      <button disabled={!sel} onClick={addKey}>+ Keyframe</button>
      <button disabled={!sel?.keys.some(k=>k.f===frame)} onClick={delKey}>Hapus keyframe</button>
      <span>Frame {frame}/{end}</span>{num('FPS','fps',60)}{num('Detik','duration',120)}
      <label>Zoom <input type="range" min="1" max="8" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    </div>
    <div className="overflow-x-auto"><div style={{width:`${zoom*100}%`}}>
      <input type="range" className="w-full !p-0" min={0} max={end} value={frame} onChange={e=>seek(+e.target.value)}/>
      <div className="relative h-5 mx-2">{sel?.keys.filter(k=>k.f<=end).map(k=><button key={k.f} aria-label={`Keyframe ${k.f}`} onClick={()=>seek(k.f)} className="on absolute w-3 h-3 !p-0 rotate-45 -translate-x-1/2" style={{left:`${k.f/end*100}%`}}/>)}</div>
    </div></div>
  </div>;
}
