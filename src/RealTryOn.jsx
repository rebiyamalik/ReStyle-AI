import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, LoaderCircle, Shirt, Sparkles, Upload } from 'lucide-react';
import { money } from './catalog';
import { DEFAULT_MODELS } from './referenceModels';
import { canTryOn, checkLocalRunner, generateTryOn, MODEL_PAGE, validatePhoto } from './tryOnService';

const REFERENCES = { Women: '/try-on/women-reference.png', Men: DEFAULT_MODELS.Men };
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

export default function RealTryOn({ items = [], cart = [] }) {
  const [reference, setReference] = useState('Women');
  const [personFile, setPersonFile] = useState(null);
  const [garmentFile, setGarmentFile] = useState(null);
  const [photoTypeOverride, setPhotoTypeOverride] = useState(null);
  const [chosen, setChosen] = useState(() => new URLSearchParams(window.location.search).get('product'));
  const [broken, setBroken] = useState(() => new Set());
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [showExample, setShowExample] = useState(false);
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
  const person = personFile || REFERENCES[reference];
  const garment = garmentFile || active?.image;
  const photoType = photoTypeOverride ?? (garmentFile ? 'flat-lay' : active?.tryOnPhotoType ?? 'flat-lay');
  const matchingExample = !personFile && !garmentFile && SAVED_EXAMPLES.find(saved =>
    saved.reference === reference && saved.photo === garment && saved.photoType === photoType
  );
  const example = matchingExample || SAVED_EXAMPLES[0];
  const examplePerson = example.reference === 'Women' ? 'female' : 'male';
  const visibleResult = result?.person === person && result?.garment === garment && result?.photoType === photoType;

  useEffect(() => () => pending.current?.abort(), []);

  function clearOutput() {
    setResult(null);
    setError('');
    setStatus('');
    setShowExample(false);
  }

  function selectReference(name) {
    clearOutput();
    setReference(name);
    setPersonFile(null);
  }

  function selectUpload(file, setFile) {
    clearOutput();
    try {
      validatePhoto(file);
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
    try {
      const image = await generateTryOn({ person, garment, photoType, signal: controller.signal, onStatus: setStatus, local: Boolean(localRunner) });
      setResult({ image, person, garment, photoType, label: garmentFile ? 'Uploaded garment' : active.name });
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

  return <section className="section realistic-tryon">
    <p className="eyebrow">VIRTUAL FITTING ROOM</p>
    <h2>Try it on <em>in a photo.</em></h2>
    <p className="sub">Choose a person and a shirt, top, jacket or blazer. The FASHN model generates a new photo showing how the garment might look when worn.</p>
    <div className="realtry-grid">
      <fieldset className="realtry-person" disabled={busy} aria-labelledby="try-person-title">
        <h3 id="try-person-title">Choose a person</h3>
        <div className="realtry-genders">
          {Object.keys(REFERENCES).map(name => <button key={name} type="button"
            className={!personFile && reference === name ? 'active' : ''}
            aria-pressed={!personFile && reference === name}
            onClick={() => selectReference(name)}>{name === 'Women' ? 'Female reference' : 'Male reference'}</button>)}
        </div>
        <div className="realtry-photo">
          {(!personFile || personPreview) && <img src={personFile ? personPreview : person} alt={personFile ? 'Uploaded person' : reference === 'Women' ? 'Original female reference, cropped to recover the photo' : 'Original male reference'}
            onError={() => { selectReference(reference); setError('The uploaded person photo could not be opened.'); }} />}
        </div>
        <PhotoUpload onChange={file => selectUpload(file, setPersonFile)}>Upload a person photo</PhotoUpload>
        <p className="sub">For a sharper result, upload a high-resolution, front-facing photo you have permission to share. {localRunner ? 'Both images are processed on this computer.' : 'Generating sends both images to Hugging Face.'}</p>
      </fieldset>

      <fieldset className="realtry-garment" disabled={busy} aria-labelledby="try-garment-title">
        <h3 id="try-garment-title">Choose a garment</h3>
        {!active && <p className="sub">{chosen ? 'This product photo is unavailable. Pick another item or upload a photo.' : 'Upload a photo to try on a garment.'}</p>}
        <div className="realtry-items">
          {garments.map(product => {
            const selected = !garmentFile && active?.id === product.id;
            return <button key={product.id} type="button" className={selected ? 'active' : ''}
              aria-pressed={selected} onClick={() => { clearOutput(); setChosen(product.id); setGarmentFile(null); setPhotoTypeOverride(null); }}>
              <img src={product.displayImage || product.image} alt="" onError={() => setBroken(previous => new Set([...previous, product.image]))} />
              <span><b>{product.name}</b><small>{product.category} · {money(product.price)}</small></span>
            </button>;
          })}
        </div>
        <PhotoUpload onChange={file => { setPhotoTypeOverride(null); selectUpload(file, setGarmentFile); }}>Upload a garment photo</PhotoUpload>
        {garmentFile && <div className="realtry-garment-upload">
          {garmentPreview && <img src={garmentPreview} alt="Uploaded garment" onError={() => {
            clearOutput(); setGarmentFile(null); setError('The uploaded garment photo could not be opened.');
          }} />}
          <button type="button" onClick={() => { clearOutput(); setGarmentFile(null); setPhotoTypeOverride(null); }}>Remove upload</button>
        </div>}
        {garment && <label className="realtry-photo-type">Garment photo type
          <select value={photoType} onChange={event => { clearOutput(); setPhotoTypeOverride(event.target.value); }}>
            <option value="flat-lay">Garment on its own</option>
            <option value="model">Garment worn by a model</option>
          </select>
        </label>}
        <button className="pill wide" type="button" disabled={!garment || busy || checkingLocal} onClick={generate}>
          {busy ? <LoaderCircle className="realtry-spinner" size={17} aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
          {busy ? 'Generating try-on…' : 'Generate try-on'}
        </button>
        <p className="sub">Use one garment per image. A clear product photo gives the model more detail to work with.</p>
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

      <section className="realtry-result" aria-labelledby="try-result-title">
        <h3 id="try-result-title">{visibleResult ? 'Your generated try-on' : showExample ? 'Saved model example' : 'Your try-on result'}</h3>
        <div className="realtry-canvas" aria-busy={busy}>
          {visibleResult && resultPreview ? <img src={resultPreview} alt={`AI-generated try-on for ${result.label}`} />
            : showExample ? <img src={example.path} alt={`Saved AI-generated image of the ${examplePerson} reference wearing the ${example.garment}`} />
            : <div><Shirt size={42} aria-hidden="true" /><p>{busy ? 'A new image will appear when the model finishes.' : 'Your generated image will appear here.'}</p></div>}
        </div>
        <div className="realtry-status" role="status">{status}{visibleResult && 'Try-on image ready.'}</div>
        {busy && <button className="realtry-text" type="button" onClick={stopWaiting}>Stop waiting</button>}
        {error && <div className="realtry-error" role="alert">{error}</div>}
        {visibleResult && resultPreview && <a className="pill" href={resultPreview} download={'restyle-try-on.' + result.image.type.split('/')[1]}>
          <Download size={16} aria-hidden="true" /> Download image
        </a>}
        {showExample && <p className="sub">Previously generated with {example.model} using the {examplePerson} reference and the {example.garment}.</p>}
        {!visibleResult && !busy && <button className="realtry-text" type="button" onClick={() => setShowExample(!showExample)}>
          {showExample ? 'Hide saved example' : matchingExample ? 'View the saved result for this pair' : 'View a saved AI example'}
        </button>}
        <p className="sub">Style visualization only. The result can change garment details and cannot predict fit or sizing.</p>
        <a className="realtry-source" href={MODEL_PAGE} target="_blank" rel="noreferrer">
          Open the Hugging Face model <ExternalLink size={14} aria-hidden="true" />
        </a>
      </section>
    </div>
  </section>;
}
