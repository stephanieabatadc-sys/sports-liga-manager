/* Sidebar cards + PWA install. Load after forms.js */
(function(){
const base=right;
right=function(){
  const l=leaguesF()[0];let h=base();
  if(!l)return h;
  const all=D.matches.filter(m=>m.league===l.id),done=all.filter(m=>m.status==='completed').sort((a,b)=>new Date(b.at)-new Date(a.at));
  const rows=done.slice(0,3).map(m=>{const r=calc(m);return `<div class="rs-row"><span>${esc(nm(m.a))} vs ${esc(nm(m.b))}</span><b>${r.tot[0]}–${r.tot[1]}</b></div>`}).join('');
  const stat=(v,t)=>`<div><strong>${v}</strong>${t}</div>`;
  const cards=`<div class="card rs"><b>Recent match results</b>${rows||'<div class="mut">Finished matches will appear here.</div>'}</div><div class="card rs"><b>League statistics</b><div class="rs-grid">${stat(D.teams.filter(t=>t.league===l.id).length,'Teams')}${stat(all.length,'Matches')}${stat(done.length,'Completed')}${stat(all.filter(m=>m.status==='upcoming').length,'Upcoming')}</div></div>`;
  const box=document.createElement('div');box.innerHTML=h;
  const top=[...box.children].find(c=>/^Top teams/.test(c.textContent));
  if(top)top.insertAdjacentHTML('afterend',cards);else box.insertAdjacentHTML('beforeend',cards);
  return box.innerHTML;
};
try{if(U&&D.leagues&&D.matches)render()}catch(e){console.warn(e)}

const btn=document.getElementById('ld-install');if(!btn)return;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let ev=null;
btn.hidden=!!standalone;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e});
addEventListener('appinstalled',()=>{btn.hidden=true;ev=null});
btn.addEventListener('click',install);
async function install(){
  if(ev){ev.prompt();await ev.userChoice;ev=null;return}
  let d=document.getElementById('ios-help');
  if(!d){d=document.createElement('dialog');d.id='ios-help';d.innerHTML='<h3>Install on iPhone or iPad</h3><ol><li>Open this page in Safari.</li><li>Tap the Share button.</li><li>Choose “Add to Home Screen”.</li><li>Tap “Add”.</li></ol><form method="dialog"><button class="btn">Got it</button></form>';document.body.appendChild(d)}
  const how=ios?['Open this page in Safari.','Tap the Share button.','Choose “Add to Home Screen”.','Tap “Add”.']:location.protocol==='file:'?['Installing does not work when index.html is opened from a folder.','Open the GitHub Pages link in Chrome or Edge.','Go to Settings and tap this button again.']:['Open the browser menu.','Choose “Install app” or “Add to Home screen”.','If it is already installed, open it from your home screen or app list.'];
  d.innerHTML='<h3>Add to Home Screen</h3><ol>'+how.map(t=>'<li>'+t+'</li>').join('')+'</ol><form method="dialog"><button class="btn">Got it</button></form>';
  d.showModal();
}
/* button in Settings */
function addToSettings(){
  const v=document.getElementById('view');
  if(!v||V!=='settings'||standalone||v.querySelector('.a2hs'))return;
  const b=document.createElement('button');b.type='button';b.className='a2hs';
  b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/></svg>Add Sports Liga Manager to Home Screen';
  b.onclick=install;v.appendChild(b);
}
const draw=render;render=function(){draw.apply(this,arguments);addToSettings()};
addToSettings();
})();

/* Teams page: collapsible rosters */
(function(){
  const open=new Set();
  function teamsUI(){
    const v=document.getElementById('view');if(!v||V!=='teams')return;
    const cards=[...v.querySelectorAll('.tcard')];if(!cards.length||v.querySelector('.tp-tools'))return;
    cards.forEach(c=>{
      const key=c.querySelector('.tc-id b').textContent+'|'+c.querySelector('.tc-id span').textContent,list=c.querySelector('.tc-list');
      c.dataset.key=key;if(!list)return;
      const t=document.createElement('button');t.type='button';t.className='btn ghost dk sm tc-tog';
      const sync=()=>{const o=open.has(key);c.classList.toggle('closed',!o);t.textContent=o?'Hide players ▴':'Show players ▾'};
      t.onclick=()=>{open.has(key)?open.delete(key):open.add(key);sync()};
      c.querySelector('.tc-acts').prepend(t);sync();
    });
    const bar=document.createElement('div');bar.className='tp-tools';
    bar.innerHTML='<input type="search" placeholder="Search team or player..." aria-label="Search teams"><button type="button" class="btn ghost dk sm" data-a="1">Expand all</button><button type="button" class="btn ghost dk sm" data-a="0">Collapse all</button>';
    const first=v.querySelector('.tp-actions');(first||v.firstChild).after(bar);
    bar.querySelector('input').oninput=e=>{const q=e.target.value.toLowerCase().trim();
      cards.forEach(c=>{const hit=!q||c.textContent.toLowerCase().includes(q);c.style.display=hit?'':'none';if(q&&hit&&c.querySelector('.tc-list'))c.classList.remove('closed')})};
    bar.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>cards.forEach(c=>{if(!c.querySelector('.tc-list'))return;b.dataset.a==='1'?open.add(c.dataset.key):open.delete(c.dataset.key);c.classList.toggle('closed',b.dataset.a!=='1');c.querySelector('.tc-tog').textContent=b.dataset.a==='1'?'Hide players ▴':'Show players ▾'}));
  }
  const prev=render;render=function(){prev.apply(this,arguments);teamsUI()};teamsUI();
})();
