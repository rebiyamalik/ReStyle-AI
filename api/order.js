import { inventoryItem, reserveOne } from '../src/commerce/inventory.js';
import { createHash } from 'node:crypto';
import { app, verify, fail } from './_firebase.js';
import { sendOrderEmail } from './_order-email.js';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const itemId = /^[a-zA-Z0-9_-]{1,100}$/;
const requestKey = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verify(req);
    const { items, shipping, requestId, expectedSubtotal } = req.body || {};
    if (!Array.isArray(items) || !items.length || items.length > 20) throw Error('Select between 1 and 20 products');
    const ids = items.map(item => item?.id);
    if (new Set(ids).size !== ids.length || ids.some(id => typeof id !== 'string' || !itemId.test(id)) || items.some(item => item?.quantity !== 1)) {
      throw Error('Invalid cart items');
    }
    if (requestId !== undefined && (typeof requestId !== 'string' || !requestKey.test(requestId))) {
      throw Error('Invalid checkout reference');
    }
    const address = {};
    for (const [field, limit] of Object.entries({ name: 100, phone: 100, city: 100, address: 240 })) {
      const value = shipping?.[field];
      if (typeof value !== 'string' || value.trim().length < 3 || value.trim().length > limit) {
        throw Error('Enter valid delivery details');
      }
      address[field] = value.trim();
    }
    if (shipping.payment !== 'COD') throw Error('Only cash on delivery is supported');

    const firebase = app();
    const db = firebase.firestore();
    const checkoutHash = hash([ids, address, expectedSubtotal]);
    const orders = db.collection('orders');
    const orderRef = requestId ? orders.doc(hash([user.uid, requestId])) : orders.doc();
    const result = await db.runTransaction(async transaction => {
      if (requestId) {
        const existing = await transaction.get(orderRef);
        if (existing.exists) {
          if (existing.get('checkoutHash') !== checkoutHash) throw Error('This checkout reference was already used. Refresh checkout before trying again.');
          return { orderId: orderRef.id, total: existing.get('total') };
        }
      }

      const refs = ids.map(id => db.collection('products').doc(id));
      const documents = await Promise.all(refs.map(ref => transaction.get(ref)));
      let total = 0;
      const lineItems = documents.map((snapshot, index) => {
        const product = inventoryItem(snapshot);
        if (!product || product.active === false || !Number.isInteger(product.stock) || product.stock < 1) {
          throw Error('An item is no longer available');
        }
        if (!Number.isSafeInteger(product.price) || product.price < 1) throw Error('Invalid product pricing');
        total += product.price;
        return {
          id: ids[index], name: product.name, category: product.category || 'Other', price: product.price,
          cost: Number.isFinite(product.cost) ? product.cost : 0, quantity: 1
        };
      });
      if (!Number.isSafeInteger(total)) throw Error('Invalid order total');
      if (expectedSubtotal !== undefined && expectedSubtotal !== total) {
        throw Error('The price changed. Return to your bag and review the updated total.');
      }
      documents.forEach(snapshot => reserveOne(transaction, snapshot, firebase.firestore.FieldValue.serverTimestamp()));
      transaction.create(orderRef, {
        uid: user.uid, email: user.email || '', items: lineItems.map(({ cost, ...item }) => item),
        total, checkoutHash, status: 'Placed', hasPrivateFinancials: true, deliveryFee: null,
        shipping: { ...address, payment: 'COD' },
        notifications: { placed: { status: 'pending', attempts: 0 } },
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      transaction.create(db.collection('orderFinancials').doc(orderRef.id), {
        lineCosts: lineItems.map(item => item.cost), shippingCost: 0, orderExpense: 0
      });
      return { orderId: orderRef.id, total };
    });
    await sendOrderEmail(db, result.orderId, 'placed');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json(result);
  } catch (error) {
    return fail(res, error);
  }
}
