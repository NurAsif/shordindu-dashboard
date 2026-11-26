/* ============================================================
   Shordindu backend (Google Apps Script)
   - Reads your Google Sheets itself (no sharing / download needed).
   - Keeps the built data in one file in your Google Drive.
   - doGet  : anyone with the web-app link gets the data (dashboard viewers).
   - doPost : only with the admin password: "Update data now".
   Setup steps are in README.md ("One-time setup: backend").
   ============================================================ */

const SETTINGS = {
  ADMIN_PASSWORD: 'Asif@370',                       // <- choose a strong password
  INVENTORY_SHEET_ID: '1674ikT3GqVk0LPgaGGMDwAedN-gpf8AJyrxhhnkLcnQ',
  ACTION_TAB: 'Action Table',
  PRODUCT_TAB: 'Product Table',
  DELIVERY_SHEET_ID: '1imAx-m56veuW-r_9CeB_-umNbW-3msNPSniBW8GyxNw',
  DELIVERY_TAB: 'Cleaned_Location_26',
  CATEGORY: 'A',
  HOME_COUNTRY: 'Bangladesh',
  GEO_COLUMNS: { date: 'Date', country: 'Country', division: 'Division', district: 'District', area: 'Thana_Upazila', qty: '', status: 'Delivery Status' },
  SALES_COLUMNS: { date: 'Date', bill: 'Total Bill', paid: 'Paid Amount', due: 'Due Amount', status: 'Delivery Status' }, // order sheet money columns
  RETURN_WORDS: /cancel|return|rto/i,
  RESEND_WORDS: /deliver again|exchange/i,
  ALIASES: {
    'chittagong': 'Chattogram', 'chattagram': 'Chattogram', 'ctg': 'Chattogram', 'comilla': 'Cumilla', 'barisal': 'Barishal',
    'bogura': 'Bogra', 'jashore': 'Jessore', 'moulvi bazar': 'Moulvibazar', 'maulvibazar': 'Moulvibazar', 'sirajgonj': 'Sirajganj',
    'khagrachari': 'Khagrachhari', 'jhalokati': 'Jhalokathi', 'netrakona': 'Netrokona', 'brahamanbaria': 'Brahmanbaria',
    'nawabganj': 'Chapai Nawabganj', 'dacca': 'Dhaka', 'dhaka city': 'Dhaka', 'uk': 'United Kingdom', 'u.k.': 'United Kingdom', 'bd': 'Bangladesh'
  }
};
const DATA_FILE_NAME = 'business_pulse_data.json';

/* ---------- web endpoints ---------- */
function doGet(e) {
  const out = ContentService.createTextOutput();
  out.setMimeType(ContentService.MimeType.JSON);
  const id = PropertiesService.getScriptProperties().getProperty('DATA_FILE_ID');
  if (!id) return out.setContent(JSON.stringify({ error: 'No data yet. Open the dashboard Admin tab and press Update data now.' }));
  return out.setContent(DriveApp.getFileById(id).getBlob().getDataAsString());
}
function doPost(e) {
  const out = ContentService.createTextOutput();
  out.setMimeType(ContentService.MimeType.JSON);
  try {
    const req = JSON.parse(e.postData.contents);
    if (SETTINGS.ADMIN_PASSWORD === 'CHANGE-ME-NOW') throw new Error('Set ADMIN_PASSWORD in the script first.');
    if (!req.password || req.password !== SETTINGS.ADMIN_PASSWORD) { Utilities.sleep(1500); throw new Error('Wrong password'); }
    if (req.action === 'ping') return out.setContent(JSON.stringify({ ok: true }));
    if (req.action === 'refresh') return out.setContent(JSON.stringify({ ok: true, summary: refresh() }));
    throw new Error('Unknown action');
  } catch (err) { return out.setContent(JSON.stringify({ ok: false, error: String(err.message || err) })); }
}

