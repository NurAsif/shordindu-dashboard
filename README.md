# Shordindu Dashboard: README

A static web dashboard plus a small free backend in your own Google account (Apps Script). Two roles:

| Role | Opens | Can do |
|---|---|---|
| **Admin** (you) | `admin.html` on your own computer | Pulls data from the Google Sheet / CSV files, builds `data.json` |
| **Viewer** (colleagues) | `index.html` on the web host | Only views. Never touches the sheet |

Viewers see whatever is inside `data.json`. The Google Sheet is never exposed to them.

## Files

| File | Purpose | Edit it to… |
|---|---|---|
| `config.js` | Outlets, thresholds (winner / dead stock / high return), geography rules, name aliases, company name | Change business rules. **Start here.** |
| `index.html` | Viewer page shell (tabs) | Add or rename a tab button |
| `app.js` | All viewer logic. Sections are numbered in the top comment: helpers, data model, Overview, Design Explorer, Saree, Geography, startup | Change charts, tables, calculations |
| `style.css` | Colours and layout (used by both pages) | Change look and feel |
| `Code.gs` | Backend (paste into Google Apps Script, not uploaded to the host). Reads the sheets, checks the password, stores the data | Change sources, rules, password |
| `admin.html` | Fallback offline data builder (own computer only) | Same rules as Code.gs |
| `bd-geo.js` | Bangladesh district map shapes (do not edit) | Replace only if you want different boundaries |
| `data.json` | The data the viewer shows (generated, do not edit by hand) | Re-generate with admin.html |

## One-time setup: backend (so nobody has to download or upload data)

The backend (`Code.gs`) runs inside your Google account. It reads your Google Sheets itself (no "Anyone with the link" sharing needed), checks the admin password, and saves the result in one file in your Google Drive. Viewers open the site and get that data automatically.

1. Go to https://script.google.com → **New project** → delete the sample code → paste the whole of `Code.gs`.
2. Near the top, change `ADMIN_PASSWORD` to your own password. The two workbook IDs and tab names are already filled in (Inventory "Analysis" workbook: `Action Table`, `Product Table`; Delivery workbook: `Cleaned_Location_26`).
3. **Deploy → New deployment → type: Web app → Execute as: Me → Who has access: Anyone → Deploy.** Google asks you to allow access to Sheets and Drive: allow it (you may need "Advanced → Go to project").
4. Copy the **Web app URL** (ends with `/exec`) and paste it into `config.js` as `apiUrl`.
5. Upload `index.html`, `app.js`, `config.js`, `style.css`, `bd-geo.js` (and optionally `data.json`) to your host.
6. Open the site → **Admin** tab → enter your password → **Update data now**. The dashboard now shows fresh data for everyone.

Optional automatic refresh: in Apps Script open **Triggers → Add trigger → function `refresh` → time-driven → every day (or every hour)**. Then you never need to press the button.

If you change `Code.gs` later: **Deploy → Manage deployments → edit → New version** (the URL stays the same).

Privacy: the web-app URL returns the dashboard data (counts only, no customer names or phone numbers) to anyone who has the URL. The password protects *updating*, not viewing. For private viewing put the website itself behind a login (see Hosting).

## Updating without the backend (fallback)

`admin.html` still works on your own computer: load the sheets or CSV files, build `data.json`, and upload it next to `index.html`. The dashboard uses `data.json` when `apiUrl` is empty or the backend cannot be reached.

## Hosting

Upload `index.html`, `app.js`, `config.js`, `style.css`, `bd-geo.js` (and optionally `data.json`) to any static host (Netlify, GitHub Pages, Cloudflare Pages, Firebase Hosting, your own server). **Do not upload `admin.html`.** Keep it on your computer.

`data.json` contains product, stock and delivery numbers. If these are confidential, put the site behind a login (Cloudflare Access, Netlify password protection, or HTTP basic auth). The dashboard itself has no password screen: a password in browser code is not real security.

The page loads Chart.js from cdnjs.cloudflare.com and fonts from Google Fonts, so viewers need internet access. Opening `index.html` by double-click will not load `data.json` (browser security); use the host, or the "choose file" fallback shown on the page.

## How the numbers are calculated

All rows with `Category = A` (outlets ignored). Two sheets feed the dashboard:

