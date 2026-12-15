# ReStyle AI — Sustainable Fashion + Machine Learning + Business Intelligence

ReStyle AI is a React/Vite website combining an animated thrift shop, a mathematical machine-learning campus, interactive garment styling, and an administrator commerce analytics system.

## Competition links

- **Shop:** /shop
- **Photo try-on:** /studio (also /real-tryon)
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
## Photo try-on

Choose one of the two repository references or upload a front-facing person photo, then choose a shop product or upload a garment photo. The studio sends both photos directly to the [official FASHN VTON v1.5 Space](https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5) when you generate. ReStyle does not store the uploads in Firebase. The model receives its `tops` category for shirts, tops, jackets and blazers. Use a single garment photographed on its own or worn by a model, and select the matching photo type. Output is a visual simulation and can change the garment's shape, colors, and details.

The former IDM-VTON setup relied on anonymous shared GPU capacity, passed a nested editor input through the client, and could mistake a generic URL in the response for a valid result. Several demo products referenced missing files and one bundled JPEG had corrupt scan data. The original reference bytes are still in `src/referenceModels.js`. The studio displays a losslessly saved PNG of the intact upper portion of the female reference. The local sample garment photos derive from the existing Unsplash catalog images. The folded shirt photo is cropped to a single shirt and tie. Items with missing placeholder assets are removed from the demo catalog, while Firestore inventory continues to load through the existing integration.

Both [IDM-VTON](https://huggingface.co/spaces/yisol/IDM-VTON) and the FASHN showcase run on [Hugging Face ZeroGPU](https://huggingface.co/docs/hub/spaces-zerogpu). Live requests succeeded when capacity was available. The FASHN queue also returned an explicit anonymous quota-exhausted error. Signing in on Hugging Face gives access to the account's free allowance on its demo page. ReStyle's public integration is anonymous and has no API credential or paid fallback. For a presentation, **View a saved AI example** opens a previously generated IDM-VTON result using the male reference and Terracotta Bomber Jacket. Selecting the male reference and Cream Knit Top also gives access to a previously generated FASHN result for that pair. The female reference and Blue Tailored Blazer have a saved result generated by the local CPU runner. Saved images are labeled with their inputs and model.

### Run try-on on your computer

The studio can connect to the open-source FASHN model running on the same computer as your browser. It uses a loopback-only server and sends your person and garment photos to that server when local mode is selected. After the initial model downloads, inference can run offline. A CUDA GPU is faster. CPU generation can take several minutes and needs substantially more memory than the model file sizes. CPU mode defaults to 16 sampling steps at a smaller resolution and took about seven minutes on a four-core test environment. Pass `--cpu-full-resolution` to use the upstream resolution at a higher compute cost.

Use Python 3.12 and run these commands in a terminal:

```bash
git clone https://github.com/fashn-AI/fashn-vton-1.5.git
cd fashn-vton-1.5
git checkout 194a30deb69ebf9acc445a13a8695a0d85aa16ea
python -m venv .venv
source .venv/bin/activate
python -m pip install -e . fastapi uvicorn python-multipart
```

On a CPU-only computer, replace the CUDA packages. On a GPU computer, install PyTorch for your CUDA version per the [upstream setup instructions](https://github.com/fashn-AI/fashn-vton-1.5#local-installation).

```bash
python -m pip uninstall -y onnxruntime-gpu torch torchvision
python -m pip install torch==2.8.0 torchvision==0.23.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install onnxruntime
```

Download the weights and start the runner. The first setup downloads several gigabytes of weights and dependencies.

```bash
python scripts/download_weights.py --weights-dir ./weights
python /path/to/ReStyle-AI/inference/local_tryon.py --weights ./weights
```

With the runner active, visit the [try-on studio](https://restyle-ai-gamma.vercel.app/studio) in a desktop browser on the same computer. Open **Run try-on on your computer**, select **Connect to local runner**, and allow local network access if prompted. When connected, generate as usual. To use a local checkout, start Vite at its default port 5173. The service listens at `127.0.0.1:7865` and accepts generation requests from the configured production origin and local Vite. Vercel serves the web app and its existing store APIs. Public live inference still relies on the Hugging Face shared GPU for visitors without a local runner.

## Run and test

```bash
npm ci
npm test
npm run dev
npm run build
```

Automated tests in `tests/` cover core campus algorithms, business analytics calculations and the try-on input and output contract. End-to-end live order tests require a configured private backend.

## Academic integrity

AI tools assisted with implementation. The student must independently test and explain methods and identify original contributions for the CASPAM MATH 461 competition. The sample business dataset is synthetic, sample public photos should be replaced with owned or licensed photos before commercial use, and the app is not a certified accounting or fitting tool.
