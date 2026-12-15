import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Heart, LoaderCircle, ShoppingBag, Sparkles, Upload, ArrowRight, Check, Columns2, SlidersHorizontal } from 'lucide-react';
import './mirror.css';
import { money } from './catalog';
import { DEFAULT_MODELS } from './referenceModels';
import { canTryOn, checkLocalRunner, generateTryOn, MODEL_PAGE, validatePhoto } from './tryOnService';

const REFERENCES = { Women: '/try-on/women-hd.webp', Men: '/try-on/men-hd.webp' };
const EXAMPLE_ORIGINALS = { Women: '/try-on/women-reference.png', Men: DEFAULT_MODELS.Men };
const ACCEPTED_PHOTOS = 'image/jpeg,image/png,image/webp';
const GENERATION_TIMEOUT = 150_000;
const LOCAL_TIMEOUT = 20 * 60_000;
const LOCAL_SETUP = 'https://github.com/rebiyamalik/ReStyle-AI/blob/main/README.md#run-try-on-on-your-computer';
const SAVED_EXAMPLES = [
  { reference: 'Men', photo: '/try-on/terracotta-bomber.jpg', photoType: 'flat-lay', path: '/try-on/example-bomber.webp', garment: 'Terracotta Bomber Jacket', model: 'IDM-VTON' },
  { reference: 'Men', photo: '/try-on/cream-knit.jpg', photoType: 'flat-lay', path: '/try-on/example-knit.webp', garment: 'Cream Knit Top', model: 'FASHN VTON' },
  { reference: 'Women', photo: '/try-on/blue-blazer.jpg', photoType: 'model', path: '/try-on/example-blazer.webp', garment: 'Blue Tailored Blazer', model: 'local FASHN VTON' }
];

function usePhotoUrl(file) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file && preview?.file === file ? preview.url : '';
}

function PhotoUpload({ children, onChange }) {
  return <label className="realtry-upload">
    <Upload size={17} aria-hidden="true" /> {children}
    <input type="file" accept={ACCEPTED_PHOTOS} onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) onChange(file);
    }} />
  </label>;
}