/* ---------- refresh: read sheets -> build -> save ---------- */
function refresh() {
  const t0 = Date.now();
  const tz = Session.getScriptTimeZone();
  const read = (id, tab) => readRows(SpreadsheetApp.openById(id).getSheetByName(tab), tz, tab);
  const actionRows = read(SETTINGS.INVENTORY_SHEET_ID, SETTINGS.ACTION_TAB);
  const productRows = read(SETTINGS.INVENTORY_SHEET_ID, SETTINGS.PRODUCT_TAB);
  const delivery = SETTINGS.DELIVERY_SHEET_ID && SETTINGS.DELIVERY_TAB ? read(SETTINGS.DELIVERY_SHEET_ID, SETTINGS.DELIVERY_TAB) : null;
  const data = buildData(actionRows, productRows, delivery);
  const json = JSON.stringify(data);
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('DATA_FILE_ID');
  if (id) { DriveApp.getFileById(id).setContent(json); }
  else { id = DriveApp.createFile(DATA_FILE_NAME, json, MimeType.PLAIN_TEXT).getId(); props.setProperty('DATA_FILE_ID', id); }
  const days = data.E.map(e => e[1]).sort();
  return { events: data.E.length, products: data.P.length, parcels: data.G.reduce((s, g) => s + g[6], 0), from: days[0], to: days[days.length - 1], seconds: Math.round((Date.now() - t0) / 1000) };
}
function readRows(sheet, tz, name) {
  if (!sheet) throw new Error('Tab not found: ' + name);
  const v = sheet.getDataRange().getValues();
  const head = v[0].map(h => String(h).trim()), rows = [];
  for (let i = 1; i < v.length; i++) {
    const o = {};
    for (let j = 0; j < head.length; j++) {
      const k = head[j]; if (!k || k in o) continue;
      const c = v[i][j];
      o[k] = c instanceof Date ? Utilities.formatDate(c, tz, 'yyyy-MM-dd') : (c === null || c === undefined ? '' : c);
    }
    rows.push(o);
  }
  return rows;
}

