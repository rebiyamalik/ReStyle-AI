import { app, fail } from './_firebase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const snapshot = await app().firestore().collection('products').get();
    const products = snapshot.docs.flatMap(doc => {
      const { active, name, category, price, stock, condition, color, style, gender, image, tryOnPhotoType } = doc.data();
      return active === false ? [] : [{
        id: doc.id, name, category, price, stock, condition, color, style, gender, image, tryOnPhotoType
      }];
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ products });
  } catch (error) {
    return fail(res, error);
  }
}
