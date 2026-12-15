import assert from 'node:assert/strict';
import test from 'node:test';
import { products, updateShowcaseProduct } from '../src/catalog.js';
import { canTryOn, checkLocalRunner, generateTryOn, readModelResult, validatePhoto } from '../src/tryOnService.js';

const origin = 'https://fashn-ai-fashn-vton-1-5.hf.space';
const person = '/tmp/gradio/person/person.jpeg';
const garment = '/tmp/gradio/garment/garment.webp';
const output = '/tmp/gradio/output/image.webp';
const result = path => ({
  success: true,
  output: { data: [{ path, url: origin + '/gradio_api/file=' + path, meta: { _type: 'gradio.FileData' } }] }
});

test('only upper-body products with valid image URLs can enter try-on', () => {
  const garments = products.filter(canTryOn);
  assert.deepEqual(new Set(garments.map(item => item.category)), new Set(['Jackets', 'Shirts', 'Tops', 'Blazers']));
  assert.equal(canTryOn({ category: 'Shirts' }), false);
  assert.equal(canTryOn({ category: 'Tops', image: '//other.example/image.png' }), false);
  assert.equal(canTryOn({ category: 'Jewellery', image: '/photo.png' }), false);
});

test('cached placeholders are removed while replacement inventory photos are retained', () => {
  const placeholder = { id: 'own-mens-jacket', pricePending: true, image: '/products/men-charcoal-jacket.webp' };
  assert.equal(updateShowcaseProduct(placeholder), null);
  const updated = { ...placeholder, image: 'https://example.com/updated.jpg' };
  assert.deepEqual(updateShowcaseProduct(updated), updated);
});

test('a model output is accepted only from the expected Space and output slot', () => {
  assert.equal(readModelResult(result(output), [person, garment]), origin + '/gradio_api/file=' + output);
  for (const input of [person, garment]) {
    assert.throws(() => readModelResult(result(input), [person, garment]), /no usable/);
  }
  const foreign = result(output);
  foreign.output.data[0].url = 'https://example.com/gradio_api/file=' + output;
  assert.throws(() => readModelResult(foreign, [person, garment]), /no usable/);
  assert.throws(() => readModelResult({ success: true, output: { data: [] } }, []), /no usable/);
});

test('ZeroGPU exhaustion becomes a clear error without a result', () => {
  assert.throws(() => readModelResult({
    success: false,
    output: { error: 'You have exceeded your ZeroGPU runs limit.' }
  }, [person, garment]), /shared GPU has reached/);
});

test('photos must be nonempty supported image formats up to 8 MB', () => {
  assert.doesNotThrow(() => validatePhoto(new Blob(['image'], { type: 'image/webp' })));
  assert.throws(() => validatePhoto(new Blob(['<svg/>'], { type: 'image/svg+xml' })), /JPG, PNG or WebP/);
  assert.throws(() => validatePhoto(new Blob([], { type: 'image/jpeg' })), /JPG, PNG or WebP/);
  assert.throws(() => validatePhoto(new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: 'image/png' })), /8 MB/);
});


test('local mode submits both photos only to the connected loopback runner', async t => {
  const runner = 'http://127.0.0.1:7865';
  const photo = new Blob(['test-image'], { type: 'image/png' });
  const calls = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'omit');
    if (url === runner + '/health') {
      return Response.json({ model: 'fashn-vton-1.5', device: 'cpu', busy: false });
    }
    assert.equal(url, runner + '/try-on');
    assert.equal(options.headers['X-ReStyle-Local'], '1');
    assert.equal(options.body.get('photo_type'), 'model');
    assert.equal(options.body.get('person').size, photo.size);
    assert.equal(options.body.get('garment').size, photo.size);
    return new Response(new Blob(['test-output'], { type: 'image/webp' }));
  });
  globalThis.createImageBitmap = async () => ({ close() {} });
  t.after(() => { delete globalThis.createImageBitmap; });
  const signal = new AbortController().signal;
  assert.equal((await checkLocalRunner(signal)).device, 'cpu');
  const result = await generateTryOn({
    person: photo, garment: photo, photoType: 'model', signal, onStatus: () => {}, local: true
  });
  assert.equal(result.type, 'image/webp');
  assert.equal(calls.mock.callCount(), 2);
});
