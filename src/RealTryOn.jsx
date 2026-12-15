import React,{useMemo,useState} from 'react';
import {Sparkles,Upload,ExternalLink,Download,Shirt} from 'lucide-react';
import {money} from './catalog';
import {DEFAULT_MODELS} from './referenceModels';

const SPACE='yisol/IDM-VTON';
const SPACE_URL='https://huggingface.co/spaces/yisol/IDM-VTON';
const SUPPORTED=new Set(['Blazers','Tops','Shirts']);
function resultUrl(value){
 if(typeof value==='string'&&/^https?:\/\//.test(value))return value;
 if(value?.url)return value.url;
 if(Array.isArray(value))return value.map(resultUrl).find(Boolean);
 if(value?.data)return resultUrl(value.data);
 return null;
}
async function asBlob(source){
 if(source instanceof Blob)return source;
 const response=await fetch(source);
 if(!response.ok)throw new Error('The selected image could not be downloaded ('+response.status+').');
 return response.blob();
}
export default function RealTryOn({items=[],cart=[]}){
 const [gender,setGender]=useState('Women');
 const [personFile,setPersonFile]=useState(null);
 const [personURL,setPersonURL]=useState(DEFAULT_MODELS.Women);
 const [garmentFile,setGarmentFile]=useState(null);
 const [garmentURL,setGarmentURL]=useState('');
 const [chosen,setChosen]=useState(null);
 const [result,setResult]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState('');
 const garments=useMemo(()=>[...new Map([...cart,...items].filter(p=>p&&SUPPORTED.has(p.category)&&!(typeof p.image==='string'&&p.image.startsWith('/products/'))).map(p=>[p.id,p])).values()],[cart,items]);
 const active=garments.find(p=>p.id===chosen)||garments[0];
 function resetPerson(g){
  setGender(g);setPersonFile(null);setPersonURL(DEFAULT_MODELS[g]);setResult('');setError('');
 }
 function uploadPerson(e){
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')||file.size>8*1024*1024){setError('Choose a JPG, PNG or WebP person photo under 8 MB.');return}
  setPersonFile(file);setPersonURL(URL.createObjectURL(file));setResult('');setError('');
 }
 function uploadGarment(e){
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')||file.size>8*1024*1024){setError('Choose a garment image under 8 MB.');return}
  setGarmentFile(file);setGarmentURL(URL.createObjectURL(file));setResult('');setError('');
 }
 async function generate(){
  if(!active){setError('Select a shirt, top or blazer first.');return}
  if(!personURL){setError('Select a person photograph first.');return}
  setBusy(true);setError('');setResult('');setStatus('Preparing your person and product images…');
  try{
   const {Client,handle_file}=await import('@gradio/client');
   const person=await asBlob(personFile||personURL);
   const garment=await asBlob(garmentFile||active.image);
   setStatus('Connecting to free AI try-on GPU…');
   const client=await Promise.race([Client.connect(SPACE),new Promise((_,reject)=>setTimeout(()=>reject(new Error('The free AI service did not respond.')),20000))]);
   setStatus('Generating a naturally worn outfit from both photographs…');
   const request=client.predict('/tryon',[{background:handle_file(person),layers:[],composite:null},handle_file(garment),active.name,true,false,30,42]);
   const response=await Promise.race([request,new Promise((_,reject)=>setTimeout(()=>reject(new Error('The free AI service timed out.')),120000))]);
   const image=resultUrl(response?.data?.[0]??response?.data??response);
   if(!image)throw new Error('The try-on service returned no image.');
   setResult(image);setStatus('Generated AI outfit. Visual simulation only; fit and sizing are not guaranteed.');
  }catch(e){
   const message=String(e?.message||e);
   if(/quota|zerogpu|zero gpu|gpu|capacity|rate.limit|too many requests|503|timed out|did not respond/i.test(message)){
    setError('The external free GPU is unavailable or its usage quota is exhausted. A realistic try-on cannot be generated without available AI computing capacity. You can try again when the service is available.');
   }else setError('AI try-on could not complete: '+message.slice(0,210));
   setStatus('');
  }finally{setBusy(false)}
 }
 return <section className="section realistic-tryon">
  <p className="eyebrow">REALISTIC AI TRY-ON · SUPPORTED GARMENTS ONLY</p>
  <h2>See it on a <em>real human.</em></h2>
  <p className="sub">Choose one of your real reference models or upload a person photograph. Only shirts, tops and blazers appear in this studio because the available free AI model is designed primarily for upper-body clothing. No artificial 2D overlays or painting tools are shown.</p>
  <div className="realtry-grid">
   <aside className="realtry-person">
    <p className="eyebrow">01 / CHOOSE A PERSON</p><h3>Who's wearing it?</h3>
    <div className="realtry-genders">{['Women','Men'].map(g=><button key={g} className={gender===g?'active':''} onClick={()=>resetPerson(g)}>{g}</button>)}</div>
    <div className="realtry-photo"><img src={personURL} alt="Selected reference person"/></div>
    <label className="realtry-upload"><Upload size={18}/> Upload a different person<input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadPerson}/></label>
    {personFile&&<button className="plain" onClick={()=>resetPerson(gender)}>Use original reference model</button>}
    <p className="sub">Use a full-body, front-facing photo you have permission to use. Your photo is sent to Hugging Face only if you generate a try-on.</p>
   </aside>
   <aside className="realtry-garment">
    <p className="eyebrow">02 / SELECT A COMPATIBLE PRODUCT</p><h3>Shirts, tops & blazers</h3>
    <div className="realtry-items">{garments.map(p=><button key={p.id} className={active?.id===p.id?'active':''} onClick={()=>{setChosen(p.id);setGarmentFile(null);setGarmentURL('');setError('');setResult('')}}><img src={p.image} alt={p.name}/><span><b>{p.name}</b><small>{p.category} · {money(p.price)}</small></span></button>)}</div>
    <label className="realtry-upload"><Upload size={17}/> Upload an exact garment photograph<input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadGarment}/></label>
    {garmentFile&&<div className="realtry-garment-upload"><img src={garmentURL} alt="Uploaded clothing"/><span>Using uploaded garment <button onClick={()=>{setGarmentFile(null);setGarmentURL('')}}>Remove</button></span></div>}
    <button className="pill wide" disabled={busy||!active} onClick={generate}><Sparkles size={17}/>{busy?'Generating…':'Generate realistic AI try-on'}</button>
    <p className="sub">Dresses, jeans, trousers, jewellery, shoes and other accessories are intentionally excluded from try-on. They remain available for shopping. Products whose photos have not been uploaded to the website are temporarily hidden from the try-on list. You can still choose a supported listed garment and upload its exact photo above.</p>
   </aside>
   <div className="realtry-result">
    <p className="eyebrow">03 / GENERATED IMAGE</p><h3>{result?'Your generated outfit':'Realistic output appears here'}</h3>
    <div className="realtry-canvas">{result?<img src={result} alt="AI-generated human wearing the selected garment"/>:<div><Shirt size={50}/><p>{busy?'AI is processing your photographs…':'Choose a person and a supported garment, then generate.'}</p></div>}</div>
    {busy&&<p role="status" className="realtry-status">{status}</p>}
    {result&&<><p className="sub">{status}</p><a className="pill" href={result} target="_blank" rel="noreferrer"><Download size={16}/> Open generated image</a></>}
    {error&&<div className="realtry-error" role="alert">{error}</div>}
    <a className="realtry-source" href={SPACE_URL} target="_blank" rel="noopener noreferrer">Check external IDM-VTON service <ExternalLink size={14}/></a>
    <p className="sub">This free AI service has limited ZeroGPU quota. It may be unavailable; naturally worn generation cannot be guaranteed without available inference capacity. Results are only a visual style simulation, not a measurement of clothing fit.</p>
   </div>
  </div>
 </section>
}