export default function RealTryOn({ items = [], cart = [], bag = cart, liked = [], orderable = () => false, onAdd, onFavorite, live }) {
  const [model, setReference] = useState(null);
  const [personFile, setPersonFile] = useState(null);
  const [garmentFile, setGarmentFile] = useState(null);
  const [photoTypeOverride, setPhotoTypeOverride] = useState(null);
  const [chosen, setChosen] = useState(() => new URLSearchParams(window.location.search).get('product'));
  const [broken, setBroken] = useState(() => new Set());
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [past, setPast] = useState([]);
  const [compareId, setCompareId] = useState('');
  const [showArchive, setShowArchive] = useState(false);
  const [failedExample, setFailedExample] = useState('');
  const mirror = useRef(null);
  const [localRunner, setLocalRunner] = useState(null);
  const [checkingLocal, setCheckingLocal] = useState(false);
  const [localError, setLocalError] = useState('');
  const pending = useRef(null);
  const localOptions = useRef(null);
  const personPreview = usePhotoUrl(personFile);
  const garmentPreview = usePhotoUrl(garmentFile);
  const resultPreview = usePhotoUrl(result?.image);

  const garments = useMemo(() => {
    const byId = new Map([...cart, ...items].filter(Boolean).map(product => [product.id, product]));
    return [...byId.values()].filter(product => canTryOn(product) && !broken.has(product.image));
  }, [cart, items, broken]);
  const active = chosen === null ? garments[0] : garments.find(product => product.id === chosen);
  const reference = model || SAVED_EXAMPLES.find(e=>e.photo===active?.image)?.reference || 'Women';
  const person = personFile || REFERENCES[reference];
  const garment = garmentFile || active?.image;
  const photoType = photoTypeOverride ?? (garmentFile ? 'flat-lay' : active?.tryOnPhotoType ?? 'flat-lay');
  const matchingExample = !personFile && !garmentFile && SAVED_EXAMPLES.find(saved =>
    saved.reference === reference && saved.photo === garment && saved.photoType === photoType
  );
  const visibleResult = result?.person === person && result?.garment === garment && result?.photoType === photoType;

  useEffect(() => () => pending.current?.abort(), []);

  function clearOutput() {
    setShowArchive(false);
    setResult(null);
    setError('');
    setStatus('');
    setCompareId('');
  }

  function selectReference(name) {
    if (!personFile && reference===name) {setReference(name);return;}
    clearOutput();
    setPast([]);
    setReference(name);
    setPersonFile(null);
  }

  function selectUpload(file, setFile) {
    clearOutput();
    try {
      validatePhoto(file);
      if (setFile === setPersonFile) {setPast([]);setReference(reference);}
      setFile(file);
    } catch (failure) {
      setError(failure.message);
    }
  }

  async function connectLocal() {
    setCheckingLocal(true);
    setLocalError('');
    try {
      const runner = await checkLocalRunner(AbortSignal.timeout(5000));
      clearOutput();
      setLocalRunner(runner);
    } catch (failure) {
      setLocalError(failure.name === 'TimeoutError' ? 'The local runner did not respond.' : failure.message);
    } finally {
      setCheckingLocal(false);
    }
  }

  async function generate() {
    if (pending.current || checkingLocal || !garment) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort(new DOMException('Generation timed out', 'TimeoutError')), localRunner ? LOCAL_TIMEOUT : GENERATION_TIMEOUT);

    clearOutput();
    setBusy(true);
    mirror.current?.scrollIntoView({block:'nearest'});
    try {
      const image = await generateTryOn({ person, garment, photoType, signal: controller.signal, onStatus: setStatus, local: Boolean(localRunner) });
      if (controller.signal.aborted) return;
      const look = { image, person, garment, photoType, label: garmentFile ? 'Uploaded garment' : active.name, id: garmentFile ? null : active.id };
      setReference(reference);
      setResult(look);
      if (look.id) setPast(old=>[look,...old.filter(x=>x.id!==look.id)].slice(0,6));
      setStatus('');
    } catch (failure) {
      if (controller.signal.reason?.name === 'TimeoutError') {
        setError(localRunner ? 'The local model is taking too long. Check the runner terminal.' : 'The shared GPU is taking too long. Try again in a moment.');
        setStatus('');
      } else if (!controller.signal.aborted) {
        if (failure?.name === 'TryOnQuotaError' && localOptions.current) localOptions.current.open = true;
        setError(failure instanceof Error ? failure.message : 'Try-on could not finish. Try again.');
        setStatus('');
      }
    } finally {
      clearTimeout(timer);
      pending.current = null;
      if (controller.signal.reason?.name !== 'AbortError') setBusy(false);
    }
  }

  function stopWaiting() {
    pending.current?.abort(new DOMException('Stopped waiting', 'CancelError'));
    setStatus(localRunner ? 'Stopped waiting. The local runner may still finish the job.' : 'Stopped waiting. A submitted job may still finish on Hugging Face.');
  }

  const current = garmentFile ? null : active;
  const original = personFile ? personPreview : person;
  const saved = showArchive && !busy && !visibleResult && matchingExample && failedExample!==matchingExample.path ? matchingExample : null;
  const after = visibleResult ? resultPreview : saved?.path;
  const options = past.filter(x=>x.person===person && garments.some(p=>p.id===x.id && p.image===x.garment));
  const compare = options.find(x=>x.id===compareId && x.id!==current?.id);
  const second = usePhotoUrl(compare?.image);
  const inBag = p=>bag.some(row=>row.id===p.id);
  const likedNow = current && liked.includes(current.id);
  const canBuy = current && orderable(current);
  const label = current?.name || (garmentFile ? 'Your garment' : 'Pick a piece');
  const extras = current ? ['Pants Trousers','Accessories Jewellery','Footwear'].map(group=>
    items.filter(p=>group.split(' ').includes(p.category) && orderable(p) && !inBag(p))
      .sort((a,b)=>Number(b.style===current.style)-Number(a.style===current.style) || a.price-b.price)[0]
  ).filter(Boolean) : [];
  function choose(p) {
    const previous = options.find(x=>x.id===p.id);
    clearOutput();
    setChosen(p.id);
    setGarmentFile(null);
    setPhotoTypeOverride(previous?.photoType ?? null);
    if (previous) setResult(previous);
  }
  const modelExample = !garmentFile && SAVED_EXAMPLES.find(e=>e.photo===garment && e.photoType===photoType);
  return <section className="mirror">
    <div className="mr-heading"><div><p className="eyebrow">THE FITTING ROOM</p>
      <h2>See it <em>on you.</em></h2></div>
      <a href="/shop">Back to the shop <ArrowRight size={16}/></a>
    </div>
    <div className="mr-grid">
      <section ref={mirror} className="mr-left" aria-label="Photo comparison">
        <Comparison key={[label,Boolean(after),compareId,reference].join('-')} before={saved ? EXAMPLE_ORIGINALS[reference] : second || original}
          after={after} busy={busy} saved={saved} first={compare?.label || 'Original'} label={label}
          onFailure={()=>{
            if (saved) setFailedExample(saved.path);
            else setResult(null);
            setError('The preview could not be opened. Try generating again.');
          }}
          onPersonFailure={()=>{if(personFile){selectReference(reference);setError('Choose another JPG, PNG or WebP photo.');}}}
        />
        <div className="mr-feedback" role="status">{status || (visibleResult && 'Your preview is ready.') ||
          (saved && 'Earlier reference photo · '+saved.model+' · '+saved.garment) ||
          (!busy && (personFile ? 'Your original photo. Generate a preview to see the change.' : 'Reference photo. Generate a preview or upload your own photo.'))}</div>
        {matchingExample && !visibleResult && !busy && failedExample!==matchingExample.path &&
          <button className="mr-text" onClick={()=>{setCompareId('');setShowArchive(!showArchive);}}>
            {saved ? 'Back to HD photo' : 'View earlier try-on example'}
          </button>}
        {busy && <button className="mr-text" onClick={stopWaiting}>Stop waiting</button>}
        {error && <div className="realtry-error" role="alert">{error}</div>}
        {visibleResult && resultPreview && <a className="mr-text" href={resultPreview} download={'restyle-try-on.'+result.image.type.split('/')[1]}><Download size={15}/> Download preview</a>}
        {options.length>0 && <div className="mr-history"><b>Your recent looks</b>
          <p>Up to six catalog looks in this tab. Changing your photo clears these looks.</p>
          {options.map(x=><button key={x.id} disabled={busy} aria-pressed={current?.id===x.id && !!visibleResult}
            onClick={()=>choose(garments.find(p=>p.id===x.id))}>{x.label}</button>)}
          {visibleResult && after && options.some(x=>x.id!==current?.id) && <label>Compare with
            <select disabled={busy} value={compare?.id || ''} onChange={e=>setCompareId(e.target.value)}>
              <option value="">Original photo</option>
              {options.filter(x=>x.id!==current?.id).map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
            </select></label>}
          <button className="mr-text" disabled={busy} onClick={()=>{clearOutput();setPast([]);}}>Clear looks</button>
        </div>}
      </section>
      <div className="mr-right">
        <div className="mr-product" key={label}>
          {(garmentPreview || current) && <img src={garmentPreview || current?.displayImage || current?.image} alt={label}
            onError={()=>{if(garmentFile){clearOutput();setGarmentFile(null);setError('Try a different garment photo.');}}}/>}
          <div><span>{current ? [current.color,current.style].filter(Boolean).join(' · ') : 'Personal styling'}</span>
          <h3>{label}</h3>
          {current && <b>{money(current.price)} <small>{current.stock===0 ? 'Sold out' : canBuy ? 'In stock' : live ? 'Unavailable' : 'Checking stock'}</small></b>}</div>
          {current && <button className="mr-heart" aria-label={likedNow?'Remove from wishlist':'Save to wishlist'} aria-pressed={likedNow} onClick={()=>onFavorite(current)}><Heart size={21} fill={likedNow?'currentColor':'none'}/></button>}
        </div>
        <fieldset disabled={busy || checkingLocal}>
          <legend>01 &nbsp; Choose your photo</legend>
          <div className="mr-people">
            <PhotoUpload onChange={file=>selectUpload(file,setPersonFile)}>{personFile?'Change photo':'Upload my photo'}</PhotoUpload>
            {Object.keys(REFERENCES).map(name=><button key={name} aria-pressed={!personFile && reference===name}
              onClick={()=>selectReference(name)}>{name==='Women'?'Female':'Male'} model</button>)}
          </div>
          <p>Face the camera in even light, with your arms slightly away from your sides. JPG, PNG or WebP up to 8 MB.</p>
          {personFile && <button className="mr-text" onClick={()=>selectReference(reference)}>Remove my photo</button>}
        </fieldset>
        <fieldset disabled={busy || checkingLocal}>
          <legend>02 &nbsp; Pick a piece</legend>
          <div className="mr-rail">
            {garments.map(p=><button key={p.id} aria-label={p.name+' · '+money(p.price)} title={p.name} aria-pressed={current?.id===p.id} onClick={()=>choose(p)}>
              <img src={p.displayImage || p.image} alt="" onError={e=>{
                if (e.currentTarget.getAttribute('src')!==p.image) e.currentTarget.src=p.image;
                else setBroken(old=>new Set([...old,p.image]));
              }}/>
              {inBag(p) && <Check size={15}/>}
            </button>)}
          </div>
          {!garment && <p>Choose a different piece or upload your own top.</p>}
          <div className="mr-custom"><PhotoUpload onChange={file=>{setPhotoTypeOverride(null);selectUpload(file,setGarmentFile);}}>Upload a garment</PhotoUpload>
          {garmentFile && <button className="mr-text" onClick={()=>{clearOutput();setGarmentFile(null);setPhotoTypeOverride(null);}}>Remove garment</button>}
          {modelExample && !matchingExample && !personFile && <button className="mr-text" onClick={()=>{selectReference(modelExample.reference);setShowArchive(true);}}>See saved example on {modelExample.reference==='Men'?'male':'female'} model</button>}</div>
          {garment && <details open={garmentFile ? true : undefined}><summary>Garment photo type</summary>
            <select aria-label="Garment photo type" value={photoType} onChange={e=>{clearOutput();setPhotoTypeOverride(e.target.value);}}>
              <option value="flat-lay">Garment on its own</option><option value="model">Garment worn by a model</option>
            </select></details>}
        </fieldset>
        <div className="mr-actions">
          <button className="mr-generate" disabled={!garment || busy || checkingLocal || !original} onClick={generate}>
            {busy?<LoaderCircle className="realtry-spinner" size={18}/>:<Sparkles size={18}/>}
            {busy?'Generating…':visibleResult?'Generate again':personFile?'Try it on me':'Generate try-on'}</button>
          {current && (inBag(current) ? <a href="/cart"><ShoppingBag size={17}/> View bag</a> :
            <button disabled={!canBuy} onClick={()=>onAdd(current)}><ShoppingBag size={17}/>{current.stock===0?'Sold out':'Add to bag'}</button>)}
        </div>
        <p>{localRunner?'Generation runs on your computer.':'Generating sends both photos to Hugging Face. Only use photos you have permission to share.'} AI can change details. Check the item photo for color and texture. This preview cannot predict size or fit.</p>
        <fieldset disabled={busy}>
                  <details className="realtry-local" ref={localOptions}>
          <summary>Run try-on on your computer</summary>
          <p className="sub">The local runner processes photos on this computer without the Hugging Face GPU quota.</p>
          {localRunner ? <>
            <p role="status" className="realtry-status">Connected to local FASHN · {localRunner.device.toUpperCase()}</p>
            <button type="button" className="realtry-text" onClick={() => { clearOutput(); setLocalRunner(null); }}>Use shared GPU</button>
          </> : <button type="button" className="realtry-text" disabled={checkingLocal} onClick={connectLocal}>
            {checkingLocal ? 'Connecting…' : 'Connect to local runner'}
          </button>}
          {localError && <p role="alert" className="realtry-error">{localError}</p>}
          <a href={LOCAL_SETUP} target="_blank" rel="noreferrer">Local runner setup</a>
        </details>

        </fieldset>
        <a className="mr-source" href={MODEL_PAGE} target="_blank" rel="noreferrer">About the FASHN model ↗</a>
      </div>
    </div>
    {extras.length>0 && <section className="mr-extras"><p className="eyebrow">STYLE IT WITH</p>
      <h3>Finish the look</h3>
      <div>{extras.map(p=><article key={p.id}><img src={p.displayImage||p.image} alt=""/><div>
        <small>{p.style===current.style?'Matching style':p.category}</small><b>{p.name}</b>{money(p.price)}</div>
        <button aria-label={'Add '+p.name+' to bag'} onClick={()=>onAdd(p)}><ShoppingBag size={19}/></button></article>)}</div>
    </section>}
  </section>;
}

