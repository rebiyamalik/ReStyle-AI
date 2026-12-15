export const MODEL_PAGE = 'https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5';
const MODEL_ORIGIN = 'https://fashn-ai-fashn-vton-1-5.hf.space';
const API = MODEL_ORIGIN + '/gradio_api';
const LOCAL_API = 'http://127.0.0.1:7865';
const SUPPORTED = new Set(['shirts', 'tops', 'jackets', 'blazers']);
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export function canTryOn(product) {
  const image = product?.image;
  return typeof product?.category === 'string' && SUPPORTED.has(product.category.trim().toLowerCase()) &&
    typeof image === 'string' && (/^\/(?!\/)/.test(image) || /^https:\/\//i.test(image));
}

export function validatePhoto(blob) {
  if (!IMAGE_TYPES.has(blob.type) || !blob.size || blob.size > MAX_IMAGE_BYTES) {
    throw new Error('Use a JPG, PNG or WebP image up to 8 MB.');
  }
}

function modelError(status, detail = '') {
  if (status === 429 || /quota|zero.?gpu|rate limit|queue.*full/i.test(detail)) {
    const error = new Error('The shared GPU has reached its usage limit. Try local inference or sign in to the model demo on Hugging Face.');
    error.name = 'TryOnQuotaError';
    return error;
  }
  if ([502, 503, 504].includes(status)) {
    return new Error('The model is temporarily unavailable. Wait a moment and try again.');
  }
  return new Error('The model could not complete this try-on. Try a clear, front-facing person photo and one visible garment, or try again later.');
}

async function request(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    if (options.signal.aborted) throw options.signal.reason;
    throw new Error('Could not reach the try-on service. Check your connection and try again.');
  }
  if (!response.ok) throw modelError(response.status, await response.text());
  return response;
}

async function loadPhoto(photo, label, signal) {
  try {
    const response = photo instanceof Blob ? null : await fetch(photo, { signal });
    if (response && !response.ok) throw new Error();
    const blob = response ? await response.blob() : photo;
    validatePhoto(blob);
    const bitmap = await createImageBitmap(blob);
    bitmap.close();
    return blob;
  } catch {
    if (signal.aborted) throw signal.reason;
    throw new Error(`The ${label} photo could not be opened. Choose a different photo or upload a JPG, PNG or WebP up to 8 MB.`);
  }
}

export function readModelResult(message, inputPaths) {
  if (!message.success) throw modelError(0, String(message.output?.error || message.title || ''));
  try {
    const [file] = message.output.data;
    const url = new URL(file.url, MODEL_ORIGIN);
    const outputPath = decodeURIComponent(url.pathname.slice('/gradio_api/file='.length));
    if (file.meta?._type === 'gradio.FileData' &&
        url.origin === MODEL_ORIGIN &&
        url.pathname.startsWith('/gradio_api/file=/tmp/gradio/') &&
        outputPath === file.path && !inputPaths.includes(file.path)) {
      return url.href;
    }
  } catch {
    // Invalid or incomplete model output is handled below.
  }
  throw new Error('The model returned no usable try-on image. Try generating again.');
}

async function waitForResult(response, eventId, inputPaths, onStatus) {
  if (!response.body) throw modelError(0);
  const stream = response.body.pipeThrough(new TextDecoderStream());
  let buffer = '';
  for await (const chunk of stream) {
    buffer = (buffer + chunk).replaceAll('\r\n', '\n');
    let boundary;
    while ((boundary = buffer.indexOf('\n\n')) !== -1) {
      const event = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const data = event.split('\n').find(line => line.startsWith('data:'));
      if (!data) continue;
      const message = JSON.parse(data.slice(5));
      if (message.event_id !== eventId) continue;
      if (message.msg === 'process_completed') return readModelResult(message, inputPaths);
      if (message.msg === 'process_starts') onStatus('The model is generating your try-on…');
      if (message.msg === 'unexpected_error') throw modelError(0, String(message.message || ''));
    }
  }
  throw new Error('The model closed the queue before returning a try-on. Try again.');
}

