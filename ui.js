/* ui.js - visual helpers only (no data logic):
   1) glass top bar shrinks on scroll   2) KPI tiles tilt toward the pointer   3) Appearance panel: viewers pick their own colours (saved in this browser). */
(function(){
 var root=document.documentElement,bar=document.getElementById('topbar'),tick=false,KEY='shordindu-theme';
 function onScroll(){if(tick)return;tick=true;requestAnimationFrame(function(){if(bar)bar.classList.toggle('scrolled',window.scrollY>24);tick=false})}
 window.addEventListener('scroll',onScroll,{passive:true});onScroll();

 /* ---------- Appearance ---------- */
 var PRESETS=[
  {n:'Teal',bg:'#eff4f2',card:'#ffffff',ink:'#1d2433',acc:'#0f4a49'},
  {n:'Ivory',bg:'#f8f3ea',card:'#fffdf8',ink:'#2b2418',acc:'#8a4b1f'},
  {n:'Rose',bg:'#faf0f1',card:'#ffffff',ink:'#2a1a20',acc:'#9b2c4a'},
  {n:'Slate',bg:'#e9edf3',card:'#ffffff',ink:'#1b2433',acc:'#2f4a8a'},
  {n:'Dark',bg:'#0e1517',card:'#162024',ink:'#eceef4',acc:'#7fd6c6'},
  {n:'Midnight',bg:'#10131f',card:'#181c2c',ink:'#e9ecf8',acc:'#9db4ff'}];
 var VARS=['--bg','--card','--ink','--ink2','--line','--grid','--ind','--ind2','--navfg','--bgimg','--glass','--glass-line','color-scheme'];
 function hex(h){h=h.replace('#','');return [0,2,4].map(function(i){return parseInt(h.substr(i,2),16)})}
 function lum(h){var c=hex(h).map(function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
 function mix(a,b,t){return 'color-mix(in srgb,'+a+' '+Math.round(t*100)+'%,'+b+')'}
 function logoFor(bg){var s=document.querySelector('.brand picture source');if(s)s.media=bg?(lum(bg)<.35?'all':'not all'):'(prefers-color-scheme: dark)'}
 function apply(t){
  VARS.forEach(function(v){root.style.removeProperty(v)});
  if(!t){logoFor(null);return}
  var dark=lum(t.bg)<.35,st=root.style;
  st.setProperty('--bg',t.bg);st.setProperty('--card',t.card);st.setProperty('--ink',t.ink);
  st.setProperty('--ink2',mix(t.ink,t.bg,.68));st.setProperty('--line',mix(t.ink,t.bg,.14));st.setProperty('--grid',mix(t.ink,t.bg,.09));
  st.setProperty('--ind',t.acc);st.setProperty('--ind2',mix(t.acc,t.card,.16));st.setProperty('--navfg',lum(t.acc)>.4?'#10201f':'#ffffff');
  st.setProperty('--bgimg','radial-gradient(1100px 520px at 8% -8%,'+mix(t.acc,'transparent',.14)+',transparent 60%)');
  st.setProperty('--glass',mix(t.bg,'transparent',.66));st.setProperty('--glass-line',mix(t.acc,'transparent',.18));
  st.setProperty('color-scheme',dark?'dark':'light');logoFor(t.bg)}
 function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
 function save(t){try{t?localStorage.setItem(KEY,JSON.stringify(t)):localStorage.removeItem(KEY)}catch(e){}}
 function redraw(){if(typeof window.go==='function'){try{window.go((location.hash||'#overview').slice(1))}catch(e){}}}
 var cur=load();apply(cur);

 var host=document.querySelector('.topin');
 if(host){
  var btn=document.createElement('button');btn.className='themebtn';btn.type='button';btn.title='Appearance';btn.setAttribute('aria-label','Appearance');btn.setAttribute('aria-expanded','false');
  btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3a4 4 0 0 0 4-4C21.3 6 17.2 2 12 2z"/></svg>';
  host.appendChild(btn);
  var pan=document.createElement('div');pan.className='tpanel';pan.hidden=true;pan.setAttribute('role','dialog');pan.setAttribute('aria-label','Appearance');
  pan.innerHTML='<h2>Appearance</h2><div class="sub">Choose your own colours. Saved on this device only.</div><div class="pre"></div>'+
   '<div class="pk"><label for="tb">Page background</label><input type="color" id="tb"><label for="tc">Cards</label><input type="color" id="tc"><label for="tt">Text</label><input type="color" id="tt"><label for="ta">Accent</label><input type="color" id="ta"></div><div class="acts"><button type="button" id="tr">Reset to default</button></div>';
  document.body.appendChild(pan);
  var pre=pan.querySelector('.pre');
  PRESETS.forEach(function(p){var b=document.createElement('button');b.type='button';b.innerHTML='<i style="background:linear-gradient(90deg,'+p.bg+' 0 50%,'+p.acc+' 50%)"></i>'+p.n;b.onclick=function(){set(p)};pre.appendChild(b)});
  var q=function(id){return pan.querySelector('#'+id)},ids={tb:'bg',tc:'card',tt:'ink',ta:'acc'};
  function fill(){var t=cur||PRESETS[0],d=!cur&&window.matchMedia&&matchMedia('(prefers-color-scheme:dark)').matches?PRESETS[4]:t;Object.keys(ids).forEach(function(k){q(k).value=d[ids[k]]})}
  function set(t){cur={bg:t.bg,card:t.card,ink:t.ink,acc:t.acc};save(cur);apply(cur);fill();redraw()}
  Object.keys(ids).forEach(function(k){q(k).oninput=function(){var t=cur||{bg:q('tb').value,card:q('tc').value,ink:q('tt').value,acc:q('ta').value};t=Object.assign({},t);t[ids[k]]=q(k).value;cur=t;save(cur);apply(cur)};q(k).onchange=redraw});
  q('tr').onclick=function(){cur=null;save(null);apply(null);fill();redraw()};
  function toggle(o){pan.hidden=!o;btn.setAttribute('aria-expanded',String(o));if(o)fill()}
  btn.onclick=function(e){e.stopPropagation();toggle(pan.hidden)};
  document.addEventListener('click',function(e){if(e.isTrusted&&!pan.hidden&&!pan.contains(e.target)&&e.target!==btn)toggle(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!pan.hidden){toggle(false);btn.focus()}});
 }

 /* ---------- KPI tilt ---------- */
 var fine=window.matchMedia&&matchMedia('(pointer:fine)').matches,calm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(!fine||calm)return;
 document.addEventListener('pointermove',function(e){
  var k=e.target.closest&&e.target.closest('.kpis>.kpi');if(!k)return;
  var r=k.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  k.style.setProperty('--ry',((x-.5)*8).toFixed(2)+'deg');k.style.setProperty('--rx',((.5-y)*8).toFixed(2)+'deg');
  k.style.setProperty('--mx',(x*100).toFixed(0)+'%');k.style.setProperty('--my',(y*100).toFixed(0)+'%')});
 document.addEventListener('pointerout',function(e){
  var k=e.target.closest&&e.target.closest('.kpis>.kpi');if(!k||k.contains(e.relatedTarget))return;
  k.style.setProperty('--rx','0deg');k.style.setProperty('--ry','0deg')});
})();