function Comparison({before,after,busy,saved,first,label,onFailure,onPersonFailure}) {
  const [mode,setMode]=useState(first==='Original'?'After':'Side by side');
  const [split,setSplit]=useState(48);
  const slide=after && mode==='Slide', pair=after && mode==='Side by side';
  return <>
    <div className={'mr-stage'+(pair?' mr-pair':'')} aria-busy={busy}>
      {before && <img src={before} alt={first} onError={onPersonFailure} className={after && mode==='After'?'mr-hidden':''}/>}
      {after && <img key={after} src={after} alt={(saved?'Saved example of ':'Generated preview of ')+label} onError={onFailure}
        className={mode==='Before'?'mr-hidden':'mr-after'} style={slide?{clipPath:'inset(0 0 0 '+split+'%)'}:{}}/>}
      <span className="mr-tag">{busy?'Processing':after && mode!=='Before'?(saved?'Saved AI example':'AI preview'):first}</span>
      {pair && <div className="mr-caption"><span>{first}</span><span>{label}</span></div>}
      {slide && <><div className="mr-split" style={{left:split+'%'}}><b>↔</b></div>
        <input type="range" aria-label="Reveal original photo" value={split} onChange={e=>setSplit(+e.target.value)}/></>}
      {busy && <div className="mr-scan"/>}
    </div>
    {after && <div className="mr-tabs">{['Before','After','Slide','Side by side'].map(v=>
      <button key={v} aria-pressed={mode===v} onClick={()=>setMode(v)}>
        {v==='Slide'?<SlidersHorizontal size={14}/>:v==='Side by side'?<Columns2 size={14}/>:null}{v}</button>)}</div>}
  </>;
}
