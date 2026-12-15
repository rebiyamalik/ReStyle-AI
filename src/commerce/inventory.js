import { products } from '../catalog.js';

const defaults = new Map(products.map(item => [item.id, item]));

// An existing record always wins, including zero stock and inactive items.
export function inventoryItem(snapshot) {
  return snapshot.exists ? snapshot.data() : defaults.get(snapshot.id);
}

export function publicCatalog(documents) {
  const inventory = new Map(defaults);
  for (const doc of documents) inventory.set(doc.id, doc.data());
  return Array.from(inventory).flatMap(([id, item]) => {
    if (item.active === false) return [];
    const { name, category, price, stock, condition, color, style, gender, image, displayImage, tryOnPhotoType } = item;
    return [{ id, name, category, price, stock, condition, color, style, gender, image, displayImage, tryOnPhotoType }];
  });
}

// Called only after stock and price checks, inside the order transaction.
export function reserveOne(transaction, snapshot, updatedAt) {
  const product = inventoryItem(snapshot);
  const change = { stock: product.stock - 1, updatedAt };
  if (snapshot.exists) transaction.update(snapshot.ref, change);
  else {
    const { id, ...fields } = product;
    transaction.create(snapshot.ref, { ...fields, active: true, ...change });
  }
}