/* ---------- pure logic (same rules as admin.html; testable in Node) ---------- */
function isoDay(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  m = s.match(/^(\d{1,2})-([A-Za-z]{3})[a-z]*-(\d{4})/);
  if (m) { const i = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].toLowerCase()); if (i >= 0) return m[3] + '-' + String(i + 1).padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
  return null;
}
function classify(o) {
  const op = o['Operation Type'], fl = o['Stock Flow'], rt = o['Return Type'];
  if (op === 'Delivery' && fl === 'Stock Out') return 'D';                                   // delivery out
  if (fl === 'Stock In' && (rt === 'Delivery Return' || op === 'Delivery Return')) return 'R'; // delivery return
  if (op === 'Order Stitch' && fl === 'Stock In') return 'S';                                  // order stitch (matches Product Table)
  if (fl === 'Stock In' && rt === 'Parcel') return 'P';                                         // parcel return: customer received it, then returned it
  return null;
}
function buildEvents(rows, category) {
  const agg = {};
  rows.forEach(o => {
    if (String(o.Category || '').trim() !== category) return;
    const q = +o.Quantity; if (!q) return;
    const k = classify(o), d = isoDay(o.Timestamp); if (!k || !d || !o.SKU) return;
    const key = o.SKU + '|' + d + '|' + k; agg[key] = (agg[key] || 0) + q;
  });
  return Object.keys(agg).map(k => { const p = k.split('|'); return [p[0], p[1], p[2], agg[k]]; });
}
function buildProducts(rows) {
  const seen = {}, P = [];
  rows.forEach(o => {
    if (!o.SKU || seen[o.SKU]) return; seen[o.SKU] = 1;
    const stockA = o['A'] !== undefined ? o['A'] : o['Total Quantity'];            // stock = Product Table column "A"
    const td = o['Total Delivery'] === undefined || o['Total Delivery'] === '' ? null : (+o['Total Delivery'] || 0); // actual delivery
    P.push([o.SKU, o['Product Name'] || '', o.Category || '', o.Variation || '', o.Type || '', o.Size || '', o.Price || '', +stockA || 0, td, +o['B'] || 0, +o['C'] || 0]); // [8]=Total Delivery, [9]=stock column B (defect B), [10]=stock column C (defect C)
  });
  return P;
}
function norm(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); if (!s) return '';
  const a = SETTINGS.ALIASES[s.toLowerCase()]; if (a) return a;
  if (s === s.toUpperCase() && s.length <= 3) return s;
  return s.toLowerCase().replace(/(^|[\s-])\w/g, m => m.toUpperCase());
}
function buildGeo(rows) {
  if (!rows) return [];
  const m = SETTINGS.GEO_COLUMNS, agg = {};
  rows.forEach(o => {
    const c = norm(m.country && o[m.country]) || SETTINGS.HOME_COUNTRY, di = norm(m.district && o[m.district]), dv = norm(m.division && o[m.division]), ar = norm(m.area && o[m.area]);
    if (!di && !ar && c === SETTINGS.HOME_COUNTRY) return;
    const d = m.date && isoDay(o[m.date]); if (m.date && !d) return;
    const q = m.qty ? (+o[m.qty] || 0) : 1; if (!q) return;
    const sv = m.status ? String(o[m.status] || '') : '', st = SETTINGS.RETURN_WORDS.test(sv) ? 'R' : SETTINGS.RESEND_WORDS.test(sv) ? 'X' : 'D';
    const key = [c, dv, di, ar, d ? d.slice(0, 7) : '', st].join('|'); agg[key] = (agg[key] || 0) + q;
  });
  return Object.keys(agg).map(k => k.split('|').concat([agg[k]]).map((x, i, a) => i === a.length - 1 ? x : x)).map(r => { r[6] = +r[6]; return r; });
}
// Defect categories B and C from the Action Table: [sku, day, category, flow (I = stock in, O = stock out), operation type, qty]
function buildDefects(rows) {
  const agg = {};
  rows.forEach(o => {
    const c = String(o.Category || '').trim(); if (c !== 'B' && c !== 'C') return;
    const q = +o.Quantity; if (!q) return;
    const fl = o['Stock Flow'] === 'Stock In' ? 'I' : o['Stock Flow'] === 'Stock Out' ? 'O' : null, d = isoDay(o.Timestamp);
    if (!fl || !d || !o.SKU) return;
    const key = [o.SKU, d, c, fl, o['Operation Type'] || '', o['Return Type'] || ''].join('|'); agg[key] = (agg[key] || 0) + q;
  });
  return Object.keys(agg).map(k => { const p = k.split('|'); return [p[0], p[1], p[2], p[3], p[4] + (p[5] ? ' / ' + p[5] : ''), agg[k]]; });
}
function num(x) { const v = parseFloat(String(x == null ? '' : x).replace(/,/g, '')); return isNaN(v) ? 0 : v; }
// Sales from the order sheet, every row counted: [day, 'N', orders, billed, paid, due] (one row per day).
function buildSales(rows) {
  if (!rows) return [];
  const m = SETTINGS.SALES_COLUMNS, agg = {};
  rows.forEach(o => {
    const d = isoDay(o[m.date]); if (!d) return;
    const a = agg[d] || (agg[d] = [0, 0, 0, 0]);
    a[0] += 1; a[1] += num(o[m.bill]); a[2] += num(o[m.paid]); a[3] += num(o[m.due]);
  });
  return Object.keys(agg).sort().map(d => [d, 'N', ...agg[d]]);
}
function buildData(actionRows, productRows, deliveryRows) {
  return { v: 1, generated: new Date().toISOString(), category: SETTINGS.CATEGORY, E: buildEvents(actionRows, SETTINGS.CATEGORY), P: buildProducts(productRows), G: buildGeo(deliveryRows), S: buildSales(deliveryRows), F: buildDefects(actionRows) };
}
if (typeof module !== 'undefined') module.exports = { SETTINGS, buildData, isoDay };