| What you see | Comes from |
|---|---|
| **Stock** | Product Table column **A** (the Category A count, column N) |
| **Actual delivery** (per design, product, SKU, totals) | Product Table **Total Delivery** |
| **Not delivered** (delivery return) | Action Table: Stock In rows with Return Type `Delivery Return` (or Operation Type `Delivery Return`) |
| **Parcel return** (customer returned) | Action Table: Stock In rows with Return Type `Parcel` |
| **Kept by customers** | Actual delivery − Parcel return |
| **Delivery out** | Actual delivery + Not delivered |
| **Daily / weekly / monthly / yearly demand, forecast, weekly design trend** | Action Table (Delivery Out minus Delivery Return per day) |
| **Order stitch** | Action Table: Operation Type `Order Stitch`, Stock **In** (this equals the Product Table "Order Stitch" column exactly) |
| **Net sales (est.)** | Kept by customers × SKU price |
| **Sell-through** | kept by customers ÷ (kept + stock) |

Meaning of the words (example: 10 pieces handed to the delivery team, 8 delivered):
- **Delivery out** = 10, stock handed to the delivery team (Stock Out, Operation Type `Delivery`).
- **Not delivered** = 2. The team brings them back; booked as Stock In `Delivery Return`, so they are in stock again.
- **Actual delivery** = 10 − 2 = 8 (same as the Product Table "Total Delivery").
- **Parcel return** = the customer received a piece and returned it later (size, quality or other issue); booked as Stock In with Return Type `Parcel`. If one comes back, kept by customers = 8 − 1 = 7.

The dashboard's **How it works** tab shows this example and lets you trace any real SKU, with a check against the Product Table.

Notes:
- The totals by time (charts) come from the Action Table, the totals by product come from Total Delivery. They differ by about 0.3% (30 pieces of 9,862) because a few SKUs differ between the two in your sheet.
- **Design** = the SKU prefix (`SD` plus digits). One design can have Jama, Payjama, Orna, Inner, Saree and Blouse SKUs; the Design Explorer splits them. Product type comes from the Product Table `Type` column.
- **Status labels** (Winner, Restock, Dead stock, High parcel return, Slow, Normal) use the numbers in `config.js → rules`. Dead stock is checked first, then High return, Restock, Winner.
- **Forecast**: four simple methods (last week, 4-week average, exponential smoothing, linear trend), each tested on the last 6 full weeks. With only a few months of history it cannot see seasons (Eid, Puja, sales).
- Dates are read as `YYYY-MM-DD`, `M/D/YYYY` or `D-Mon-YYYY`. Weeks start on Monday.

Where this lives in code: `Code.gs` (and `admin.html` for the fallback) → `classify()`, `buildProducts()`; `app.js` → `build()`.

## Geography (parcel map and outlet decisions)

Source: your **Delivery** workbook, tab `Cleaned_Location_26`, columns Q to T (Country, Division, District, Thana_Upazila). Each row counts as one parcel. The workbook ID, tab and column names are set in `config.js → delivery`.

The backend reads it automatically on every **Update data now** (settings `DELIVERY_SHEET_ID`, `DELIVERY_TAB`, `GEO_COLUMNS` at the top of `Code.gs`). With the fallback `admin.html`, the sheet and column mapping are pre-filled.

What the tab shows:
- **Parcel map** of Bangladesh by district (darker = more parcels). Toggle between *Parcels* and *Problem rate*. A dot marks districts with an outlet; a dashed gold outline marks **outlet candidates** (no outlet, at least `geo.opportunityMinShare`% of all parcels). Hover for numbers, click a district to see its areas below.
- Top districts, a full district table with search, areas inside the selected district (e.g. Mirpur, Uttara in Dhaka) and parcels abroad.
- **Problem rate** = Delivery Status `Cancelled`, `Exchange` or `Deliver Again` ÷ all parcels (`config.js → delivery.returnWords / resendWords`). It is a proxy: the sheet has no real "returned" flag.

