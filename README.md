# ReStyle AI — Sustainable Fashion + Machine Learning + Business Intelligence

ReStyle AI is a React/Vite website combining an animated thrift shop, a mathematical machine-learning campus, interactive garment styling, and an administrator commerce analytics system.

## Competition links

- **Shop:** /shop
- **MATH 461 Campus:** /campus
- **Advanced Math Campus:** /math-campus
- **Business Intelligence (demo):** /admin
- **Customer account:** /account
- **Checkout:** /checkout

## Business analytics — implemented in code

- Reproducible, explicitly labeled synthetic sample orders for judges (not genuine purchases).
- Delivery-based recognized revenue and approximate profit from item acquisition costs, delivery and other order expenses.
- Sales trends, category performance, stock, average order value and cancellation metrics.
- Customer segmentation using iterative K-Means on normalized purchase frequency and spend.
- Simple trend forecasting with a time-ordered holdout, MAE and RMSE.
- Editable price, acquisition cost, units and expense simulator, with break-even calculation.
- CSV export of monthly and category aggregates.
- Secure `/api/analytics`: Firebase ID token verification plus an `admin: true` custom claim. Only pseudonymized customer identifiers and non-identifying order metrics are returned.

### Financial assumptions

Only *Delivered* cash-on-delivery orders count as earned revenue. Placed, Confirmed, Dispatched and Cancelled orders do not count toward recognized revenue. Returned orders are excluded. Profit = delivered revenue − item acquisition cost − delivery costs − other recorded order expenses. Unrecorded operating expenses, tax, payment charges, refunds and losses mean that the dashboard is an **estimate**, not certified accounting. Inventory cost is stock quantity × recorded acquisition cost.

Historical item acquisition costs are copied into each order's line items so later product-cost edits do not rewrite historic gross profit. A returned/cancelled unique-stock order restores available inventory using a server transaction.

## Enable real orders and private administration

**These capabilities cannot be used as a real store until configured.** The dedicated ReStyle AI Firebase project must be provisioned by its owner. Neither your existing Firebase site nor its data should be reused.

1. Create a **separate Firebase project**, enable Email/Password sign-in and create Firestore in the proper region.
2. In Vercel Project Settings → Environment Variables, configure `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, plus server-only `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`). Never commit private credentials. Use restricted roles and rotate credentials if leaked.
3. Publish `firestore.rules` to Firestore. It allows public product reads and only the owner to read their own order; client writes are denied. API functions use the Admin SDK after token verification.
4. Register the intended administrator with Firebase Auth. A trusted project owner must assign `admin:true` as a Firebase custom claim (never from an ordinary user-facing UI). Sign out and sign back in to refresh the ID token.
5. Sign in as admin, open /admin, and upload **real stock** with a public HTTPS photo, selling price, acquisition cost and available quantity. The sample images are not stock and cannot be ordered in configured mode.
6. Use a test customer account to place a cash-on-delivery order, confirm its server-verified price and stock reservation; test duplicate orders, cancellation stock restoration and delivery status. Record real order expenses and check analytics before public launch.
7. Verify product photo ownership, shipping arrangements, returns policy and marketplace legal obligations. **Vercel Hobby may not be used for commercial production**; choose hosting permitted for commercial use if selling items.

The customer may order only while signed in and only for products existing in the shared backend. Checkout computes total from Firestore, never trusting browser-supplied prices, and uses a transaction to reserve stock. Orders remain in status Placed pending admin handling.

## Machine learning

- `src/Campus.jsx` and `src/campus/MathCampus.jsx` contain course concepts, interactive 2D and 3D experiments, held-out model evaluation, model comparisons, 34 assessment questions, Python examples and datasets.
- `src/commerce/analytics.js` implements transparent business calculations and demonstration sales analytics.
- Model examples are educational. The forecast uses a simplistic linear trend and may not account for seasonal effects. Small synthetic datasets cannot establish commercial predictive accuracy.
- Optional real image try-on depends on an external hosted model and GPU availability; results are not guaranteed.

## Run and test

```bash
npm install
npm test
npm run dev
npm run build
```

Automated tests in `tests/` cover core campus algorithms and business analytics calculations. End-to-end live order tests require a configured private backend.

## Academic integrity

AI tools assisted with implementation. The student must independently test and explain methods and identify original contributions for the CASPAM MATH 461 competition. The sample business dataset is synthetic, sample public photos should be replaced with owned or licensed photos before commercial use, and the app is not a certified accounting or fitting tool.
