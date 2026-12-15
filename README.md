# ReStyle AI — Sustainable Fashion + Machine Learning + Business Intelligence

ReStyle AI is a React/Vite website combining an animated cream-and-plum thrift shop, photographic try-on, a mathematical machine-learning campus, and commerce analytics.

## Competition links

- **Shop:** /shop
- **Photo try-on:** /studio (also /real-tryon)
- **MATH 461 Campus:** /campus
- **Advanced Math Campus:** /math-campus
- **Private sales, inventory and order management:** /admin
- **Customer account:** /account
- **Checkout:** /checkout

## Sales presentation and financial assumptions

The administrator signs in at `/admin` to view live Firebase sales, order management, graphs, and CSV exports. A separate **Sample data** option under the same admin sign-in uses simulated January–December 2025 sales and assumed monthly overhead. Sample orders are never written to live inventory or orders.

The private dashboard uses 12 UTC calendar months including this month to date. Forecast training excludes the incomplete current month. Delivered orders are reported by delivery date. Returned or cancelled orders use their closure date when available. Other orders use their creation date. A returned order is excluded from recognized sales in this operational report. For accounting with historical refund entries, retain the original sale and record a separate dated refund in the ledger.

- **Net sales** includes delivered merchandise revenue after recorded discounts and collected delivery fees. **COGS** is the acquisition cost recorded on delivered line items.
- **Gross profit** is net sales minus COGS. **Recorded profit or loss** further subtracts shipping, other recorded order expenses and any modeled overhead. Live estimates omit overhead, taxes and other expenses whenever they have not been recorded.
- The dashboard includes gross and recorded-profit margins, AOV, repeat purchase, returns, cancellations, stock value, product-level gross profitability and actionable sales experiments. Product gross profit does not allocate order expenses.
- Compare the recommendation against a baseline with a small test. Forecasting uses a linear trend with a time-ordered holdout, reporting MAE and RMSE. The what-if calculator uses unit contribution to compute break-even.

Historical item acquisition costs are copied to each order. Cancelling or returning unique-stock orders restores available inventory through a transaction.

## Enable real orders and private administration

The storefront can be demonstrated on the free Vercel deployment without Firebase. Live checkout and private dashboards require a Firebase project controlled by the store owner.

1. In a dedicated Firebase project, enable Email/Password sign-in and provision Cloud Firestore on the Spark plan. Add the deployed domain to Firebase Authentication → Authorized domains.
2. Add the four `VITE_FIREBASE_*` public web configuration variables from `.env.example` to the existing Vercel project. Add `FIREBASE_SERVICE_ACCOUNT_JSON` or the three individual server-only variables from that file as sensitive Vercel secrets. Redeploy after changing the build-time variables.
3. Publish the repository's `firestore.rules` to that project with `firebase deploy --only firestore:rules --project <project-id>`. The public catalog API returns product listings without acquisition costs. Firestore clients can read their own orders. Direct inventory access, writes and analytics are admin-restricted.
4. Create the admin user in the dedicated project. From a trusted terminal with Google Application Default Credentials and permissions to manage Firebase Auth, run `node scripts/grant-admin.mjs <project-id> <email>`. Then sign out and back in. The script preserves any existing custom claims.
5. The built-in catalog accepts COD orders at the initial price and quantity in `src/catalog.js`. The first reservation creates the product record in the order transaction. Existing Firestore records take priority. Set stock to zero or active to false to withdraw a built-in product. Deleting its record restores its initial listing. Confirm availability before dispatch and record actual costs for accurate reporting. Preserve existing live orders while importing any historical records.
6. Verify ordering and server-side inventory reservation with a known test account and a test product. Check that cancellation or return restores stock and that delivered revenue and expenses appear in the private report.

### Cash on delivery and owner emails

1. A signed-in customer orders products from live inventory. The server checks the current price and stock, then reserves units and creates the order transactionally. The customer sees the new order and its payment summary under **Orders**.
2. In **Admin → Business Intelligence → Live orders and payments**, contact the customer to agree the delivery fee. Record the fee when confirming, including zero when delivery is free. Dispatch after confirmation.
3. At delivery, record the cash actually collected. The app checks it equals the item subtotal plus the quoted fee before marking the order delivered and including it in live sales. Record courier expenses separately from the fee paid by the customer. If an order is returned, record the cash refund when it is paid.
4. The site attempts two owner notifications, one when the order is placed and one when cash is recorded. Both go to **rebiyaismail86@gmail.com**. The email includes the items, payment totals and a link to the private order. Delivery contact details stay in admin.
5. To enable Gmail delivery, create a [Google app password](https://support.google.com/accounts/answer/185833) for that Gmail account and save it as Vercel's **sensitive Production** variable `ORDER_GMAIL_APP_PASSWORD`. Redeploy, then use **Retry email** next to a pending or failed notification. Existing orders and payment records remain saved if email delivery is unavailable.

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

## Free tools for product visuals

Use [Gemini image editing](https://support.google.com/gemini/answer/14286560) to clean the background or lighting of a product photo you own. The free Gemini app is subject to usage limits. Try: “Replace the background with pure white and apply even studio lighting. Preserve the exact fabric, color, silhouette, stitching, labels and condition.” Compare the output with the original before publishing. This produces a still image, and generative edits can change product details.

For a rotatable 3D asset, use [Blender](https://www.blender.org/) for modeling, animation and GLB export. [TripoSR](https://github.com/VAST-AI-Research/TripoSR) is an MIT-licensed option for estimating a mesh from one photo with compatible hardware. Inspect the unseen sides and actual material details before showing it to customers. Multiple well-lit views of the real garment provide better evidence than a single render. The website currently uses original catalog images with CSS perspective and motion and respects the reduced-motion setting.

## Academic integrity

AI tools assisted with implementation. The student must independently test and explain methods and identify original contributions for the CASPAM MATH 461 competition. The sample business dataset is synthetic, sample public photos should be replaced with owned or licensed photos before commercial use, and the app is not a certified accounting or fitting tool.
