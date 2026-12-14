import {useState} from 'react';
import {Msg,Obj,Project,V,make,setKey} from '@/lib/project';
type AI={reply?:string;error?:string;duration?:number;objects?:{name:string;type:Obj['type'];color?:string;keys?:{t:number;p?:V;r?:V;s?:V}[]}[]};
export function apply(p:Project,a:AI):Project{
  const duration=Math.min(120,Math.max(1,a.duration||p.duration)),objects=[...p.objects];
  const vec=(v:unknown,d:V):V=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v as V:d;
  for(const x of a.objects??[]){
    const i=objects.findIndex(o=>o.name===x.name);
    if(i<0&&!['cube','sphere','cylinder','plane'].includes(x.type))continue;
    const o={...(i<0?make(x.type,x.name):objects[i])};
    if(x.color)o.color=x.color;
    if(x.keys?.length)o.keys=x.keys.reduce((ks,k)=>setKey(ks,{f:Math.round((+k.t||0)*p.fps),p:vec(k.p,o.p),r:vec(k.r,o.r),s:vec(k.s,o.s)}),[] as Obj['keys']);
    if(i<0)objects.push(o);else objects[i]=o;
  }
  return{...p,duration,objects};
}
export default function AIPanel({project,update}:{project:Project;update:(fn:(p:Project)=>Project)=>void}){
  const [text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function send(){
    const history:Msg[]=[...project.chat,{role:'user',text}],id=project.id;
    setBusy(true);setError('');
    try{
      const scene={fps:project.fps,duration:project.duration,objects:project.objects.map(({data,...o})=>o)};
      const res=await fetch('/api/gemini',{method:'POST',body:JSON.stringify({history,scene})});
      const a:AI=await res.json();
      if(!res.ok||a.error)throw new Error(a.error||'Permintaan gagal');
      update(p=>p.id!==id?p:{...apply(p,a),chat:[...history,{role:'model',text:a.reply||'Adegan diperbarui.'}]});
      setText('');
    }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  return <div className="flex flex-col gap-2">
    <div className="max-h-64 overflow-y-auto space-y-2">
      {!project.chat.length&&<p>Coba: “Buat animasi bola memantul selama 5 detik.”</p>}
      {project.chat.map((m,i)=><p key={i} className={`whitespace-pre-wrap ${m.role==='user'?'text-amber-300':''}`}>{m.text}</p>)}
    </div>
    {busy&&<p role="status">Gemini sedang bekerja…</p>}{error&&<p className="text-red-400">{error}</p>}
    <textarea className="bg-[#2b303c] rounded p-2" rows={3} value={text} onChange={e=>setText(e.target.value)} placeholder="Tulis perintah"/>
    <div className="flex gap-2"><button className="on" disabled={busy||!text.trim()} onClick={send}>Generate</button>
    <button disabled={busy} onClick={()=>update(p=>({...p,chat:[]}))}>Hapus chat</button></div>
  </div>;
}
