/* ============================================================
   Viewer app. Reads data.json (made by admin.html) and draws 4 tabs.
   Sections: 1 helpers | 2 data model | 3 Overview | 4 Design Explorer
             5 Saree | 6 Geography | 7 startup
   Rules and outlet list live in config.js.
   ============================================================ */
const C=window.CONFIG,R=C.rules;
const $=id=>document.getElementById(id),fmt=n=>Number(n).toLocaleString('en-IN');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
let charts={};
function mk(id,cfg){if(charts[id])charts[id].destroy();const c=$(id);if(c)charts[id]=new Chart(c,cfg)}
const axes=()=>({responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:css('--ink2'),maxRotation:0,autoSkip:true}},y:{beginAtZero:true,grid:{color:css('--grid')},ticks:{color:css('--ink2')}}}});
const hbar=()=>{const o=axes();o.indexAxis='y';o.scales.y.grid={display:false};o.scales.y.ticks.color=css('--ink');o.scales.x.grid={color:css('--grid')};return o};
const shortD=d=>new Date(d+'T00:00:00Z').toLocaleString('en',{day:'numeric',month:'short',timeZone:'UTC'});
function bars(arr,color){const m=Math.max(1,...arr.map(a=>a.v));return `<div class="bars" style="--c:${color||'var(--ind)'}">`+(arr.map((a,i)=>`<div class="bar"><i>${i+1}</i><div><div>${esc(a.n)}<small>${esc(a.c||'')}</small></div><div class="tr"><u style="width:${a.v/m*100}%"></u></div></div><b>${fmt(a.v)}</b></div>`).join('')||'<div class="empty">No data</div>')+'</div>'}
function tabs(el,keys,cb,labels){const e=$(el);e.innerHTML='';const set=i=>{[...e.children].forEach((b,j)=>b.setAttribute('aria-pressed',i==j));cb(keys[i])};keys.forEach((k,i)=>{const b=document.createElement('button');b.textContent=labels?labels[i]:k;b.onclick=()=>set(i);e.appendChild(b)});set(0)}

/* ---------- 2. data model ---------- */
// Event kinds in data.json: D = delivery out (stock handed to delivery team), R = delivery return (not delivered, back in stock),
// P = parcel return (customer received, then returned), S = order stitch (stock in).
// Actual delivery = D - R. Kept by customers = actual delivery - P.
const grp=t=>{t=String(t||'');if(t.includes('Inner'))return 'Inner';if(['Jama','Payjama','Orna','Panjabi','Saree'].includes(t))return t;if(t.includes('Blouse'))return 'Blouse';return 'Other'};
const baseOf=s=>(s.match(/^SD\d+/)||[s])[0];       // design code = SKU prefix, e.g. SD0926776
const wk=d=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()-(x.getUTCDay()+6)%7);return x.toISOString().slice(0,10)}; // Monday of the week
const TO=['Jama','Payjama','Orna','Inner','Saree','Blouse','Panjabi','Other'];
let DATA=null,M=null;
const z=()=>({D:0,R:0,P:0,S:0,stock:0,TD:0});
function build(data){const prod=new Map(),names=new Map();
 const hasTD=data.P.some(p=>p[8]!=null&&p[8]!=='');   // Product Table 'Total Delivery' present?
 for(const [sku,name,cat,vr,type,size,price,tq,td,sb,sc] of data.P){const b=baseOf(sku);prod.set(sku,{b,vr,sb:+sb||0,sc:+sc||0,type:grp(type),st:vr==='Stitch',price:+price||0,tq:+tq||0,td:td==null||td===''?null:(+td||0),cat,name});const m=names.get(b)||new Map();m.set(name,(m.get(name)||0)+1);names.set(b,m)}
 const nm=b=>{const m=names.get(b);return m?([...m].sort((x,y)=>y[1]-x[1])[0][0]||b):b};
 const D=new Map(),days={},week={},ev=new Map();let mn='9999',mx='0000',rev=0,stitch=0,stock=0,pv=0,rv=0;
 const des=b=>{let d=D.get(b);if(!d){d={b,name:nm(b),T:{},wk:{},sz:{},sku:{},...z()};D.set(b,d)}return d};
 const tt=(d,t)=>d.T[t]||(d.T[t]=z());
 let stockAll=0,stockB=0,stockC=0;for(const p of prod.values()){stockAll+=p.tq;stockB+=p.sb;stockC+=p.sc}   // column N 'A' of the whole Product Table, any category
 for(const [sku,p] of prod){if(p.cat!==C.category)continue;const d=des(p.b),t=tt(d,p.type);t.stock+=p.tq;d.stock+=p.tq;stock+=p.tq;const td=p.td||0;t.TD+=td;d.TD+=td;if(hasTD)rev+=td*p.price;d.sku[sku]={...z(),stock:p.tq,TD:td,type:p.type,vr:p.vr||'',name:p.name}}
 for(const [sku,day,k,q] of data.E){const p=prod.get(sku)||{b:baseOf(sku),type:'Other',st:false,price:0};const d=des(p.b);tt(d,p.type)[k]+=q;d[k]+=q;
  const s=d.sku[sku]||(d.sku[sku]={...z(),type:p.type,vr:p.vr||''});s[k]+=q;(ev.get(sku)||ev.set(sku,[]).get(sku)).push([day,k,q]);
  if(k==='P')pv+=q*p.price;if(k==='R')rv+=q*p.price;
  if(k==='S'){stitch+=q;continue}
  const w=wk(day);(week[w]||(week[w]={D:0,R:0,P:0}))[k]+=q;(days[day]||(days[day]={D:0,R:0,P:0}))[k]+=q;(d.wk[w]||(d.wk[w]={D:0,R:0,P:0}))[k]+=q;
  if(day<mn)mn=day;if(day>mx)mx=day;
  if(k==='D'){if(!hasTD)rev+=q*p.price;if(p.st){const m=sku.match(/(\d{2})$/);if(m)d.sz[m[1]]=(d.sz[m[1]]||0)+q}}else if(k==='R'){if(!hasTD)rev-=q*p.price}else{rev-=q*p.price}}
 // With Product Table data: Actual delivery = Total Delivery; Delivery out = Actual + Delivery return.
 let gross=0,ret=0,pret=0,net=0;
 for(const d of D.values()){if(hasTD){for(const s of Object.values(d.sku))s.D=s.TD+s.R;for(const t of Object.values(d.T))t.D=t.TD+t.R;d.D=d.TD+d.R}
  fin(d,hasTD);for(const t of Object.values(d.T))fin(t,hasTD);for(const s of Object.values(d.sku))fin(s,hasTD);gross+=d.D;ret+=d.R;pret+=d.P;net+=d.net}
 const W=[];for(let x=wk(mn);x<=wk(mx);){W.push(x);const y=new Date(x+'T00:00:00Z');y.setUTCDate(y.getUTCDate()+7);x=y.toISOString().slice(0,10)}
 return {stockB,stockC,stockAll,pv,rv,D,days,week,W,mn,mx,rev,ret,pret,gross,net,kept:net-pret,stitch,stock,prod,hasTD,ev}}
