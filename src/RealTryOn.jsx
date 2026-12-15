import React,{useMemo,useState,useRef} from 'react';
import MaskPainter from './MaskPainter';
import {Sparkles,Upload,ExternalLink,RefreshCcw,Download,Shirt} from 'lucide-react';
import {money} from './catalog';

const SPACE='yisol/IDM-VTON';
const SPACE_URL='https://huggingface.co/spaces/yisol/IDM-VTON';
const allowed=p=>['Dresses','Blazers','Pants','Trousers','Tops','Shirts'].includes(p.category);
const PHOTO='https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=960&q=85';
const SAMPLE_MAN='https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?w=960&q=85';

function urlOf(o){
 if(typeof o==='string'&&/^https?:\/\//.test(o))return o;
 if(o?.url)return o.url;
 if(o?.path&&o?.meta?._type==='gradio.FileData')return o.url||null;
 if(Array.isArray(o))return o.map(urlOf).find(Boolean);
 if(o?.data)return urlOf(o.data);
 return null;
}
export default function RealTryOn({items=[],cart=[],go}){
 const painterRef=useRef(null);
 const [manualMask,MM]=useState(false),[maskReady,MR]=useState(false);
 const [personFile,PF]=useState(null),[personURL,PU]=useState(PHOTO),[garmentFile,GF]=useState(null),[garmentURL,GU]=useState(''),[chain,C]=useState(false),[gender,G]=useState('Women'),[chosen,CH]=useState(null),[result,R]=useState(null),[error,E]=useState(''),[busy,B]=useState(false),[step,ST]=useState(''),[last,L]=useState(null);
 const garments=useMemo(()=>[...new Map([...cart,...items].filter(allowed).map(p=>[p.id,p])).values()],[cart,items]);
 const active=garments.find(p=>p.id===chosen)||garments[0];
 async function run(){
  if(!active){E('Select a dress, jacket, top or bottom first.');return}
  if(!personFile&&!personURL){E('Choose a full-body person photo first.');return}
  const needsManual=!['Blazers','Tops','Shirts'].includes(active.category)||manualMask;
  if(needsManual&&!maskReady){E('Paint the existing garment on the person photo before generating this try-on.');return}
  B(true);E('');ST('Connecting to the shared free GPU…');
  try{
   const {Client,handle_file}=await import('@gradio/client');
   const client=await Promise.race([Client.connect(SPACE),new Promise((_,reject)=>setTimeout(()=>reject(new Error('The shared AI try-on service did not respond.')),20000))]);
   ST('Preparing human and clothing images…');
   const person=handle_file(chain&&result?result:(personFile||personURL));
   const layers=needsManual?[handle_file(await painterRef.current.getMask())]:[];
   const imageEditor={background:person,layers,composite:null};
   ST('Generating a photorealistic garment try-on on the shared GPU…');
   // IDM-VTON's public demo API: human image, garment, description, auto-mask,
   // auto-crop, denoising steps, seed. Auto-mask is designed for upper clothing.
   const response=await Promise.race([client.predict('/tryon',[imageEditor,handle_file(garmentFile||active.image),active.name||'fashion clothing',!needsManual,false,30,42]),new Promise((_,reject)=>setTimeout(()=>reject(new Error('The free inference service timed out.')),120000))]);
   const generated=urlOf(response?.data?.[0]??response?.data??response);
   if(!generated)throw Error('The AI service returned no usable image. Try its demo directly.');
   R(generated);L(active);C(false);ST('Try-on generated. This is a visual simulation, not an accurate sizing guarantee.');
  }catch(e){
    const msg=String(e?.message||e);
    const lower=msg.toLowerCase();const isUnavailable=/quota|too many requests|gpu unavailable|rate.limit|space is sleeping|503|queue full|out of memory|zero gpu|zerogpu|timed out|did not respond/.test(lower);E(isUnavailable?'The shared try-on GPU is unavailable or at its free capacity right now. Open the IDM-VTON demo below to check its status. Details: '+msg.slice(0,160):'The try-on service could not generate an image. Details: '+msg.slice(0,250));
    ST('');
  }finally{B(false)}
 }
 function changePerson(event){const f=event.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/')){E('Choose a JPG, PNG or WebP photo');return}if(f.size>8*1024*1024){E('Choose a photo under 8 MB');return}PF(f);PU(URL.createObjectURL(f));R(null);E('');MR(false)}
 return <section className="section realistic-tryon">
  <p className="eyebrow">REAL GENERATIVE AI / IMAGE-TO-IMAGE</p>
  <h2>See it on a <em>real human.</em></h2>
  <p className="sub">Upload a front-facing human photo, choose an actual garment from the shop, and generate a new realistic image. Powered by an external GPU model, not by the illustrated avatar.</p>
  <div className="realtry-grid">
    <aside className="realtry-person"><p className="eyebrow">01 / CHOOSE A PERSON</p><h3>Who's wearing it?</h3>
      <div className="realtry-genders">{['Women','Men'].map(g=><button key={g} className={gender===g?'active':''} onClick={()=>{G(g);if(!personFile)PU(g==='Women'?PHOTO:SAMPLE_MAN)}}>{g}</button>)}</div>
      <div className="realtry-photo">{personURL&&<img src={personURL} alt="Selected human model"/>}</div>
      <label className="tryon-mask-toggle"><input type="checkbox" checked={manualMask} onChange={e=>{MM(e.target.checked);E('');MR(false)}}/> Use a custom garment mask (optional for tops)</label>
      {active&&(!['Blazers','Tops','Shirts'].includes(active.category)||manualMask)&&<MaskPainter key={personURL+'-'+active.id} ref={painterRef} photo={personURL} category={active.category} onMaskChange={MR}/>}
      <label className="realtry-upload"><Upload size={18}/> Choose a person photograph<input type="file" accept="image/png,image/jpeg,image/webp" onChange={changePerson}/></label>
      <p className="sub">Use your own photo or a photo you have permission to use. Clear, front-facing, fully clothed, full-body photographs work best. Photos are sent to the external Hugging Face service only when you generate.</p>
      {personFile&&<button className="plain" onClick={()=>{PF(null);PU(gender==='Women'?PHOTO:SAMPLE_MAN)}}>Use sample model again</button>}
    </aside>
    <aside className="realtry-garment"><p className="eyebrow">02 / SELECT THE EXACT PRODUCT</p><h3>What will they wear?</h3>
      <div className="realtry-items">{garments.map(p=><button key={p.id} className={active?.id===p.id?'active':''} onClick={()=>{CH(p.id);R(null);E('');MR(false)}}><img src={p.image} alt={p.name}/><span><b>{p.name}</b><small>{p.category} · {money(p.price)}</small></span></button>)}</div>
      <label className="realtry-upload"><Upload size={17}/> Upload your own garment photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file&&file.size<=8*1024*1024){GF(file);GU(URL.createObjectURL(file));R(null)}else if(file){E('Garment photo must be under 8 MB.')}}}/></label>{garmentFile&&<div className="realtry-garment-upload"><img src={garmentURL} alt="Your uploaded garment"/><span>Using your actual garment image <button onClick={()=>{GF(null);GU('')}}>Remove</button></span></div>}{result&&<button className="realtry-repeat" onClick={()=>{C(true);ST('The next generation will use this result as the person image. Select the next upper or lower garment.')}}>Use this result as the model for another garment</button>}<button className="pill wide" disabled={busy||!active} onClick={run}><Sparkles size={17}/>{busy?'AI generating…':'Generate real try-on'}</button>
      <p className="sub">For dresses and trousers, paint the existing garment on the person in the left panel. Tops and jackets can use automatic masking. One garment per generation; jewellery and watches are not supported.</p>
    </aside>
    <div className="realtry-result"><p className="eyebrow">03 / GENERATED RESULT</p><h3>{result?'Your AI outfit':'Your new look appears here'}</h3>
      <div className="realtry-canvas">{result?<img src={result} alt={'AI-generated person wearing '+last?.name}/>:error?<div className="realtry-fallback"><strong>Preview unavailable · original photos</strong><div className="realtry-compare"><img src={personURL} alt="Selected human"/><img src={garmentURL||active?.image} alt="Selected clothing"/></div><p>These are your two source photographs, not a generated image. The external model must respond to create a genuine try-on.</p></div>:<div><Shirt size={50}/><p>{busy?'The model is working on your images…':'Select a human and a garment to start.'}</p></div>}</div>
      {busy&&<p className="realtry-status" role="status">{step}</p>}
      {result&&<><p className="sub">{step}</p><a className="pill" href={result} target="_blank" rel="noreferrer"><Download size={16}/> Open generated image</a></>}
      {error&&<div className="realtry-error" role="alert">{error}</div>}
      <a className="realtry-source" href={SPACE_URL} target="_blank" rel="noopener noreferrer">Open IDM-VTON directly <ExternalLink size={14}/></a>
      <p className="sub">IDM-VTON is hosted by an independent third party on shared ZeroGPU hardware. It may be unavailable, require login or reach a usage limit. Generation cannot be guaranteed. This is a generated style preview; it does not establish true fabric drape, size or fit.</p>
    </div>
  </div>
 </section>
}
