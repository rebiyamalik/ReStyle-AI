import React,{useMemo,useState} from 'react';
import {Sparkles,Upload,ExternalLink,RefreshCcw,Download,Shirt} from 'lucide-react';
import {garmentType} from './AvatarBase';
import {money} from './catalog';

const SPACE='zhengchong/CatVTON';
const SPACE_URL='https://huggingface.co/spaces/zhengchong/CatVTON';
const kindOf=p=>p?.category==='Dresses'?'overall':['Pants','Trousers'].includes(p?.category)?'lower':'upper';
const allowed=p=>['Dresses','Blazers','Pants','Trousers','Tops','Shirts'].includes(p.category);
const PHOTO='https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=960&q=85';
const SAMPLE_MAN='https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?w=960&q=85';

async function emptyMask(){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=1024;
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not prepare mask')),'image/png'));
}
function urlOf(o){
 if(typeof o==='string'&&/^https?:\/\//.test(o))return o;
 if(o?.url)return o.url;
 if(o?.path&&o?.meta?._type==='gradio.FileData')return o.url||null;
 if(Array.isArray(o))return o.map(urlOf).find(Boolean);
 if(o?.data)return urlOf(o.data);
 return null;
}
export default function RealTryOn({items=[],cart=[],go}){
 const [personFile,PF]=useState(null),[personURL,PU]=useState(PHOTO),[garmentFile,GF]=useState(null),[garmentURL,GU]=useState(''),[chain,C]=useState(false),[gender,G]=useState('Women'),[chosen,CH]=useState(null),[result,R]=useState(null),[error,E]=useState(''),[busy,B]=useState(false),[step,ST]=useState(''),[last,L]=useState(null);
 const garments=useMemo(()=>[...new Map([...cart,...items].filter(allowed).map(p=>[p.id,p])).values()],[cart,items]);
 const active=garments.find(p=>p.id===chosen)||garments[0];
 async function run(){
  if(!active){E('Select a dress, jacket, top or bottom first.');return}
  if(!personFile&&!personURL){E('Choose a full-body person photo first.');return}
  B(true);E('');ST('Connecting to the shared free GPU…');
  try{
   const {Client,handle_file}=await import('@gradio/client');
   const client=await Client.connect(SPACE);
   ST('Preparing human and clothing images…');
   const masked=await emptyMask();
   const person=handle_file(chain&&result?result:(personFile||personURL));
   const imageEditor={background:person,layers:[handle_file(masked)],composite:person};
   const info=await client.view_api();
   const endpoints={...info.named_endpoints,...info.unnamed_endpoints};
   const compatible=Object.entries(endpoints).filter(([name,obj])=>obj?.parameters?.length===7);
   const endpoint=compatible.find(([name,obj])=>obj.parameters.some(x=>String(x.label||'').toLowerCase().includes('cloth type')))?.[0]||compatible[0]?.[0];
   if(!endpoint)throw Error('The public AI service changed its API. Open its standalone demo using the link below.');
   ST('Generating a photorealistic garment try-on…');
   const response=await client.predict(endpoint,[imageEditor,handle_file(garmentFile||active.image),kindOf(active),35,2.5,42,'result only']);
   const generated=urlOf(response?.data??response);
   if(!generated)throw Error('The AI service returned no usable image. Try its demo directly.');
   R(generated);L(active);C(false);ST('Try-on generated. This is a visual simulation, not an accurate sizing guarantee.');
  }catch(e){
    const msg=String(e?.message||e);
    const lower=msg.toLowerCase();const isUnavailable=/quota|too many requests|gpu unavailable|rate.limit|space is sleeping|503|queue full|out of memory|zero gpu|zerogpu/.test(lower);E(isUnavailable?'The free hosted inference service is unavailable or quota-limited. '+msg.slice(0,240):'Generation failed: '+msg.slice(0,350));
    ST('');
  }finally{B(false)}
 }
 function changePerson(event){const f=event.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/')){E('Choose a JPG, PNG or WebP photo');return}if(f.size>8*1024*1024){E('Choose a photo under 8 MB');return}PF(f);PU(URL.createObjectURL(f));R(null);E('')}
 return <section className="section realistic-tryon">
  <p className="eyebrow">REAL GENERATIVE AI / IMAGE-TO-IMAGE</p>
  <h2>See it on a <em>real human.</em></h2>
  <p className="sub">Upload a front-facing human photo, choose an actual garment from the shop, and generate a new realistic image. Powered by an external GPU model, not by the illustrated avatar.</p>
  <div className="realtry-grid">
    <aside className="realtry-person"><p className="eyebrow">01 / CHOOSE A PERSON</p><h3>Who's wearing it?</h3>
      <div className="realtry-genders">{['Women','Men'].map(g=><button key={g} className={gender===g?'active':''} onClick={()=>{G(g);if(!personFile)PU(g==='Women'?PHOTO:SAMPLE_MAN)}}>{g}</button>)}</div>
      <div className="realtry-photo">{personURL&&<img src={personURL} alt="Selected human model"/>}</div>
      <label className="realtry-upload"><Upload size={18}/> Choose a person photograph<input type="file" accept="image/png,image/jpeg,image/webp" onChange={changePerson}/></label>
      <p className="sub">Use your own photo or a photo you have permission to use. Clear, front-facing, fully clothed, full-body photographs work best. Photos are sent to the external Hugging Face service only when you generate.</p>
      {personFile&&<button className="plain" onClick={()=>{PF(null);PU(gender==='Women'?PHOTO:SAMPLE_MAN)}}>Use sample model again</button>}
    </aside>
    <aside className="realtry-garment"><p className="eyebrow">02 / SELECT THE EXACT PRODUCT</p><h3>What will they wear?</h3>
      <div className="realtry-items">{garments.map(p=><button key={p.id} className={active?.id===p.id?'active':''} onClick={()=>{CH(p.id);R(null)}}><img src={p.image} alt={p.name}/><span><b>{p.name}</b><small>{p.category} · {money(p.price)}</small></span></button>)}</div>
      <label className="realtry-upload"><Upload size={17}/> Upload your own garment photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file&&file.size<=8*1024*1024){GF(file);GU(URL.createObjectURL(file));R(null)}else if(file){E('Garment photo must be under 8 MB.')}}}/></label>{garmentFile&&<div className="realtry-garment-upload"><img src={garmentURL} alt="Your uploaded garment"/><span>Using your actual garment image <button onClick={()=>{GF(null);GU('')}}>Remove</button></span></div>}{result&&<button className="realtry-repeat" onClick={()=>{C(true);ST('The next generation will use this result as the person image. Select the next upper or lower garment.')}}>Use this result as the model for another garment</button>}<button className="pill wide" disabled={busy||!active} onClick={run}><Sparkles size={17}/>{busy?'AI generating…':'Generate real try-on'}</button>
      <p className="sub">One garment per generation; you can apply a second garment to the generated result, although quality may deteriorate. Dresses = full body, jackets/tops = upper body, trousers = lower body. Jewellery, watches and bags require another specialized system.</p>
    </aside>
    <div className="realtry-result"><p className="eyebrow">03 / GENERATED RESULT</p><h3>{result?'Your AI outfit':'Your new look appears here'}</h3>
      <div className="realtry-canvas">{result?<img src={result} alt={'AI-generated person wearing '+last?.name}/>:<div><Shirt size={50}/><p>{busy?'The model is working on your images…':'Select a human and a garment to start.'}</p></div>}</div>
      {busy&&<p className="realtry-status" role="status">{step}</p>}
      {result&&<><p className="sub">{step}</p><a className="pill" href={result} target="_blank" rel="noreferrer"><Download size={16}/> Open generated image</a></>}
      {error&&<div className="realtry-error" role="alert">{error}</div>}
      <a className="realtry-source" href={SPACE_URL} target="_blank" rel="noopener noreferrer">Open the original CatVTON demo <ExternalLink size={14}/></a>
      <p className="sub">The publicly hosted model may be offline, rate-limited, or require Hugging Face login; generation cannot be guaranteed. This is a generated style preview; it does not establish true fabric drape, size or fit.</p>
    </div>
  </div>
 </section>
}
