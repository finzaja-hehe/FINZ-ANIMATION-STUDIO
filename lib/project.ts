export type V=[number,number,number];
export type Pose={p:V;r:V;s:V};
export type Key=Pose&{f:number};
export type Obj=Pose&{id:string;name:string;type:'cube'|'sphere'|'cylinder'|'plane'|'model';color:string;metalness:number;roughness:number;keys:Key[];data?:string};
export type Msg={role:'user'|'model';text:string};
export type Project={id:string;name:string;fps:number;duration:number;light:number;objects:Obj[];chat:Msg[]};
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export const blank=():Project=>({id:uid(),name:'Proyek baru',fps:24,duration:5,light:2,objects:[],chat:[]});
export const make=(type:Obj['type'],name:string):Obj=>({id:uid(),name,type,color:'#4da3ff',metalness:.1,roughness:.6,p:[0,type==='plane'?0:.5,0],r:[0,0,0],s:[1,1,1],keys:[]});
export const setKey=(keys:Key[],k:Key)=>[...keys.filter(x=>x.f!==k.f),k].sort((a,b)=>a.f-b.f);
export function pose(o:Obj,f:number):Pose{
  const k=o.keys;if(!k.length)return o;
  const b=k.find(x=>x.f>=f)??k[k.length-1];
  const a=[...k].reverse().find(x=>x.f<=f)??k[0];
  const t=a.f===b.f?0:(f-a.f)/(b.f-a.f);
  const mix=(x:V,y:V)=>x.map((v,i)=>v+(y[i]-v)*t) as V;
  return{p:mix(a.p,b.p),r:mix(a.r,b.r),s:mix(a.s,b.s)};
}
function run<T>(mode:IDBTransactionMode,fn:(s:IDBObjectStore)=>IDBRequest):Promise<T>{
  return new Promise((ok,no)=>{
    const open=indexedDB.open('finz',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('p',{keyPath:'id'});
    open.onerror=()=>no(open.error);
    open.onsuccess=()=>{const db=open.result,tx=db.transaction('p',mode),q=fn(tx.objectStore('p'));
      tx.oncomplete=()=>{ok(q.result);db.close()};tx.onerror=()=>no(tx.error)};
  });
}
export const db={all:()=>run<Project[]>('readonly',s=>s.getAll()),put:(p:Project)=>run('readwrite',s=>s.put(p)),del:(id:string)=>run('readwrite',s=>s.delete(id))};