async function localRequest(path, options) {
  try {
    return await fetch(LOCAL_API + path, { ...options, cache: 'no-store', credentials: 'omit' });
  } catch (error) {
    if (options.signal.aborted) throw options.signal.reason;
    throw new Error('Could not connect to the ReStyle local runner. Start it on this computer and allow local network access if your browser asks.');
  }
}

export async function checkLocalRunner(signal) {
  const response = await localRequest('/health', { signal });
  if (!response.ok) throw new Error('The ReStyle local runner is unavailable.');
  const status = await response.json();
  if (status.model !== 'fashn-vton-1.5') throw new Error('The ReStyle local runner is unavailable.');
  return status;
}

async function readOutput(response, signal) {
  const image = await response.blob();
  if (!IMAGE_TYPES.has(image.type) || !image.size) {
    throw new Error('The try-on image could not be downloaded. Try again.');
  }
  try {
    const bitmap = await createImageBitmap(image);
    bitmap.close();
  } catch {
    throw new Error('The model returned an unreadable image. Try again.');
  }
  signal.throwIfAborted();
  return image;
}

export async function generateTryOn({ person, garment, photoType, signal, onStatus, local = false }) {
  onStatus('Checking both photographs…');
  const [personPhoto, garmentPhoto] = await Promise.all([
    loadPhoto(person, 'person', signal),
    loadPhoto(garment, 'garment', signal)
  ]);
  const photos = new FormData();
  if (local) {
    photos.append('person', personPhoto);
    photos.append('garment', garmentPhoto);
    photos.append('photo_type', photoType);
    onStatus('Your computer is generating the try-on. CPU inference can take several minutes…');
    const response = await localRequest('/try-on', {
      method: 'POST', headers: { 'X-ReStyle-Local': '1' }, body: photos, signal
    });
    if (response.status === 409) throw new Error('The local runner is already generating an image. Try again when it finishes.');
    if ([400, 413].includes(response.status)) {
      const { detail } = await response.json();
      throw new Error(detail);
    }
    if (!response.ok) throw new Error('The local model could not finish. Check the runner terminal and try again.');
    return readOutput(response, signal);
  }
  photos.append('files', personPhoto, 'person.' + personPhoto.type.split('/')[1]);
  photos.append('files', garmentPhoto, 'garment.' + garmentPhoto.type.split('/')[1]);

  onStatus('Uploading your photos to Hugging Face…');
  const uploaded = await request(API + '/upload', { method: 'POST', body: photos, signal });
  const paths = await uploaded.json();
  if (!Array.isArray(paths) || paths.length !== 2 || paths.some(path => typeof path !== 'string')) {
    throw new Error('The model did not accept both photos. Try again.');
  }
  const files = paths.map(path => ({ path, meta: { _type: 'gradio.FileData' } }));
  const configuration = await request(MODEL_ORIGIN + '/config', { signal });
  const { dependencies } = await configuration.json();
  const endpoint = dependencies?.find(dependency => dependency.api_name === 'try_on');
  if (!Number.isInteger(endpoint?.id)) {
    throw new Error('The try-on model is temporarily unavailable. Try again later.');
  }
  const session = crypto.randomUUID().replaceAll('-', '');
  const job = await request(API + '/queue/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: [...files, 'tops', photoType, 28, 1.5, 42, true],
      fn_index: endpoint.id,
      session_hash: session
    }),
    signal
  });
  const { event_id: eventId } = await job.json();
  if (typeof eventId !== 'string' || !/^[a-f0-9]{32}$/i.test(eventId)) {
    throw new Error('The model did not start a try-on. Try again.');
  }

  onStatus('Waiting for a turn on the shared GPU…');
  const events = await request(API + '/queue/data?session_hash=' + session, { signal });
  const result = await waitForResult(events, eventId, paths, onStatus);
  return readOutput(await request(result, { signal }), signal);
}
