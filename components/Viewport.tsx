import {useEffect,useRef} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {TransformControls} from 'three/examples/jsm/controls/TransformControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Obj,Pose,V,pose} from '@/lib/project';
type Props={objects:Obj[];frame:number;light:number;sel:string;mode:'translate'|'rotate'|'scale';onSelect:(id:string)=>void;onMove:(id:string,p:Pose)=>void;canvas:(c:HTMLCanvasElement)=>void};
const geo={cube:()=>new T.BoxGeometry(),sphere:()=>new T.SphereGeometry(.5,32,16),cylinder:()=>new T.CylinderGeometry(.5,.5,1,32),plane:()=>new T.PlaneGeometry(4,4).rotateX(-Math.PI/2)};
export default function Viewport(props:Props){
  const host=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
  const three=useRef<{scene:T.Scene;tc:TransformControls;sun:T.DirectionalLight;map:Map<string,T.Object3D>}|null>(null);
  useEffect(()=>{
    const el=host.current!,scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.1,500);
    const r=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,1.5));el.appendChild(r.domElement);
    scene.background=new T.Color('#11141a');cam.position.set(5,4,7);
    const sun=new T.DirectionalLight('#fff',2);sun.position.set(3,6,4);
    scene.add(sun,new T.HemisphereLight('#fff','#334',1),new T.GridHelper(20,20,'#566','#333a46'));
    const orbit=new OrbitControls(cam,r.domElement),tc=new TransformControls(cam,r.domElement),map=new Map<string,T.Object3D>();
    scene.add(tc.getHelper());
    tc.addEventListener('dragging-changed',e=>{orbit.enabled=!e.value;const o=tc.object;
      if(!e.value&&o)latest.current.onMove(o.userData.id,{p:o.position.toArray(),s:o.scale.toArray(),r:[o.rotation.x,o.rotation.y,o.rotation.z].map(T.MathUtils.radToDeg) as V})});
    let down=[0,0];
    r.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
    r.domElement.addEventListener('pointerup',e=>{
      if(tc.axis||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;
      const b=r.domElement.getBoundingClientRect(),ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
      let h:T.Object3D|null=ray.intersectObjects([...map.values()])[0]?.object??null;
      while(h&&!h.userData.id)h=h.parent;
      latest.current.onSelect(h?.userData.id??'')});
    const ro=new ResizeObserver(()=>{r.setSize(el.clientWidth,el.clientHeight);cam.aspect=el.clientWidth/el.clientHeight;cam.updateProjectionMatrix()});ro.observe(el);
    r.setAnimationLoop(()=>r.render(scene,cam));
    three.current={scene,tc,sun,map};latest.current.canvas(r.domElement);
    return()=>{r.setAnimationLoop(null);ro.disconnect();tc.dispose();orbit.dispose();r.dispose();r.domElement.remove()};
  },[]);
  useEffect(()=>{
    const {scene,tc,sun,map}=three.current!;sun.intensity=props.light;
    map.forEach((o,id)=>{if(!props.objects.some(x=>x.id===id)){if(tc.object===o)tc.detach();scene.remove(o);map.delete(id)}});
    for(const d of props.objects){
      let o=map.get(d.id);
      if(!o){
        if(d.type==='model'){const g=new T.Group();o=g;
          fetch(d.data!).then(x=>x.arrayBuffer()).then(b=>new GLTFLoader().parse(b,'',m=>g.add(m.scene),()=>alert('Model gagal dibaca: '+d.name)));
        }else o=new T.Mesh(geo[d.type](),new T.MeshStandardMaterial({side:T.DoubleSide}));
        o.userData.id=d.id;map.set(d.id,o);scene.add(o);
      }
      if(o instanceof T.Mesh){o.material.color.set(d.color);o.material.metalness=d.metalness;o.material.roughness=d.roughness}
      const q=pose(d,props.frame);o.position.set(...q.p);o.scale.set(...q.s);
      o.rotation.set(...(q.r.map(T.MathUtils.degToRad) as V));
    }
    const s=map.get(props.sel);if(s)tc.attach(s);else tc.detach();
    tc.setMode(props.mode);
  },[props.objects,props.frame,props.light,props.sel,props.mode]);
  return <div ref={host} className="absolute inset-0 touch-none"/>;
}
