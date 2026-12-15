import { createHash } from 'node:crypto';
import { liveMonths } from '../src/commerce/analytics.js';
import { app, verify, fail } from './_firebase.js';
import { orderFinancialData, readOrderFinancials } from './_order-financials.js';

const ORDER_LIMIT = 2000;
const PRODUCT_LIMIT = 1000;
const serializeDate = value => value?.toDate ? value.toDate().toISOString() : null;

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const admin = await verify(req, true);
    const db = app().firestore();
    const asOf = new Date();
    const months = liveMonths(asOf);
    const start = new Date(months[0] + '-01T00:00:00Z');
    const end = new Date(Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth() + 1, 1));
    const collection = db.collection('orders');
    const byDate = field => collection.where(field, '>=', start).where(field, '<', end)
      .orderBy(field, 'desc').limit(ORDER_LIMIT + 1).get();
    const [created, delivered, closed, inventory] = await Promise.all([
      byDate('createdAt'), byDate('deliveredAt'), byDate('closedAt'),
      db.collection('products').limit(PRODUCT_LIMIT + 1).get()
    ]);
    const orderDates = [created, delivered, closed];
    const documents = new Map(orderDates.flatMap(snapshot => snapshot.docs.slice(0, ORDER_LIMIT)).map(doc => [doc.id, doc]));
    const orderDocs = [...documents.values()];
    const financials = await readOrderFinancials(db, orderDocs);
    const orders = orderDocs.map(doc => {
      const data = doc.data();
      const {items,shippingCost,orderExpense} = orderFinancialData(data,financials.get(doc.id));
      const uid = data.uid ? createHash('sha256').update(admin.aud + ':' + String(data.uid)).digest('hex').slice(0, 16) : 'unknown';
      return {
        id: doc.id, uid, status: data.status || 'Placed',
        items: items.map(({ id, name, category, quantity, price, cost }) => ({ id, name, category, quantity, price, cost })),
        total: data.total || 0, deliveryFee: data.deliveryFee ?? 0, discount: data.discount || 0, shippingCost, orderExpense,
        createdAt: serializeDate(data.createdAt), deliveredAt: serializeDate(data.deliveredAt), closedAt: serializeDate(data.closedAt)
      };
    });
    const products = inventory.docs.slice(0, PRODUCT_LIMIT).map(doc => {
      const { name, category, stock, cost, price } = doc.data();
      return { id: doc.id, name, category, stock, cost, price };
    });
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      orders, products, months, asOf: asOf.toISOString(),
      truncated: orderDates.some(snapshot => snapshot.size > ORDER_LIMIT) || inventory.size > PRODUCT_LIMIT
    });
  } catch (error) {
    return fail(res, error);
  }
}