function fin(o,hasTD){o.net=hasTD?o.TD:o.D-o.R;o.kept=o.net-o.P;o.st=o.kept+o.stock>0?Math.round(o.kept/(o.kept+o.stock)*100):0;o.fr=o.D?Math.round(o.R/o.D*100):0;o.rr=o.net>0?Math.round(o.P/o.net*100):0}  // fr = not-delivered %, rr = parcel-return % of actual delivery
const ds=()=>[...M.D.values()];
// Designs re-added from SKU level for a Type / Make filter (Make = Stitch, Unstitch or all). Used by Winners and dead stock.
function dsF(type,make){const out=[];for(const d of M.D.values()){const o={b:d.b,name:d.name,...z()};let n=0;for(const s of Object.values(d.sku)){if(type&&s.type!==type)continue;if(make&&s.vr!==make)continue;for(const k of ['D','R','P','S','stock','TD'])o[k]+=s[k];n++}if(n){fin(o,M.hasTD);out.push(o)}}return out}
const verdict=o=>{if(o.stock>=R.deadMinStock&&o.kept<=R.deadMaxNet)return['Dead stock','b'];if(o.net>=R.highReturnMinDelivered&&o.rr>=R.highReturnRate)return['High parcel return','b'];if(o.kept>=20&&o.stock<o.kept*R.restockStockRatio)return['Restock','y'];if(o.kept>=R.winnerMinNet&&o.st>=R.winnerMinSellThrough)return['Winner','g'];if(o.kept>=20)return['Normal','n'];return['Slow','n']};
const pill=v=>`<span class="pill ${v[1]}">${v[0]}</span>`;
const stPill=v=>`<span class="pill ${v>=60?'g':v<=30?'b':'y'}">${v}%</span>`;
const prPill=v=>`<span class="pill ${v>=R.highReturnRate?'b':v>=10?'y':'g'}">${v}%</span>`;
const topBy=(fn,n=5,filter)=>ds().filter(d=>!filter||filter(d)).map(d=>({n:d.name,c:d.b,v:fn(d)})).filter(x=>x.v>0).sort((a,b)=>b.v-a.v).slice(0,n);
const actualOf=x=>x.D-x.R;
function weekChart(id,get){const o=axes();o.plugins.legend={display:true,labels:{color:css('--ink2'),boxWidth:12}};o.plugins.tooltip={mode:'index',intersect:false};
 mk(id,{type:'bar',data:{labels:M.W.map(shortD),datasets:[{label:'Actual delivery',data:M.W.map(w=>actualOf(get(w))),backgroundColor:css('--ind'),borderRadius:3,maxBarThickness:30},{label:'Parcel return',data:M.W.map(w=>get(w).P),backgroundColor:css('--clay'),borderRadius:3,maxBarThickness:30}]},options:o})}

/* ---------- 3. Overview ---------- */
function forecast(){const full=M.W.filter(w=>{const e=new Date(w+'T00:00:00Z');e.setUTCDate(e.getUTCDate()+6);return e.toISOString().slice(0,10)<=M.mx});
 const y=full.map(w=>{const x=M.week[w]||{D:0,R:0};return x.D-x.R});const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const F={'Last week (naive)':h=>h[h.length-1],'4-week average':h=>avg(h.slice(-4)),'Exp. smoothing':h=>{let s=h[0];for(const v of h.slice(1))s=.5*v+.5*s;return s},
  'Linear trend':h=>{const k=h.slice(-6),n=k.length,xm=(n-1)/2,ym=avg(k);let b=0,d=0;k.forEach((v,i)=>{b+=(i-xm)*(v-ym);d+=(i-xm)**2});b=d?b/d:0;return Math.max(0,ym+b*(n-xm))}};
 const T=C.forecast.testWeeks,H=C.forecast.horizon,st0=Math.max(4,y.length-T),res={};
 for(const [k,fn] of Object.entries(F)){const e=[];for(let i=st0;i<y.length;i++)if(y[i])e.push(Math.abs(fn(y.slice(0,i))-y[i])/y[i]);const h=[...y],fut=[];for(let i=0;i<H;i++){const p=fn(h);fut.push(Math.round(p));h.push(p)}res[k]={mape:e.length?+(avg(e)*100).toFixed(1):null,fut}}
 return {full,y,res}}