Data quality notes (from the 14,839 rows loaded on 24 Nov 2026):
- District and Division look reliable.
- **Thana_Upazila is not reliable for some values.** `Savar` (1,793 rows), `Motihar` (690) and `Anwara` (386) appear to be default fillers: only about 12% of the Savar rows actually mention Savar in the address (the rest are Dhaka addresses such as Motijheel, Kallyanpur, Hatirpul). They are listed in `config.js → geo.unreliableAreas`, shown as "Unclear data" and never suggested as candidates. Fixing the filler in the sheet will make the Dhaka area table much more useful.
- 25 Bangladesh rows have "Unknown District" and are left off the map; 19 parcels went abroad (Japan, China, India, Singapore, Pakistan, Italy, USA).
- Spelling variants are unified with `config.js → aliases`. The standard spelling is the one in your sheet and in `bd-geo.js` (e.g. Chattogram, Cumilla, Bogra, Jessore).
- Outlets are matched by name in `config.js → outlets`. Volume is only one signal for opening an outlet; also look at return/problem rate, rent, staff cost and courier cost.

Map data: `bd-geo.js` holds simplified district boundaries from geoBoundaries (CC BY 4.0), based on Bangladesh Bureau of Statistics / OCHA data. The credit is shown on the page. Upazila-level maps are not included because the sheet's Thana names (Dhaka city thanas, "Sadar" spellings) do not match upazila boundaries well.

## Common changes

| I want to… | Change |
|---|---|
| Add a new outlet | `config.js → outlets` (add one line) |
| Make "Winner" stricter | `config.js → rules.winnerMinNet` / `winnerMinSellThrough` |
| Change the dead-stock rule | `rules.deadMinStock`, `rules.deadMaxNet` |
| Different outlet-candidate threshold | `geo.opportunityMinShare` (percent of all parcels) |
| Rename the company in the title | `config.js → company` |
| Include Category B or C | `config.js → category` (one letter; rebuild data.json) |
| Treat another Operation Type as delivery | `Code.gs → classify()` (and `admin.html`) |
| Add a new product type group | `app.js → grp()` and the `TO` list |
| Add a new chart | Add a canvas in that tab's function in `app.js` and call `mk(id, chartjsConfig)` |
| Add a new tab | Add a button in `index.html` (`data-t="name"`), write a function in `app.js`, register it in the `VIEWS` object |

## Working on the code with Claude (or another AI)

Give it the file you want changed plus `config.js`, and describe the result you want in plain words. Example prompts:

- "In app.js, in the Geography tab, add a column showing average order value per district."
- "In admin.html, also count Operation Type `Exchange` as a return."
- "Add a Blouse tab like the Saree tab."

Tips: change one thing at a time, keep a copy of the working folder before each change, and test locally by opening the folder through a small web server (`python3 -m http.server` in the folder, then visit `http://localhost:8000/index.html`).

## Troubleshooting

| Symptom | Fix |
|---|---|
| "No data yet" on the viewer | The backend has not been updated yet (Admin → Update data now), `apiUrl` is wrong, or there is no `data.json` next to `index.html`. |
| Admin says "Could not reach the backend" | `apiUrl` in config.js is wrong, or the web app was not deployed with access "Anyone". |
| Update fails with "Tab not found" | A tab name in `Code.gs` SETTINGS does not match the sheet exactly. |
| Update is slow or times out | Large sheets can take about a minute; run it again. Apps Script allows up to 6 minutes. |
| Admin says "Google did not answer" / "Failed to fetch" | The message names which source failed (Action tab, Product tab or Delivery tab). Causes: that sheet is not shared as "Anyone with the link", the ID is wrong, the tab name is wrong (must match exactly), or an ad-blocker / offline connection blocked Google. Fix the sharing or use the options below. |
| Only the Inventory sheet cannot be loaded | Choose your existing `data.json` in the admin page, load only the Delivery sheet, then Build. Inventory data is kept and locations are updated. |
| Sheet cannot be shared by link | In Google Sheets use File → Share → Publish to web → pick the tab → CSV, then paste that long published link into the Sheet field of the admin page (it works without the tab name). Or download each tab as CSV and use the CSV pickers. |
| Numbers look too low | The latest rows are not in the sheet yet, or Category is not `A`. Check the date range under the page title. |
| Geography tab says "No delivery location data" | `data.json` was built without a delivery tab/CSV, or no District column was mapped. |
| Wrong district names (duplicates) | Add spellings to `config.js → aliases` and rebuild `data.json`. |
