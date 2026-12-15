import assert from 'node:assert/strict';
import test from 'node:test';
import { products, updateShowcaseProduct } from '../src/catalog.js';
import { canTryOn, readModelResult, validatePhoto } from '../src/tryOnService.js';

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