function salesAgg(){const S=DATA.S||[],mo={};let net=0,paid=0,due=0,ex=0;for(const [m,k,n,b,p,du] of S){const o=mo[m]||(mo[m]={net:0,paid:0});if(k==='N'){o.net+=b;net+=b;o.paid+=p;paid+=p;due+=(du||0)}else ex+=b}return {has:S.length>0,net,paid,due,ex,mo,keys:Object.keys(mo).sort()}}
function overview(){const v=$('view'),K=M,SL=salesAgg(),pct=(a,b)=>b?(a/b*100).toFixed(1):0;
 v.innerHTML=`<div class="note" style="margin:0 0 12px"><b>How to read:</b> Actual delivery = parcels customers received. Parcel return = received by the customer, then returned. Kept by customers = actual delivery − parcel return. See <a href="#howto" style="color:var(--ind)">How it works</a> for a worked example.</div>
 <div class="kpis"><div class="kpi"><small>Actual delivery</small><b>${fmt(K.net)}</b><small>Delivered to customers</small></div><div class="kpi"><small>Parcel return</small><b>${fmt(K.pret)}</b><small>${pct(K.pret,K.net)}% of actual delivery</small><small>Value ৳${(K.pv/1e5).toFixed(1)} lakh</small></div><div class="kpi"><small>Kept by customers</small><b>${fmt(K.kept)}</b></div>${SL.has?`<div class="kpi"><small>Net sales</small><b>৳${(SL.net/1e5).toFixed(1)} lakh</b><small>Total order value</small></div><div class="kpi"><small>Amount paid</small><b>৳${(SL.paid/1e5).toFixed(1)} lakh</b><small>${pct(SL.paid,SL.net)}% of net sales</small></div><div class="kpi"><small>Due amount</small><b>৳${(SL.due/1e5).toFixed(1)} lakh</b><small>Still to be collected</small></div>`:`<div class="kpi"><small>Net sales (est.)</small><b>${(K.rev/1e5).toFixed(1)} lakh</b><small>kept pcs × SKU price</small></div>`}<div class="kpi"><small>Order stitch</small><b>${fmt(K.stitch)}</b><small>stitched pieces ordered</small></div><div class="kpi"><small>Stock</small><b>${fmt(K.stockAll)}</b><small>Pieces on hand</small></div><div class="kpi"><small>Defect stock B</small><b>${fmt(K.stockB)}</b><a href="#defects">View details →</a></div><div class="kpi"><small>Defect stock C</small><b>${fmt(K.stockC)}</b><a href="#defects">View details →</a></div></div>
 ${SL.has?`<div class="card"><h2>Sales</h2><div class="sub">Net sales and amount paid, in lakh BDT.</div><div class="row"><div class="tabs sm" id="tS" style="margin:0"></div><div class="tabs sm" id="tS2" style="margin:0"></div></div><div class="legend"><span style="--c:var(--ind)">Net sales</span><span style="--c:var(--gold)">Paid</span></div><div class="chart" style="height:250px"><canvas id="cS"></canvas></div><div class="note" id="nS"></div></div>`:''}
 <div class="card"><h2>Demand curve</h2><div class="sub">Delivery vs parcel return over time (from the Action table)</div><div class="row"><div class="tabs sm" id="tD" style="margin:0"></div><div class="tabs sm" id="tD2" style="margin:0"></div></div><div class="legend"><span style="--c:var(--ind)">Actual delivery</span><span style="--c:var(--clay)">Parcel return</span></div><div class="chart"><canvas id="cD"></canvas></div><div class="note" id="nD"></div></div>
 <div class="grid"><div class="card"><h2>Top 5 full designs</h2><div class="sub">All products of a design combined, actual delivery pcs</div>${bars(topBy(d=>d.net))}</div>
 <div class="card"><h2>Top 5 by product type</h2><div class="tabs sm" id="tT"></div><div id="bT"></div></div>
 <div class="card"><h2>Top 5 delivery out</h2><div class="sub">Stock handed to the delivery team</div>${bars(topBy(d=>d.D),5,'var(--teal)')}</div>
 <div class="card"><h2>Actual delivery by product type</h2><div class="chart" style="height:230px"><canvas id="cT"></canvas></div></div>
 <div class="card"><h2>Top 5 parcel returns</h2><div class="sub">Customer received and returned</div>${bars(topBy(d=>d.P),5,'var(--clay)')}</div>
 <div class="card"><h2>Highest parcel-return rate</h2><div class="sub">Returned ÷ actual delivery, at least ${R.highReturnMinDelivered} delivered</div><div class="tw"><table><tr><th>Design</th><th>Actual</th><th>Parcel return</th><th>Rate</th></tr>${ds().filter(d=>d.net>=R.highReturnMinDelivered).sort((a,b)=>b.rr-a.rr).slice(0,5).map(d=>`<tr><td>${esc(d.name)}</td><td>${d.net}</td><td>${d.P}</td><td>${prPill(d.rr)}</td></tr>`).join('')}</table></div></div>
 <div class="card"><h2>Top 5 not delivered</h2><div class="sub">Delivery team brought these back (Delivery Return)</div>${bars(topBy(d=>d.R),5,'var(--gold)')}</div>
 <div class="card"><h2>Parcel return by product type</h2><div class="chart" style="height:230px"><canvas id="cP"></canvas></div></div>
 <div class="card"><h2>Top 5 order stitch</h2><div class="sub">Stitched pieces ordered</div>${bars(topBy(d=>d.S),5,'var(--gold)')}</div>
 <div class="card"><h2>Delivery out by stitched size</h2><div class="chart" style="height:230px"><canvas id="cZ"></canvas></div></div></div>
 <div class="card" style="margin-top:14px"><h2>Forecast comparison (weekly actual delivery)</h2><div class="sub">Four simple methods tested on the last ${C.forecast.testWeeks} full weeks (one week ahead). Lower MAPE is more accurate.</div><div class="grid"><div><div class="chart"><canvas id="cF"></canvas></div></div><div class="tw" id="fT"></div></div><div class="note" id="nF"></div></div>
 <div class="card"><h2>Winners and dead stock</h2><div class="sub">Sell-through = kept by customers ÷ (kept + stock)</div><div class="row" style="margin:8px 0"><label class="fl">Type <select id="wT" aria-label="Product type"><option value="">All</option>${TO.map(t=>`<option>${t}</option>`).join('')}</select></label><label class="fl">Make <select id="wM" aria-label="Stitch or unstitch"><option value="">All</option><option value="Stitch">Stitch</option><option value="Unstitch">Unstitch</option></select></label></div><div class="sub" id="wN"></div><h3>Top sellers</h3><div class="tw" id="tH"></div><h3>Dead stock</h3><div class="sub" id="dS"></div><div class="tw" id="tX"></div></div>
 <div class="card"><h2>Decision summary</h2><div class="act" id="act"></div></div>`;
 const keys=['daily','weekly','monthly','yearly'],GF={daily:d=>d,weekly:wk,monthly:d=>d.slice(0,7),yearly:d=>d.slice(0,4)},LAB=(k,x)=>k=='daily'||k=='weekly'?shortD(x):x;
 let perD='weekly',ctD='bar';
 const drawD=()=>{const k=perD,g=GF[k];const a={};for(const [d,x] of Object.entries(K.days)){const key=g(d);const e=a[key]||(a[key]={D:0,R:0,P:0});e.D+=x.D;e.R+=x.R;e.P+=x.P}
  const ks=Object.keys(a).sort(),o=axes();o.plugins.tooltip={mode:'index',intersect:false};const ln=ctD=='line';const ds_=(label,col,f)=>({label,data:ks.map(x=>f(a[x])),backgroundColor:css(col),borderColor:css(col),pointRadius:ln&&ks.length<60?3:0,borderWidth:ln?2.5:0,tension:.3,borderRadius:3,maxBarThickness:30});
  mk('cD',{type:ln?'line':'bar',data:{labels:ks.map(x=>LAB(k,x)),datasets:[ds_('Actual delivery','--ind',actualOf),ds_('Parcel return','--clay',x=>x.P)]},options:o});
  $('nD').textContent={daily:'Daily totals.',weekly:'Weeks start on Monday; the last week may be partial.',monthly:'The first and last months may be partial.',yearly:'Only the years present in the data are shown.'}[k]};
 tabs('tD',keys,k=>{perD=k;drawD()},['Daily','Weekly','Monthly','Yearly']);tabs('tD2',['bar','line'],t=>{ctD=t;drawD()},['Bars','Curve']);$('tD').children[1].click();
 if(SL.has){let perS='monthly',ctS='bar';const dayOf=r=>r[0].length==7?r[0]+'-01':r[0];
  const drawS=()=>{const k=perS,g=GF[k],a={};for(const r of DATA.S){const key=g(dayOf(r));const e=a[key]||(a[key]={net:0,paid:0});e.net+=r[3];e.paid+=r[4]}
   const ks=Object.keys(a).sort(),o=axes(),ln=ctS=='line';o.plugins.tooltip={mode:'index',intersect:false};
   const sd=(label,col,f)=>({label,data:ks.map(x=>+(f(a[x])/1e5).toFixed(2)),backgroundColor:css(col),borderColor:css(col),pointRadius:ln&&ks.length<60?3:0,borderWidth:ln?2.5:0,tension:.3,borderRadius:3,maxBarThickness:30});
   mk('cS',{type:ln?'line':'bar',data:{labels:ks.map(x=>LAB(k,x)),datasets:[sd('Net sales','--ind',x=>x.net),sd('Paid','--gold',x=>x.paid)]},options:o});
   $('nS').textContent={daily:'Daily totals.',weekly:'Weeks start on Monday; the last week may be partial.',monthly:'The first and last months may be partial.',yearly:'Only the years present in the data are shown.'}[k]};
  tabs('tS',keys,k=>{perS=k;drawS()},['Daily','Weekly','Monthly','Yearly']);tabs('tS2',['bar','line'],t=>{ctS=t;drawS()},['Bars','Curve']);$('tS').children[2].click()}
 const types=TO.filter(t=>ds().some(d=>d.T[t]&&d.T[t].net>0)),tot=(t,f)=>ds().reduce((s,d)=>s+(d.T[t]?d.T[t][f]:0),0);
 tabs('tT',TO.filter(t=>ds().some(d=>d.T[t]&&d.T[t].net>0)),t=>{$('bT').innerHTML=bars(topBy(d=>d.T[t]?d.T[t].net:0))});
 mk('cT',{type:'bar',data:{labels:types,datasets:[{data:types.map(t=>tot(t,'net')),backgroundColor:css('--ind'),borderRadius:3,maxBarThickness:20}]},options:hbar()});
 mk('cP',{type:'bar',data:{labels:types,datasets:[{data:types.map(t=>tot(t,'P')),backgroundColor:css('--clay'),borderRadius:3,maxBarThickness:20}]},options:hbar()});
 const sz={};ds().forEach(d=>Object.entries(d.sz).forEach(([k,q])=>sz[k]=(sz[k]||0)+q));const sk=Object.keys(sz).sort();
 mk('cZ',{type:'bar',data:{labels:sk,datasets:[{data:sk.map(k=>sz[k]),backgroundColor:css('--gold'),borderRadius:3,maxBarThickness:30}]},options:axes()});
 const f=forecast(),all=[...f.full];const last=new Date(f.full[f.full.length-1]+'T00:00:00Z');const fl=[];for(let i=1;i<=C.forecast.horizon;i++){const d=new Date(last);d.setUTCDate(d.getUTCDate()+7*i);fl.push(d.toISOString().slice(0,10))}
 const col=[css('--clay'),css('--teal'),css('--gold'),css('--ink2')],o=axes();o.plugins.legend={display:true,labels:{color:css('--ink2'),boxWidth:12}};o.plugins.tooltip={mode:'index',intersect:false};
 const set=[{label:'Actual',data:[...f.y,...fl.map(()=>null)],borderColor:css('--ind'),backgroundColor:css('--ind'),borderWidth:3,pointRadius:3,tension:.2}];
 Object.entries(f.res).forEach(([k,r],i)=>{const a=Array(f.y.length-1).fill(null);a.push(f.y[f.y.length-1]);set.push({label:k,data:[...a,...r.fut],borderColor:col[i],borderDash:[5,4],borderWidth:2,pointRadius:2})});
 mk('cF',{type:'line',data:{labels:[...all,...fl].map(shortD),datasets:set},options:o});
 const ord=Object.entries(f.res).sort((a,b)=>(a[1].mape??1e9)-(b[1].mape??1e9));
 $('fT').innerHTML='<table><tr><th>Method</th><th>MAPE</th><th>Next 4 weeks</th></tr>'+ord.map(([k,r],i)=>`<tr><td>${k}${i==0?' <span class="pill g">best</span>':''}</td><td>${r.mape??'-'}%</td><td>${fmt(r.fut.reduce((a,b)=>a+b,0))}</td></tr>`).join('')+'</table>';
 const tots=ord.map(([,r])=>r.fut.reduce((a,b)=>a+b,0));$('nF').textContent=`Expected actual delivery over the next ${C.forecast.horizon} weeks: about ${fmt(Math.min(...tots))} to ${fmt(Math.max(...tots))} pcs. With only ${f.y.length} full weeks of data, seasonal effects (Eid, Puja, sales) are not captured. Treat this as direction, not a promise.`;
 const drawW=()=>{const A=dsF($('wT').value,$('wM').value),hot=A.filter(d=>d.kept>0).sort((a,b)=>b.kept-a.kept).slice(0,10),dead=A.filter(d=>d.stock>=R.deadMinStock&&d.kept<=R.deadMaxNet).sort((a,b)=>b.stock-a.stock);
 $('wN').textContent=A.length+' designs match this filter.';
 $('tH').innerHTML='<table><tr><th>Design</th><th>Actual</th><th>Parcel return</th><th>Kept</th><th>Stock</th><th>Sell-through</th></tr>'+(hot.map(d=>`<tr><td>${esc(d.name)} <span class="sub">${esc(d.b)}</span></td><td>${fmt(d.net)}</td><td>${d.P}</td><td><b>${fmt(d.kept)}</b></td><td>${fmt(d.stock)}</td><td>${stPill(d.st)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No sales for this filter</td></tr>')+'</table>';
 $('dS').textContent=`${dead.length} designs hold ${fmt(dead.reduce((s,d)=>s+d.stock,0))} pcs with almost no sales (top 10 by stock shown).`;
 $('tX').innerHTML='<table><tr><th>Design</th><th>Stock</th><th>Kept</th></tr>'+(dead.slice(0,10).map(d=>`<tr><td>${esc(d.name)} <span class="sub">${esc(d.b)}</span></td><td>${fmt(d.stock)}</td><td>${d.kept}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">No dead stock for this filter</td></tr>')+'</table>'};
 $('wT').onchange=$('wM').onchange=drawW;drawW();
 const hot=ds().filter(d=>d.kept>0).sort((a,b)=>b.kept-a.kept).slice(0,10),dead=ds().filter(d=>d.stock>=R.deadMinStock&&d.kept<=R.deadMaxNet).sort((a,b)=>b.stock-a.stock);
 const low=hot.filter(d=>d.stock<d.kept*R.restockStockRatio),hr=ds().filter(d=>d.net>=R.highReturnMinDelivered&&d.rr>=R.highReturnRate&&d.net>=30).sort((a,b)=>b.rr-a.rr).slice(0,4),t2=topBy(d=>d.net,2),wd=[0,0,0,0,0,0,0];Object.entries(K.days).forEach(([d,x])=>wd[(new Date(d+'T00:00:00Z').getUTCDay()+6)%7]+=x.D-x.R);const dn=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 $('act').innerHTML=[['Restock now',low.length?low.map(d=>`${esc(d.name)} (stock ${d.stock}, kept ${d.kept})`).join('; '):'Stock is healthy on the top sellers.'],
  ['Protect the leaders',t2.length==2?`${esc(t2[0].n)} and ${esc(t2[1].n)} deliver ${Math.round((t2[0].v+t2[1].v)/K.net*100)}% of all actual delivery.`:'-'],
  ['Clear dead stock',`${dead.length} designs hold ${fmt(dead.reduce((s,d)=>s+d.stock,0))} pcs. Discount or bundle them and pause new production.`],
  ['Reduce parcel returns',hr.length?hr.map(d=>`${esc(d.name)} (${d.rr}% came back)`).join(', ')+': customers received and returned these. Check size chart, fabric and colour against the photos, and read the return notes.':`Customers return ${pct(K.pret,K.net)}% of delivered pcs overall; no high-volume design stands out.`],
  ['Reduce failed deliveries',`${pct(K.ret,K.gross)}% of parcels handed to the delivery team came back undelivered. Confirm orders by phone before dispatch and check which areas and couriers fail most.`],
  ['Busiest weekday',`${dn[wd.indexOf(Math.max(...wd))]} has the most deliveries; plan packing and staff around it.`]].map(x=>`<div><b>${x[0]}</b>${x[1]}</div>`).join('')}

/* ---------- 4. Design Explorer ---------- */
let sel=null;
function listDesigns(){const q=$('q').value.trim().toLowerCase(),ft=$('ft').value,so=$('so').value;
 let a=ds().filter(d=>(d.D+d.stock)>0&&(!q||d.name.toLowerCase().includes(q)||d.b.toLowerCase().includes(q)));if(ft)a=a.filter(d=>d.T[ft]&&(d.T[ft].D+d.T[ft].stock)>0);
 a.sort((x,y)=>y[so]-x[so]);const tot=a.length;a=a.slice(0,300);
 $('list').innerHTML=a.map(d=>`<button class="item" data-b="${esc(d.b)}" aria-current="${d.b===sel}"><span>${esc(d.name)}<small>${esc(d.b)}</small></span><b>${so=='rr'?d.rr+'%':fmt(d[so])}</b></button>`).join('')||'<div class="empty">Nothing found</div>';
 if(tot>300)$('list').insertAdjacentHTML('beforeend',`<div class="sub" style="padding:8px">${tot-300} more: use search.</div>`)}
function designs(){$('view').innerHTML=`<div class="layout"><div class="card"><div class="row"><input id="q" placeholder="Search design…" style="flex:1" aria-label="Search"></div><div class="row"><select id="ft" aria-label="Type"><option value="">All</option>${TO.filter(t=>ds().some(d=>d.T[t])).map(t=>`<option>${t}</option>`).join('')}</select><select id="so" aria-label="Sort"><option value="net">Best selling</option><option value="stock">Most stock</option><option value="rr">Highest parcel return</option></select></div><div class="list" id="list"></div></div><div class="card" id="det"></div></div>`;
 ['q','ft','so'].forEach(i=>$(i).addEventListener('input',listDesigns));$('list').onclick=e=>{const b=e.target.closest('.item');if(b)detail(b.dataset.b)};
 detail(sel&&M.D.has(sel)?sel:ds().sort((x,y)=>y.net-x.net)[0].b)}
function detail(b){sel=b;listDesigns();const d=M.D.get(b);if(!d)return;const v=verdict(d),types=TO.filter(t=>d.T[t]&&(d.T[t].D+d.T[t].stock+d.T[t].S)>0);
 $('det').innerHTML=`<h2>${esc(d.name)} ${pill(v)}</h2><div class="sub">${esc(d.b)} • ${types.map(esc).join(', ')}</div>
 <div class="kpis"><div class="kpi"><small>Delivery out</small><b>${fmt(d.D)}</b></div><div class="kpi"><small>Actual delivery</small><b>${fmt(d.net)}</b></div><div class="kpi"><small>Parcel return</small><b>${fmt(d.P)}</b><small>${d.rr}% of actual</small></div><div class="kpi"><small>Kept by customers</small><b>${fmt(d.kept)}</b></div><div class="kpi"><small>Stock</small><b>${fmt(d.stock)}</b></div><div class="kpi"><small>Sell-through</small><b>${d.st}%</b></div><div class="kpi"><small>Order stitch</small><b>${fmt(d.S)}</b></div></div>
 <h3>By product (Jama / Payjama / Saree …)</h3><div class="tw"><table><tr><th>Product</th><th>Delivery out</th><th>Actual</th><th>Parcel return</th><th>Kept</th><th>Stock</th><th>Sell-through</th><th>Stitch order</th></tr>${types.map(t=>{const x=d.T[t];return `<tr><td>${t}</td><td>${fmt(x.D)}</td><td><b>${fmt(x.net)}</b></td><td>${fmt(x.P)}</td><td>${fmt(x.kept)}</td><td>${fmt(x.stock)}</td><td>${stPill(x.st)}</td><td>${fmt(x.S)}</td></tr>`}).join('')}</table></div>
 <h3>Weekly demand</h3><div class="chart"><canvas id="cW"></canvas></div>
 <div class="two"><div><h3>Delivery out by stitched size</h3><div class="chart" style="height:200px"><canvas id="cS"></canvas></div></div><div><h3>Product mix (actual delivery)</h3><div class="chart" style="height:200px"><canvas id="cM"></canvas></div></div></div>
 <h3>All SKUs <span class="sub">(click a row to trace it in "How it works")</span></h3><div class="tw" style="max-height:340px;overflow:auto"><table id="skut"><tr><th>SKU</th><th>Type</th><th>Delivery out</th><th>Actual</th><th>Parcel return</th><th>Stock</th></tr>${Object.entries(d.sku).sort((x,y)=>y[1].D-x[1].D).map(([k,s])=>`<tr class="click" data-sku="${esc(k)}"><td>${esc(k)}</td><td>${esc(s.type)}</td><td>${s.D}</td><td>${s.net}</td><td>${s.P}</td><td>${s.stock}</td></tr>`).join('')}</table></div>`;
 $('skut').onclick=e=>{const r=e.target.closest('tr.click');if(r){traceSku=r.dataset.sku;go('howto')}};
 weekChart('cW',w=>d.wk[w]||{D:0,R:0,P:0});const sk=Object.keys(d.sz).sort();mk('cS',{type:'bar',data:{labels:sk,datasets:[{data:sk.map(k=>d.sz[k]),backgroundColor:css('--gold'),borderRadius:3,maxBarThickness:28}]},options:axes()});
 mk('cM',{type:'bar',data:{labels:types,datasets:[{data:types.map(t=>d.T[t].net),backgroundColor:css('--ind'),borderRadius:3,maxBarThickness:18}]},options:hbar()})}

/* ---------- 5. Saree ---------- */
function saree(){const a=ds().filter(d=>d.T.Saree&&(d.T.Saree.D+d.T.Saree.stock)>0).map(d=>({d,x:d.T.Saree}));
 const q=($('sq')||{}).value||'',so=($('ss')||{}).value||'net';const t={D:0,R:0,P:0,stock:0,net:0,kept:0};a.forEach(({x})=>{for(const k of Object.keys(t))t[k]+=x[k]});
 const dead=a.filter(({x})=>x.stock>=R.deadMinStock&&x.kept<=R.deadMaxNet),top=[...a].sort((p,r)=>r.x.net-p.x.net).slice(0,5);
 const rows=a.filter(({d})=>!q||d.name.toLowerCase().includes(q.toLowerCase())||d.b.toLowerCase().includes(q.toLowerCase())).sort((p,r)=>r.x[so]-p.x[so]);
 const wkS={};M.W.forEach(w=>wkS[w]={D:0,R:0,P:0});for(const [sku,day,k,qq] of DATA.E){if(k==='S')continue;const p=M.prod.get(sku);if(!p||p.type!=='Saree'||p.cat!==C.category)continue;const w=wk(day);if(wkS[w])wkS[w][k]+=qq}
 $('view').innerHTML=`<div class="card"><h2>Saree</h2><div class="sub">Saree products only. Click a row to open the whole design.</div>
 <div class="kpis"><div class="kpi"><small>Saree designs</small><b>${a.length}</b><small>${a.filter(({x})=>x.net>0).length} sold</small></div><div class="kpi"><small>Actual delivery</small><b>${fmt(t.net)}</b></div><div class="kpi"><small>Parcel return</small><b>${fmt(t.P)}</b><small>${t.net?Math.round(t.P/t.net*100):0}% of actual</small></div><div class="kpi"><small>Saree stock</small><b>${fmt(t.stock)}</b></div><div class="kpi"><small>Dead stock</small><b>${dead.length}</b><small>${fmt(dead.reduce((s,{x})=>s+x.stock,0))} pcs</small></div></div>
 <div class="two"><div><h3>Top 5 Saree</h3>${bars(top.map(t=>({n:t.d.name,c:t.d.b,v:t.x.net})))}</div><div><h3>Weekly Saree demand</h3><div class="chart" style="height:220px"><canvas id="cSW"></canvas></div></div></div>
 <h3>All Saree designs</h3><div class="row"><input id="sq" placeholder="Search…" value="${esc(q)}"><select id="ss"><option value="net">Best selling</option><option value="stock">Most stock</option><option value="rr">Highest parcel return</option></select></div>
 <div class="tw" style="max-height:480px;overflow:auto"><table><tr><th>Design</th><th>Delivery out</th><th>Actual</th><th>Parcel return</th><th>Stock</th><th>Sell-through</th><th>Status</th></tr>${rows.slice(0,400).map(({d,x})=>`<tr class="click" data-b="${esc(d.b)}"><td>${esc(d.name)} <span class="sub">${esc(d.b)}</span></td><td>${fmt(x.D)}</td><td><b>${fmt(x.net)}</b></td><td>${fmt(x.P)}</td><td>${fmt(x.stock)}</td><td>${stPill(x.st)}</td><td>${pill(verdict(x))}</td></tr>`).join('')}</table></div></div>`;
 $('ss').value=so;$('sq').oninput=()=>{saree();const e=$('sq');e.focus();e.setSelectionRange(e.value.length,e.value.length)};$('ss').onchange=saree;
 $('view').querySelector('table:last-of-type').onclick=e=>{const r=e.target.closest('tr.click');if(r){sel=r.dataset.b;go('designs')}};
 weekChart('cSW',w=>wkS[w]||{D:0,R:0,P:0})}

/* ---------- 5b. How it works (worked example + trace any SKU) ---------- */
let traceSku=null;
const flow=(o)=>{const box=(l,n,c,s)=>`<div style="flex:1;min-width:120px;border:1px solid var(--line);border-radius:8px;padding:8px 10px;border-top:3px solid var(--${c})"><small style="color:var(--ink2)">${l}</small><div style="font:700 24px var(--n)">${n}</div><small style="color:var(--ink2)">${s||''}</small></div>`,ar=t=>`<div style="align-self:center;color:var(--ink2);font-size:12px;text-align:center;min-width:60px">→<br>${t}</div>`;
 return `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:stretch">${box('Delivery out',o.D,'teal','given to delivery team (Stock Out)')}${ar('− not delivered')}${box('Not delivered',o.R,'gold','brought back to stock (Stock In, Delivery Return)')}${ar('')}${box('Actual delivery',o.net,'ind','out − not delivered')}${ar('− parcel return')}${box('Parcel return',o.P,'clay','customer returned it (Stock In, Parcel)')}${ar('')}${box('Kept by customers',o.kept,'ind','actual − parcel return')}</div>`};
function howto(){const v=$('view');
 v.innerHTML=`<div class="card"><h2>How the numbers work: a 10-piece example</h2><div class="sub">Example: 10 Sahiba saree blouses are in stock.</div>
 <ol style="margin:8px 0 12px;padding-left:20px"><li>You hand all <b>10</b> to the delivery team → <b>Stock Out, Delivery</b>. Stock is now 0.</li><li>The team delivers <b>8</b> and brings <b>2</b> back → <b>Stock In, Delivery Return</b> (2). Stock is now <b>2</b>.</li><li><b>Actual delivery = 10 − 2 = 8.</b></li><li>Later one customer returns a piece they did not like → <b>Stock In, Return Type Parcel</b> (1). Stock is now 3, <b>parcel return = 1</b>, and kept by customers = 8 − 1 = <b>7</b>.</li></ol>
 ${flow({D:10,R:2,net:8,P:1,kept:7})}<div class="note">Product Table "Total Delivery" already equals out − not delivered (8 here). This dashboard checks that for every SKU below.</div></div>
 <div class="card"><h2>Trace a real SKU</h2><div class="sub">Pick any SKU to see its events, the flow above with real numbers, and a check against your Product Table.</div>
 <div class="row"><input id="tq" list="tl" placeholder="Type a SKU or design name, e.g. SD0524464BL" style="flex:1;min-width:240px" aria-label="SKU"><datalist id="tl">${[...M.prod.keys()].filter(k=>M.ev.has(k)).slice(0,3000).map(k=>`<option value="${esc(k)}">`).join('')}</datalist><button class="p" id="tg">Trace</button></div><div id="tr"></div></div>`;
 const run=()=>{let k=$('tq').value.trim();if(!M.prod.has(k)){const q=k.toLowerCase(),f=[...M.prod.entries()].find(([s,p])=>M.ev.has(s)&&(s.toLowerCase()===q||(p.name||'').toLowerCase()===q));k=f?f[0]:k}
  const p=M.prod.get(k);if(!p){$('tr').innerHTML='<div class="empty">SKU not found.</div>';return}traceSku=k;
  const d=M.D.get(p.b),s=d.sku[k],evs=(M.ev.get(k)||[]).slice().sort((a,b)=>a[0]<b[0]?-1:1),lab={D:'Delivery out (Stock Out)',R:'Not delivered (Stock In, Delivery Return)',P:'Parcel return (Stock In, Parcel)',S:'Order stitch (Stock In)'};
  const fromEv=s.D-s.R, ok=p.td==null?null:(Math.abs(p.td-((M.ev.get(k)||[]).reduce((a,[,kk,q])=>a+(kk==='D'?q:kk==='R'?-q:0),0)))<=0);
  $('tr').innerHTML=`<h3>${esc(k)} <span class="sub">${esc(p.name||'')} • ${esc(p.type)}</span></h3>${flow(s)}
  <div class="kpis"><div class="kpi"><small>Stock now (Product Table column A)</small><b>${fmt(s.stock)}</b></div><div class="kpi"><small>Total Delivery (Product Table)</small><b>${p.td==null?'-':p.td}</b></div><div class="kpi"><small>Out − not delivered (Action table)</small><b>${evs.reduce((a,[,kk,q])=>a+(kk==='D'?q:kk==='R'?-q:0),0)}</b></div><div class="kpi"><small>Check</small><b style="font-size:18px">${ok==null?'n/a':ok?'<span class="pill g">Matches</span>':'<span class="pill y">Differs</span>'}</b></div></div>
  <div class="tw" style="max-height:300px;overflow:auto"><table><tr><th>Date</th><th style="text-align:left">What happened</th><th>Pcs</th></tr>${evs.map(([day,kk,q])=>`<tr><td>${day}</td><td style="text-align:left">${lab[kk]}</td><td>${q}</td></tr>`).join('')||'<tr><td colspan="3">No delivery events for this SKU.</td></tr>'}</table></div><div class="note">Daily stock entries and other stock movements are not listed here; only delivery out, not delivered, parcel return and order stitch.</div>`};
 $('tg').onclick=run;$('tq').onkeydown=e=>{if(e.key==='Enter')run()};if(traceSku){$('tq').value=traceSku;run()}else{const d0=M.D.get('SD0524464'),k0=d0&&Object.keys(d0.sku).find(x=>/BL$/.test(x));if(k0){$('tq').value=k0;run()}}}

/* ---------- 6. Geography ---------- */
// DATA.G rows: [country, division, district, area, month, status(D|R), parcels]
const lc=s=>String(s||'').toLowerCase();
const outletFor={district:(c,d)=>C.outlets.filter(o=>lc(o.country)==lc(c)&&lc(o.district)==lc(d)),area:(c,d,a)=>C.outlets.filter(o=>lc(o.country)==lc(c)&&lc(o.district)==lc(d)&&o.area&&lc(a).includes(lc(o.area)))};
function geoAgg(keyFn){const m=new Map();for(const [c,dv,di,ar,mo,st,n] of DATA.G||[]){const k=keyFn(c,dv,di,ar);if(!m.has(k.key))m.set(k.key,{...k,D:0,R:0,X:0});m.get(k.key)[st]+=n}
 return [...m.values()].map(x=>({...x,tot:x.D+x.R+x.X,rr:x.D+x.R+x.X?Math.round((x.R+x.X)/(x.D+x.R+x.X)*100):0}))}
const nk=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
let gsel=null,gmetric='tot';
function geo(){const v=$('view');if(!DATA.G||!DATA.G.length){v.innerHTML=`<div class="card"><h2>Geography</h2><div class="empty">No customer location data in data.json yet.<br>In admin.html, load your customer location tab and rebuild data.json. See README.md section "Geography".</div></div>`;return}
 const home=C.homeCountry,all=geoAgg((c,dv,di)=>({key:c+'|'+di,c,dv,di})),unk=all.filter(x=>x.c===home&&/^unknown/i.test(x.di)).reduce((s,x)=>s+x.tot,0);
 const bd=all.filter(x=>x.c===home&&x.di&&!/^unknown/i.test(x.di)),tot=bd.reduce((s,x)=>s+x.tot,0),abroad=geoAgg(c=>({key:c,c})).filter(x=>x.c!==home);
 bd.forEach(x=>{x.share=tot?+(x.tot/tot*100).toFixed(1):0;x.out=outletFor.district(x.c,x.di);x.cand=!x.out.length&&x.share>=C.geo.opportunityMinShare});bd.sort((a,b)=>b.tot-a.tot);
 const cands=bd.filter(x=>x.cand),by=new Map(bd.map(x=>[nk(x.di),x]));gsel=gsel&&by.has(nk(gsel))?gsel:bd[0].di;
 v.innerHTML=`<div class="kpis"><div class="kpi"><small>Parcels in ${esc(home)}</small><b>${fmt(tot)}</b>${unk?`<small>+${unk} with unknown district</small>`:''}</div><div class="kpi"><small>Districts reached</small><b>${bd.length}</b><small>of 64</small></div><div class="kpi"><small>Districts with an outlet</small><b>${bd.filter(x=>x.out.length).length}</b></div><div class="kpi"><small>Outlet candidates</small><b>${cands.length}</b><small>no outlet, share ≥ ${C.geo.opportunityMinShare}%</small></div><div class="kpi"><small>Parcels abroad</small><b>${fmt(abroad.reduce((s,x)=>s+x.tot,0))}</b><small>${abroad.length} ${abroad.length==1?'country':'countries'}</small></div></div>
 <div class="grid"><div class="card"><h2>Parcel map</h2><div class="sub">Darker = more parcels. Dashed gold outline = outlet candidate. Dot = district with an outlet. Click a district for its areas.</div>
  <div class="tabs sm" id="gm"></div><div id="mapbox" style="position:relative"><svg id="map" viewBox="0 0 ${BD_GEO.w} ${BD_GEO.h}" role="img" aria-label="Bangladesh district parcel map" style="width:100%;max-height:78vh;display:block"></svg><div id="tip" class="note" style="position:absolute;pointer-events:none;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-size:13px;color:var(--ink);display:none;white-space:nowrap;z-index:5"></div></div>
  <div class="note">Problem rate = cancelled, exchanged or re-delivered parcels ÷ all parcels.</div><div class="legend" style="margin-top:8px"><span style="--c:var(--ind)">Many parcels</span><span style="--c:var(--ind2)">Few parcels</span><span style="--c:var(--grid)">None</span></div></div>
 <div style="display:flex;flex-direction:column;gap:14px;min-width:0"><div class="card"><h2>Outlet candidates</h2><div class="sub">No outlet and ≥ ${C.geo.opportunityMinShare}% of all parcels. Volume is one signal; also check return rate, rent and courier cost.</div>${cands.length?bars(cands.slice(0,8).map(x=>({n:x.di,c:x.dv,v:x.tot})),'var(--gold)'):'<div class="empty">No district without an outlet passes the threshold.</div>'}</div>
 <div class="card"><h2>Top 15 districts</h2><div class="chart" style="height:340px"><canvas id="cG"></canvas></div></div></div>
 <div class="card full"><h2>All districts</h2><div class="row"><input id="gq" placeholder="Search district…"></div><div class="tw" style="max-height:420px;overflow:auto"><table id="gt"></table></div></div>
 <div class="card full" id="gd"></div>
 <div class="card full"><h2>Outside ${esc(home)}</h2><div class="tw"><table><tr><th>Country</th><th>Parcels</th><th>Problem rate</th><th>Outlet</th></tr>${abroad.sort((a,b)=>b.tot-a.tot).map(x=>{const o=C.outlets.filter(o=>lc(o.country)==lc(x.c));return `<tr><td>${esc(x.c)}</td><td>${fmt(x.tot)}</td><td>${x.rr}%</td><td>${o.length?`<span class="pill g">${esc(o.map(z=>z.name).join(', '))}</span>`:'<span class="pill n">None</span>'}</td></tr>`}).join('')||'<tr><td>No foreign parcels</td></tr>'}</table></div></div></div>
 <div class="note">District boundaries: geoBoundaries (CC BY 4.0), Bangladesh Bureau of Statistics / OCHA, simplified.</div>`;
 const t15=bd.slice(0,15);mk('cG',{type:'bar',data:{labels:t15.map(x=>x.di),datasets:[{data:t15.map(x=>x.tot),backgroundColor:t15.map(x=>x.out.length?css('--ind'):css('--gold')),borderRadius:3,maxBarThickness:18}]},options:hbar()});
 const drawMap=()=>{const key=gmetric,vals=bd.map(x=>key=='rr'?x.rr:x.tot),mx=Math.max(1,...vals),svg=$('map'),tip=$('tip');
  svg.innerHTML=Object.entries(BD_GEO.d).map(([name,g])=>{const x=by.get(nk(name));const val=x?(key=='rr'?x.rr:x.tot):0;const op=x&&val>0?(.15+.85*Math.sqrt(val/mx)).toFixed(2):0;
   const sel=nk(name)==nk(gsel);return `<path data-n="${esc(name)}" d="${g.p}" fill="${x&&val>0?(key=='rr'?'var(--clay)':'var(--ind)'):'var(--grid)'}" fill-opacity="${x&&val>0?op:1}" stroke="${sel?'var(--ink)':x&&x.cand?'var(--gold)':'var(--card)'}" stroke-width="${sel?2.2:x&&x.cand?1.6:.7}" ${x&&x.cand&&!sel?'stroke-dasharray="4 2"':''} style="cursor:pointer"/>`}).join('')
   +bd.filter(x=>x.out.length&&BD_GEO.d[Object.keys(BD_GEO.d).find(n=>nk(n)==nk(x.di))]).map(x=>{const g=BD_GEO.d[Object.keys(BD_GEO.d).find(n=>nk(n)==nk(x.di))];return `<g pointer-events="none"><circle cx="${g.c[0]}" cy="${g.c[1]}" r="6" fill="var(--gold)" stroke="var(--card)" stroke-width="2"/><text x="${g.c[0]+9}" y="${g.c[1]+4}" font-size="11" fill="var(--ink)" font-family="var(--f)">${esc(x.di)}${x.out.length>1?' ('+x.out.length+' outlets)':''}</text></g>`}).join('');
  svg.onmousemove=e=>{const p=e.target.closest('path');if(!p){tip.style.display='none';return}const x=by.get(nk(p.dataset.n)),r=$('mapbox').getBoundingClientRect();tip.style.display='block';
   tip.innerHTML=`<b>${esc(p.dataset.n)}</b><br>${x?`${fmt(x.tot)} parcels (${x.share}%)<br>Problem rate ${x.rr}%<br>${x.out.length?'Outlet: '+esc(x.out.map(z=>z.name).join(', ')):x.cand?'<b>Outlet candidate</b>':'No outlet'}`:'No parcels'}`;
   tip.style.left=Math.min(e.clientX-r.left+12,r.width-170)+'px';tip.style.top=(e.clientY-r.top+12)+'px'};
  svg.onmouseleave=()=>tip.style.display='none';svg.onclick=e=>{const p=e.target.closest('path');if(p){const x=by.get(nk(p.dataset.n));if(x){gsel=x.di;drawMap();areas(x.di,home);$('gd').scrollIntoView({behavior:'smooth',block:'nearest'})}}}};
 tabs('gm',['tot','rr'],k=>{gmetric=k;drawMap()},['Parcels','Problem rate']);
 const draw=()=>{const q=lc($('gq').value);$('gt').innerHTML='<tr><th>District</th><th>Division</th><th>Parcels</th><th>Share</th><th>Problem rate</th><th>Outlet</th></tr>'+bd.filter(x=>!q||lc(x.di).includes(q)).map(x=>`<tr class="click" data-d="${esc(x.di)}"><td>${esc(x.di)}</td><td>${esc(x.dv)}</td><td>${fmt(x.tot)}</td><td>${x.share}%</td><td>${x.rr}%</td><td>${x.out.length?`<span class="pill g">${esc(x.out.map(z=>z.name).join(', '))}</span>`:x.cand?'<span class="pill y">Candidate</span>':'<span class="pill n">None</span>'}</td></tr>`).join('')};
 draw();$('gq').oninput=draw;$('gt').onclick=e=>{const r=e.target.closest('tr.click');if(r){gsel=r.dataset.d;drawMap();areas(gsel,home)}};areas(gsel,home)}
function areas(di,home){const rows=geoAgg((c,dv,d,a)=>({key:c+'|'+d+'|'+a,c,d,a})).filter(x=>x.c===home&&nk(x.d)==nk(di)&&x.a),tot=rows.reduce((s,x)=>s+x.tot,0);
 rows.forEach(x=>{x.share=tot?+(x.tot/tot*100).toFixed(1):0;x.out=outletFor.area(x.c,x.d,x.a);x.unc=C.geo.unreliableAreas.some(u=>lc(u)==lc(x.a));x.cand=!x.out.length&&!x.unc&&x.share>=C.geo.areaMinShare});rows.sort((a,b)=>b.tot-a.tot);
 $('gd').innerHTML=`<h2>Inside ${esc(di)}: areas</h2><div class="sub">Click a district above to switch. Outlet match is by area name in config.js. "Unclear data" areas are default fillers in the sheet (see README).</div>`+(rows.length?`<div class="tw" style="max-height:360px;overflow:auto"><table><tr><th>Area</th><th>Parcels</th><th>Share of ${esc(di)}</th><th>Problem rate</th><th>Outlet</th></tr>${rows.map(x=>`<tr><td>${esc(x.a)}</td><td>${fmt(x.tot)}</td><td>${x.share}%</td><td>${x.rr}%</td><td>${x.out.length?`<span class="pill g">${esc(x.out.map(z=>z.name).join(', '))}</span>`:x.unc?'<span class="pill n">Unclear data</span>':x.cand?'<span class="pill y">Candidate</span>':'<span class="pill n">None</span>'}</td></tr>`).join('')}</table></div>`:'<div class="empty">No area-level data for this district.</div>')}

/* ---------- 7. Admin (password-protected "Update data now") ---------- */
// The password is checked by the Google Apps Script backend (Code.gs), never in this page.
let adminPw=null,adminMsg='';
function admin(){const v=$('view');
 if(!C.apiUrl){v.innerHTML=`<div class="card"><h2>Admin</h2><div class="sub">The backend is not connected yet. Deploy Code.gs and paste its web-app URL into <b>apiUrl</b> in config.js (README → "One-time setup: backend"). Until then the dashboard shows the data.json file, which you can still build with admin.html.</div></div>`;return}
 if(!adminPw){v.innerHTML=`<div class="card" style="max-width:420px"><h2>Admin sign in</h2><div class="sub">Enter the admin password to update the data. Viewers do not need it.</div><div class="row"><input type="password" id="pw" placeholder="Password" autocomplete="current-password" style="flex:1"><button class="p" id="si">Sign in</button></div><div class="note" id="am">${esc(adminMsg)}</div></div>`;
  const go1=async()=>{const pw=$('pw').value;$('si').disabled=true;$('am').textContent='Checking…';const r=await api({password:pw,action:'ping'});if(r.ok){adminPw=pw;adminMsg='';admin()}else{adminMsg=r.error;$('am').textContent=r.error;$('si').disabled=false}};
  $('si').onclick=go1;$('pw').onkeydown=e=>{if(e.key==='Enter')go1()};return}
 v.innerHTML=`<div class="card" style="max-width:640px"><h2>Admin</h2><div class="sub">The backend reads your Google Sheets directly (Inventory workbook: Action Table + Product Table, and the Delivery workbook: Cleaned_Location_26) and saves the result for everyone. Nothing to download.</div>
 <div class="kpis"><div class="kpi"><small>Data currently shown</small><b style="font-size:18px">${DATA?esc(new Date(DATA.generated).toLocaleString()):'none yet'}</b></div></div>
 <div class="row"><button class="p" id="up">Update data now</button><button id="so">Sign out</button></div><div class="note" id="am" role="status">${esc(adminMsg)}</div></div>`;
 $('so').onclick=()=>{adminPw=null;adminMsg='';admin()};
 $('up').onclick=async()=>{$('up').disabled=true;$('am').textContent='Reading the sheets and building… this can take up to a minute.';const r=await api({password:adminPw,action:'refresh'});
  if(!r.ok){adminMsg=r.error;if(/password/i.test(r.error))adminPw=null;admin();return}
  const s=r.summary;adminMsg=`Updated: ${s.events} delivery/return/stitch rows (${s.from} to ${s.to}), ${s.products} products, ${s.parcels} parcels, in ${s.seconds}s. Dashboard tabs now show it.`;
  await loadData();admin()}}
async function api(body){try{const r=await fetch(C.apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)});return await r.json()}catch(e){return{ok:false,error:'Could not reach the backend ('+e.message+'). Check apiUrl in config.js and that the web app is deployed for "Anyone".'}}}

/* ---------- 8. startup ---------- */
function defects(){const v=$('view'),F=DATA.F||[],P=M.prod,CATS=[['B','Category B',M.stockB],['C','Category C',M.stockC]],ty=sku=>{const p=P.get(sku);return p?p.type:'Other'},nmOf=sku=>{const p=P.get(sku);return p&&M.D.get(p.b)?M.D.get(p.b).name:sku};
 if(!F.length){v.innerHTML='<div class="card"><h2>Defects</h2><div class="empty">No Category B / C rows in data.json yet. Update data in Admin.</div></div>';return}
 const agg={};for(const [sku,day,c,fl,op,q] of F){const a=agg[c]||(agg[c]={I:0,O:0,mo:{},op:{},ty:{},sku:{}});a[fl]+=q;const m=day.slice(0,7);(a.mo[m]||(a.mo[m]={I:0,O:0}))[fl]+=q;(a.op[op]||(a.op[op]={I:0,O:0}))[fl]+=q;const t=ty(sku);(a.ty[t]||(a.ty[t]={I:0,O:0}))[fl]+=q;(a.sku[sku]||(a.sku[sku]={I:0,O:0}))[fl]+=q}
 const months=[...new Set(F.map(r=>r[1].slice(0,7)))].sort(),opTab=o=>'<table><tr><th>Operation</th><th>Stock in</th><th>Stock out</th></tr>'+Object.entries(o).sort((a,b)=>b[1].I+b[1].O-a[1].I-a[1].O).map(([k,x])=>`<tr><td>${esc(k)}</td><td>${fmt(x.I)}</td><td>${fmt(x.O)}</td></tr>`).join('')+'</table>';
 v.innerHTML=`<div class="card"><h2>Defects</h2><div class="sub">Stock in = pieces added to the category. Stock out = pieces taken out. Current stock is the live count.</div></div>`+CATS.map(([c,l,st])=>{const a=agg[c]||{I:0,O:0,mo:{},op:{},ty:{},sku:{}},top=Object.entries(a.sku).sort((x,y)=>y[1].I-x[1].I).slice(0,10);return `<div class="card" style="margin-top:14px"><h2>${l}</h2><div class="kpis"><div class="kpi"><small>Current stock</small><b>${fmt(st)}</b></div><div class="kpi"><small>Stock in</small><b>${fmt(a.I)}</b></div><div class="kpi"><small>Stock out</small><b>${fmt(a.O)}</b></div><div class="kpi"><small>In minus out</small><b>${fmt(a.I-a.O)}</b></div></div>
 <div class="legend"><span style="--c:var(--clay)">Stock in</span><span style="--c:var(--ind)">Stock out</span></div><div class="chart" style="height:210px"><canvas id="cd${c}"></canvas></div>
 <div class="grid"><div><h3>By operation</h3><div class="tw">${opTab(a.op)}</div></div><div><h3>By product type</h3><div class="tw">${opTab(a.ty).replace('Operation','Type')}</div></div></div>
 <h3>Top 10 SKUs by stock in</h3><div class="tw"><table><tr><th>Design</th><th>SKU</th><th>Type</th><th>Stock in</th><th>Stock out</th></tr>${top.map(([s,x])=>`<tr><td>${esc(nmOf(s))}</td><td>${esc(s)}</td><td>${esc(ty(s))}</td><td>${fmt(x.I)}</td><td>${fmt(x.O)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No rows</td></tr>'}</table></div></div>`}).join('');
 CATS.forEach(([c])=>{const a=agg[c];if(!a)return;mk('cd'+c,{type:'bar',data:{labels:months,datasets:[{label:'Stock in',data:months.map(m=>(a.mo[m]||{I:0}).I),backgroundColor:css('--clay'),borderRadius:3,maxBarThickness:26},{label:'Stock out',data:months.map(m=>(a.mo[m]||{O:0}).O),backgroundColor:css('--ind'),borderRadius:3,maxBarThickness:26}]},options:axes()})})}
const VIEWS={overview,designs,saree,geo,defects,howto,admin};
const NEEDS_DATA={overview:1,designs:1,saree:1,geo:1,defects:1,howto:1};
function go(t){if(!VIEWS[t])t='overview';location.hash=t;[...$('tabs').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));Object.keys(charts).forEach(k=>{charts[k].destroy();delete charts[k]});
 if(NEEDS_DATA[t]&&!M){$('view').innerHTML='<div class="card"><div class="empty">No data yet. Open the Admin tab and press "Update data now" (or add data.json next to index.html).</div></div>';return}VIEWS[t]()}
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.t)};
function start(data){DATA=data;M=build(data);$('title').textContent=C.company+' Dashboard';document.title=C.company+' Dashboard';$('fallback').hidden=true;
 $('stat').textContent=`Category ${C.category} • ${M.mn} to ${M.mx} • ${M.D.size} designs • data updated ${new Date(data.generated).toLocaleString()}`;sel=null}
async function getJSON(u){const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j.error)throw new Error(j.error);return j}
async function loadData(){let err='';
 if(C.apiUrl){try{start(await getJSON(C.apiUrl+(C.apiUrl.includes('?')?'&':'?')+'t='+Date.now()));return true}catch(e){err=e.message}}
 try{start(await getJSON('data.json?'+Date.now()));return true}catch(e){$('stat').textContent='No data yet ('+(err||e.message)+').';$('fallback').hidden=false;return false}}
$('pick').onchange=async e=>{try{start(JSON.parse(await e.target.files[0].text()));go(location.hash.slice(1))}catch(x){$('stat').textContent='Could not read that file: '+x.message}};
addEventListener('hashchange',()=>go(location.hash.slice(1)));
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>go(location.hash.slice(1)));
loadData().then(()=>go(location.hash.slice(1)||'overview'));
