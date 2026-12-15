# ReStyle AI — Not new. Newly yours.

Animated thrift-fashion showcase + explainable ML styling studio, created for an academic machine-learning project.

## Screens
- **Home:** cascading / floating photographic fashion products, animated editorial intro, curated products.
- **Shop:** searchable category collection with prices in PKR, wishlists and unique-item shopping bag.
- **Styling Studio:** female/male illustrated mannequin, outfit layering, style presets, budget slider and content-based suggestions.
- **ML Lab:** feature encodings, actual K-Nearest Neighbors, iterative K-Means and elbow analysis, cosine similarity, ridge-regularized linear price baseline, weighted recommendation scoring and product distribution charts.
- **Admin:** replace public sample photo URLs or add a locally selected small photo, product information and price. Demo edits persist in the same browser.
- **Checkout:** explicitly disabled until a secure authentication, database, inventory and order-processing backend is configured.

## Run
```bash
npm install
npm run dev
npm run build
```

## Technical details
React + Vite + Framer Motion + Recharts + Lucide. All showcase algorithms are implemented in `src/ml.js`; photos and data live in `src/catalog.js`. No AI API bills or inference server needed.

**Important limitations:** Product photos are public third-party Unsplash links (verify licensing / usage before commercial sale). The opening uses animated 2D cards in 3D perspective, not reconstructed 3D garment meshes. Avatar visualizations are artistic clothing silhouettes, *not* measurements or photorealistic try-on. No CNN image embedding model runs yet. Linear regression is only a tiny metadata-based mathematical demonstration, not a validated price estimate. Inventory changes, wishlist and cart are saved in localStorage; they are not shared between customers or devices. Do not accept real orders before connecting a secure order backend.

## Production-readiness roadmap
1. Firebase Auth, Firestore data model and restrictive security rules.
2. Trusted order-creation service with atomic stock reservation and authorization.
3. Admin authentication, edit permissions, image storage, order status and moderation.
4. Vision embeddings / background removal / optionally GPU-based garment try-on.
5. Replace demo photos with original product photography and confirm usage rights.

Vercel Hobby is subject to non-commercial use restrictions. A commercial store needs permitted hosting and a properly configured transactional backend.

Design motion direction inspired by Dribbble references supplied by the project owner; no Dribbble artwork copied.
