import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryItem, publicCatalog, reserveOne } from '../src/commerce/inventory.js';

test('first reservation creates a sold-out record for a single catalog item', () => {
  const [item] = publicCatalog([]);
  const snapshot = { id: item.id, exists: false, ref: 'product' };
  assert.equal(inventoryItem(snapshot).price, item.price);
  let saved;
  reserveOne({ create(ref, fields) { assert.equal(ref, snapshot.ref); saved = fields; } }, snapshot, 123);
  assert.equal(saved.stock, 0);
  const doc = { ...snapshot, exists: true, data: () => saved };
  assert.equal(inventoryItem(doc).stock, 0);
  assert.equal(publicCatalog([doc]).find(p => p.id === item.id).stock, 0);
  assert.equal(inventoryItem({ id: 'unknown', exists: false }), undefined);
});

test('stored pricing, visibility and stock take precedence without exposing cost', () => {
  const [a,b] = publicCatalog([]);
  const doc = { id:a.id, exists:true, ref:'product', data:()=>({...a, price:123, cost:40, stock:3}) };
  const result = publicCatalog([doc, { id:b.id, data:()=>({active:false}) }]);
  assert.equal(result.some(p=>p.id===b.id), false);
  const matches = result.filter(p=>p.id===a.id);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].price, 123);
  assert.equal('cost' in matches[0], false);
  reserveOne({ update(ref, data) { assert.equal(data.stock, 2); } }, doc, 123);
});
