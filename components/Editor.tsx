'use client';
import {useEffect,useRef,useState} from 'react';
import Viewport from './Viewport';
import Timeline from './Timeline';
import AIPanel from './AIPanel';
import {Obj,Pose,Project,blank,db,make,pose,setKey,uid} from '@/lib/project';
function download(blob:Blob,name:string){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
export default function Editor(){
  const [project,setProject]=useState<Project>(blank),[list,setList]=useState<Project[]>([]),[ready,setReady]=useState(false);
  const [sel,setSel]=useState(''),[mode,setMode]=useState<'translate'|'rotate'|'scale'>('translate');
  const [frame,setFrame]=useState(0),[playing,setPlaying]=useState(false),[ai,setAi]=useState(false),[status,setStatus]=useState('');
  const canvas=useRef<HTMLCanvasElement>(null),rec=useRef<MediaRecorder|null>(null);
  const obj=project.objects.find(o=>o.id===sel),end=Math.round(project.fps*project.duration);
  const set=(x:Partial<Project>)=>setProject(p=>({...p,...x}));
  const edit=(id:string,fn:(o:Obj)=>Obj)=>setProject(p=>({...p,objects:p.objects.map(o=>o.id===id?fn(o):o)}));
  const save=(p:Project)=>db.put(p).then(()=>db.all()).then(a=>{setList(a);setStatus('Tersimpan')}).catch(()=>setStatus('Gagal menyimpan, ekspor JSON'));
  const open=(p:Project)=>{setPlaying(false);setSel('');setFrame(0);setProject(p)};
  useEffect(()=>{db.all().then(a=>{setList(a);const last=a.find(p=>p.id===localStorage.getItem('finz'));if(last)setProject(last)}).catch(()=>setStatus('IndexedDB tidak tersedia')).finally(()=>setReady(true))},[]);
  useEffect(()=>{if(!ready)return;localStorage.setItem('finz',project.id);const t=setTimeout(()=>save(project),600);return()=>clearTimeout(t)},[project,ready]);
  useEffect(()=>{
    if(!playing)return;
    let id=0;const start=performance.now(),from=frame>=end?0:frame;
    const tick=(now:number)=>{
      let f=from+Math.floor(Math.max(0,now-start)/1000*project.fps);
      if(rec.current&&f>=end){setFrame(end);setPlaying(false);rec.current.stop();rec.current=null;return}
      setFrame(f%(end+1));id=requestAnimationFrame(tick)};
    id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id);
  },[playing,project.fps,end]);
  function move(id:string,q:Pose){edit(id,o=>o.keys.length?{...o,keys:setKey(o.keys,{...q,f:frame})}:{...o,...q})}
  function add(type:Obj['type'],data?:string,name?:string){
    let n=1;while(project.objects.some(o=>o.name===`${type} ${n}`))n++;
    const o={...make(type,name??`${type} ${n}`),data};if(data)o.p=[0,0,0];
    set({objects:[...project.objects,o]});setSel(o.id);
  }
  function importModel(file?:File){if(!file)return;const r=new FileReader();r.onload=()=>add('model',r.result as string,file.name);r.readAsDataURL(file)}
  function video(){
    const type=['video/webm','video/mp4'].find(t=>window.MediaRecorder?.isTypeSupported(t));
    if(!type||!canvas.current){setStatus('Browser ini tidak bisa merekam video');return}
    const m=new MediaRecorder(canvas.current.captureStream(project.fps),{mimeType:type}),parts:Blob[]=[];
    m.ondataavailable=e=>parts.push(e.data);
    m.onstop=()=>download(new Blob(parts,{type}),`${project.name}.${type.split('/')[1]}`);
    setSel('');setFrame(0);setPlaying(false);rec.current=m;
    setTimeout(()=>{m.start();setPlaying(true)},200);
  }
  return <div className="min-h-dvh lg:h-dvh flex flex-col">
    <header className="panel flex gap-2 overflow-x-auto items-center shrink-0">
      <b className="whitespace-nowrap">FINZ Studio</b>
      <input aria-label="Nama proyek" className="w-36" value={project.name} onChange={e=>set({name:e.target.value})}/>
      <select aria-label="Buka proyek" value="" onChange={e=>{const p=list.find(x=>x.id===e.target.value);if(p){save(project);open(p)}}}><option value="">Buka…</option>{list.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <button onClick={()=>{save(project);open(blank())}}>Baru</button>
      <button onClick={()=>save(project)}>Simpan</button>
      <button onClick={()=>{if(confirm('Hapus proyek ini?'))db.del(project.id).then(db.all).then(a=>{setList(a);open(blank())})}}>Hapus</button>
      <button onClick={()=>download(new Blob([JSON.stringify(project)],{type:'application/json'}),project.name+'.json')}>Ekspor JSON</button>
      <button disabled={playing} onClick={video}>Ekspor video</button>
      <button className={ai?'on':''} onClick={()=>setAi(!ai)}>AI</button>
      <span role="status" className="whitespace-nowrap">{status}</span>
    </header>
    <div className="flex-1 flex flex-col lg:flex-row min-h-0">
      <nav className="panel flex lg:flex-col gap-2 overflow-auto">
        {(['cube','sphere','cylinder','plane'] as const).map((t,i)=><button key={t} onClick={()=>add(t)}>+ {['Kubus','Bola','Silinder','Bidang'][i]}</button>)}
        <label className="btn whitespace-nowrap">Impor GLB<input type="file" accept=".glb,.gltf" hidden onChange={e=>{importModel(e.target.files?.[0]);e.target.value=''}}/></label>
        {(['translate','rotate','scale'] as const).map((m,i)=><button key={m} className={mode===m?'on':''} onClick={()=>setMode(m)}>{['Geser','Putar','Skala'][i]}</button>)}
      </nav>
      <main className="relative h-[55dvh] lg:h-auto lg:flex-1"><Viewport objects={project.objects} frame={frame} light={project.light} sel={sel} mode={mode} onSelect={setSel} onMove={move} canvas={c=>canvas.current=c}/></main>
      <aside className="panel lg:w-72 overflow-y-auto space-y-3">
        {ai&&<AIPanel project={project} update={setProject}/>}
        <label className="block">Cahaya <input type="range" min="0" max="6" step=".1" value={project.light} onChange={e=>set({light:+e.target.value})}/></label>
        <div className="flex flex-wrap gap-1">{project.objects.map(o=><button key={o.id} className={o.id===sel?'on':''} onClick={()=>setSel(o.id)}>{o.name}</button>)}</div>
        {!obj?<p>Tambahkan atau ketuk objek untuk mengeditnya.</p>:<div className="space-y-2">
          {obj.type!=='model'&&<><label className="block">Warna <input type="color" value={obj.color} onChange={e=>edit(sel,o=>({...o,color:e.target.value}))}/></label>
          {(['metalness','roughness'] as const).map((k,i)=><label key={k} className="block">{['Logam','Kasar'][i]} <input type="range" min="0" max="1" step=".05" value={obj[k]} onChange={e=>edit(sel,o=>({...o,[k]:+e.target.value}))}/></label>)}</>}
          <button onClick={()=>{set({objects:[...project.objects,{...obj,id:uid(),name:obj.name+' salinan'}]})}}>Duplikat</button>{' '}
          <button onClick={()=>{set({objects:project.objects.filter(o=>o.id!==sel)});setSel('')}}>Hapus objek</button>
        </div>}
      </aside>
    </div>
    <Timeline project={project} sel={obj} frame={frame} playing={playing} set={set} seek={f=>{setPlaying(false);setFrame(f)}} toggle={()=>setPlaying(!playing)}
      addKey={()=>edit(sel,o=>({...o,keys:setKey(o.keys,{...pose(o,frame),f:frame})}))}
      delKey={()=>edit(sel,o=>({...o,...pose(o,frame),keys:o.keys.filter(k=>k.f!==frame)}))}/>
  </div>;
}
