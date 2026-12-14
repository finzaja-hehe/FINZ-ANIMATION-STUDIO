import {GoogleGenAI} from '@google/genai';
const system=`Kamu asisten editor animasi 3D FINZ. Sumbu Y ke atas, lantai y=0, rotasi dalam derajat.
Balas HANYA JSON: {"reply":string,"duration"?:detik,"objects"?:[{"name":string,"type":"cube"|"sphere"|"cylinder"|"plane","color":"#rrggbb","keys":[{"t":detik,"p":[x,y,z],"r":[x,y,z],"s":[x,y,z]}]}]}
Objek dengan nama yang sudah ada akan diperbarui. Untuk storyboard atau konsep, isi "reply" saja.`;
export async function POST(req:Request){
  const key=process.env.GEMINI_API_KEY;
  if(!key)return Response.json({error:'GEMINI_API_KEY belum diatur di server.'},{status:500});
  try{
    const {history,scene}=await req.json();
    const body=JSON.stringify(history);
    if(body.length>30000)return Response.json({error:'Chat terlalu panjang, tekan Hapus chat.'},{status:413});
    const res=await new GoogleGenAI({apiKey:key}).models.generateContent({
      model:process.env.GEMINI_MODEL||'gemini-3.8-flash',
      contents:history.map((m:{role:string;text:string})=>({role:m.role,parts:[{text:m.text}]})),
      config:{systemInstruction:system+'\nAdegan saat ini: '+JSON.stringify(scene),responseMimeType:'application/json'}});
    return Response.json(JSON.parse(res.text??'{}'));
  }catch(e){return Response.json({error:'Gemini gagal: '+(e as Error).message},{status:502})}
}
