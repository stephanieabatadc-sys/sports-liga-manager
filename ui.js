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

/* ===== Basketball PDF layout shared by Scorecard and Match Result ===== */
window.SLM_drawBB=function(doc,o){
  /* points not given to a player are shown as one row so the team total matches the final score */
  const oth=(rows,t,s)=>{s=+s||0;const d=s-t;if(d<=0)return rows;rows=rows.slice();const r=['','Other points (no player)',String(d)],i=rows.findIndex(x=>!x[1]);i>=0?rows[i]=r:rows.push(r);return rows};
  o.home=oth(o.home,o.tA,o.sA);o.away=oth(o.away,o.tB,o.sB);if(+o.sA>o.tA)o.tA=+o.sA;if(+o.sB>o.tB)o.tB=+o.sB;
  const W=210,L=14,Rr=196,half=(Rr-L-6)/2,n=Math.max(o.home.length,o.away.length),fs=n>14?7.5:8.5,mh=n>14?5:6;
  let y=14;const ink=()=>doc.setTextColor(26,32,44);ink();
  doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text(o.league,W/2,y,{align:'center'});
  y+=7;doc.setFontSize(17);doc.text(o.title,W/2,y,{align:'center'});
  y+=4;doc.setFillColor(237,242,247);doc.rect(L,y,Rr-L,8,'F');doc.setFontSize(8.5);doc.setFont('helvetica','normal');
  doc.text(o.info.join('   |   '),L+2,y+5.3,{maxWidth:Rr-L-34});doc.text('Game #: '+o.id,Rr-2,y+5.3,{align:'right'});y+=13;
  if(o.box){doc.setFillColor(234,241,255);doc.rect(L,y,Rr-L,27,'F');doc.setFont('helvetica','bold');doc.setFontSize(12);
    doc.text(o.A,L+5,y+9,{maxWidth:62});doc.text(o.B,Rr-5,y+9,{align:'right',maxWidth:62});
    doc.setFontSize(28);doc.text(o.box.sa+'  -  '+o.box.sb,W/2,y+17,{align:'center'});doc.setFontSize(10.5);doc.text(o.box.text,W/2,y+24,{align:'center'});y+=33}
  const tbl=(rows,x,name,sum)=>{doc.setFont('helvetica','bolditalic');doc.setFontSize(10.5);doc.text(name,x,y,{maxWidth:half});
    doc.autoTable({startY:y+2,head:[['#','Player Name','PTS']],body:rows,foot:[['','TEAM TOTAL',sum>0?String(sum):'']],theme:'grid',margin:{left:x,right:W-x-half},tableWidth:half,
      styles:{fontSize:fs,cellPadding:1.3,lineColor:[203,213,224],lineWidth:.2,minCellHeight:mh,textColor:[26,32,44]},headStyles:{fillColor:[15,30,58],textColor:255,halign:'center'},
      footStyles:{fillColor:[255,255,255],textColor:[26,32,44],fontStyle:'bold'},alternateRowStyles:{fillColor:[241,245,249]},columnStyles:{0:{halign:'center',cellWidth:10},2:{halign:'center',cellWidth:16}}});
    return doc.lastAutoTable.finalY};
  const e1=tbl(o.home,L,o.A,o.tA),e2=tbl(o.away,L+half+6,o.B,o.tB);y=Math.max(e1,e2)+6;
  const t2=(head,body,cw)=>{doc.autoTable({startY:y,head:[head],body,theme:'grid',margin:{left:L,right:14},styles:{fontSize:9,fontStyle:'bold',cellPadding:1.8,lineColor:[203,213,224],lineWidth:.2,textColor:[26,32,44],halign:'center'},headStyles:{fillColor:[15,30,58],textColor:255,fontSize:8.5},columnStyles:{0:{halign:'left',cellWidth:cw}}});y=doc.lastAutoTable.finalY+5};
  t2(['Score by quarter',...o.heads],[[o.A,...o.ra],[o.B,...o.rb]],60);
  if(o.ks)t2(['Team statistics',o.A,o.B],o.ks,60);
  if(o.resultText||o.pog){const h=(o.resultText?7:0)+(o.pog?7:0)+3;doc.setFillColor(234,241,255);doc.rect(L,y,Rr-L,h,'F');doc.setFontSize(9.5);let yy=y+5.5;
    if(o.resultText){doc.setFont('helvetica','bold');doc.text('FINAL RESULT',L+2,yy);doc.text(o.resultText,L+44,yy,{maxWidth:Rr-L-46});yy+=7}
    if(o.pog){doc.setFont('helvetica','bold');doc.text('PLAYER OF THE GAME',L+2,yy);doc.text(o.pog.names+' - '+o.pog.pts+' pts',L+44,yy,{maxWidth:Rr-L-46})}y+=h+5}
  if(y>262){doc.addPage();y=16}
  doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text('OFFICIALS',L,y);y+=6.5;
  o.officials.forEach(([lab,val])=>{doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(lab+':',L,y);doc.line(L+38,y+1,L+98,y+1);if(val){doc.setFont('helvetica','bold');doc.text(val,L+40,y)}doc.setFont('helvetica','normal');doc.text('Signature:',L+104,y);doc.line(L+124,y+1,Rr,y+1);y+=7.5});
};

/* ===== Live scoring: shot clock, scroll keeping, split clock buttons ===== */
(function(){
  const SC={},K=id=>'slm_shot_'+id;
  function sc(id){if(!SC[id]){let s=null;try{s=JSON.parse(localStorage.getItem(K(id)))}catch(e){}SC[id]=Object.assign({ms:24000,sync:true,viol:false},s||{},{own:false,last:Date.now()})}return SC[id]}
  const keep=(id,s)=>{try{localStorage.setItem(K(id),JSON.stringify({ms:s.ms,sync:s.sync,viol:s.viol}))}catch(e){}};
  const txt=ms=>ms>5000?String(Math.ceil(ms/1000)):(Math.max(ms,0)/1000).toFixed(1);
  let ac=null;
  function buzz(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=420;g.gain.value=.25;o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.9)}catch(e){}}
  function html(s){return `<div class="sc-row"><div class="sc-tile" id="sc-tile"><div class="sc-lab">SHOT CLOCK</div><div class="sc-val" id="sc-val">24</div></div><div class="sc-ctl"><div class="sc-btns"><button type="button" class="sc-btn pri" onclick="X.sc('r24')">RESET 24</button><button type="button" class="sc-btn" onclick="X.sc('r14')">RESET 14</button><button type="button" class="sc-btn sm" onclick="X.sc('-')" aria-label="Minus one second">-1</button><button type="button" class="sc-btn sm" onclick="X.sc('+')" aria-label="Plus one second">+1</button></div><label class="sc-sync"><input type="checkbox" id="sc-sync" ${s.sync?'checked':''} onchange="X.sc('sync',this.checked)"> Sync with game clock</label><button type="button" class="sc-btn" id="sc-own" onclick="X.sc('toggle')" hidden>Start shot clock</button></div></div><div class="sc-alert" id="sc-alert" role="alert" hidden>Shot Clock Violation – Turnover</div>`}
  function paint(s,on){
    const v=document.getElementById('sc-val');if(!v)return;
    v.textContent=on?txt(s.ms):'--';
    document.getElementById('sc-tile').className='sc-tile'+(s.viol?' viol':'')+(on?'':' off');
    document.getElementById('sc-alert').hidden=!s.viol;
    const own=document.getElementById('sc-own');own.hidden=s.sync;own.textContent=s.own?'Pause shot clock':'Start shot clock';
  }
  function slot(){const el=document.getElementById('sc-slot');if(!el||el.dataset.ok||!MID)return;el.dataset.ok=1;el.innerHTML=html(sc(MID))}
  X.sc=(a,v)=>{const id=MID,s=sc(id);
    if(a==='r24'){s.ms=24000;s.viol=false}else if(a==='r14'){s.ms=14000;s.viol=false}
    else if(a==='+')s.ms=Math.min(24000,s.ms+1000);else if(a==='-')s.ms=Math.max(0,s.ms-1000);
    else if(a==='sync'){s.sync=!!v;s.own=false}else if(a==='toggle')s.own=!s.own;
    s.last=Date.now();keep(id,s);const m=mt(id);paint(s,!m||left(ck(m))>=24000)};
  const oc=X.clk;X.clk=(id,a)=>{const m=mt(id),c=ck(m);if(a==='start'&&c.run)return;if(a==='pause'&&!c.run)return;return oc(id,(a==='start'||a==='pause')?'go':a)};
  const op=X.per;X.per=async function(id){const r=await op.apply(this,arguments);const s=sc(id);s.ms=24000;s.viol=false;keep(id,s);return r};
  setInterval(()=>{
    const m=typeof MID!=='undefined'&&MID?mt(MID):null;if(!m||m.sport!=='basketball'||!document.getElementById('sc-val'))return;
    const s=sc(MID),now=Date.now(),dt=now-(s.last||now);s.last=now;
    const c=ck(m),on=left(c)>=24000;
    if(on&&!s.viol&&(s.sync?c.run:s.own)){s.ms-=dt;
      if(s.ms<=0){s.ms=0;s.viol=true;s.own=false;buzz();keep(MID,s);if(c.run)X.clk(MID,'pause')}
      else if(!s._k||now-s._k>1000){s._k=now;keep(MID,s)}}
    paint(s,on);
  },100);
  /* update the live scoring screen in place (no full rebuild), so nothing flashes or jumps */
  const setH=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML').set;
  function morph(a,b){
    if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName){a.replaceWith(b.cloneNode(true));return}
    if(a.nodeType!==1){if(a.data!==b.data)a.data=b.data;return}
    if(a.id==='sc-slot')return;
    for(const t of [...a.attributes])if(!b.hasAttribute(t.name))a.removeAttribute(t.name);
    for(const t of b.attributes)if(a.getAttribute(t.name)!==t.value)a.setAttribute(t.name,t.value);
    if(a.nodeName==='INPUT'){a.checked=b.checked;if(a.value!==b.value)a.value=b.value}
    const ac=[...a.childNodes],bc=[...b.childNodes];
    for(let i=0;i<bc.length;i++){i<ac.length?morph(ac[i],bc[i]):a.appendChild(bc[i].cloneNode(true))}
    for(let i=ac.length-1;i>=bc.length;i--)ac[i].remove();
  }
  let last='';
  const r0=render;render=function(){
    const k=V+'|'+MID,v=document.getElementById('view'),y=window.scrollY;
    const inPlace=V==='match'&&k===last&&v&&v.querySelector('.lv-clkcard');
    if(inPlace)Object.defineProperty(v,'innerHTML',{configurable:true,set(h){const t=document.createElement('div');setH.call(t,h);v.querySelectorAll('.back-row,.back-btn').forEach(e=>e.remove());const oe=[...v.children],ne=[...t.children],key=e=>e.nodeName+'.'+e.className;if(oe.length===ne.length&&oe.every((e,i)=>key(e)===key(ne[i])))oe.forEach((e,i)=>morph(e,ne[i]));else{window.__fb=(window.__fb||0)+1;setH.call(v,h)}}});
    try{r0.apply(this,arguments)}finally{if(inPlace)delete v.innerHTML}
    slot();last=V+'|'+MID;
    if(y>0&&k===last){scrollTo(0,y);requestAnimationFrame(()=>scrollTo(0,y))}};
})();

/* ===== Volleyball: how the point was scored + digs ===== */
(function(){
  const askOn=()=>{try{return localStorage.getItem('slm_askplayer')!=='0'}catch(e){return true}};
  const dlg=html=>new Promise(res=>{const d=document.getElementById('dlg');d.onclick=null;d.innerHTML=html;d.returnValue='';d.onclose=()=>res(d.returnValue);d.showModal()});
  const squad=(m,t)=>D.players.filter(x=>x.team===(t==='a'?m.a:m.b)).sort((a,b)=>a.no-b.no);
  const o=X.lvPt;
  X.lvPt=async(id,t,p)=>{
    const m=mt(id);if(!m||m.sport!=='volleyball'||!canScore(m)||m.status==='completed'||!askOn())return o(id,t,p);
    const pl=squad(m,t);if(!pl.length)return o(id,t,p);
    const r=await dlg(`<form method="dialog" class="pk"><h3>Who scored the point?</h3><p class="pk-sub">${esc(nm(t==='a'?m.a:m.b))}</p><div class="pk-grid">${pl.map(x=>`<button class="pk-p" value="${esc(x.id)}"><b>#${esc(x.no)}</b><span>${esc(x.name)}</span></button>`).join('')}</div><button class="btn ghost dk cfm-b" value="team">Team point (opponent error / no player)</button><button class="btn ghost dk cfm-b" value="x" formnovalidate>Cancel</button></form>`);
    if(!r||r==='x')return;
    if(r==='team')return X.pt(id,t,p);
    const k=await dlg(`<form method="dialog" class="pk"><h3>How was the point scored?</h3><div class="pk-grid"><button class="pk-p" value="kill"><b>Spike</b><span>Attack kill</span></button><button class="pk-p" value="blk"><b>Block</b><span>Block point</span></button><button class="pk-p" value="ace"><b>Ace</b><span>Service ace</span></button><button class="pk-p" value="skip"><b>Other</b><span>Not sure</span></button></div><button class="btn ghost dk cfm-b" value="x" formnovalidate>Cancel</button></form>`);
    if(!k||k==='x')return;
    const n=m.events.length;await X.pt(id,t,p,r);
    const m2=mt(id),e=m2.events[m2.events.length-1];
    if(k!=='skip'&&m2.events.length>n&&e&&e.pl===r){e.k=k;m2.vst=m2.vst||{};const s=m2.vst[r]=m2.vst[r]||{};s[k]=(s[k]||0)+1;await save('matches',m2)}
  };
  const ou=X.undo;
  X.undo=async id=>{const m=mt(id),e=m&&m.events&&m.events[m.events.length-1],n=m?m.events.length:0;const r=await ou(id);const m2=mt(id);
    if(e&&e.k&&e.pl&&m2&&m2.events.length<n&&m2.vst&&m2.vst[e.pl]){m2.vst[e.pl][e.k]=Math.max(0,(m2.vst[e.pl][e.k]||0)-1);await save('matches',m2)}return r};
  X.vbMore=async(id,t)=>{
    const m=mt(id);if(!m||!canScore(m)||m.status==='completed')return;const pl=squad(m,t),d=document.getElementById('dlg');
    if(!pl.length)return toast('This team has no players yet.',1);
    const draw=()=>{d.innerHTML=`<form method="dialog" class="pk"><h3>Digs</h3><p class="pk-sub">${esc(nm(t==='a'?m.a:m.b))}</p><div class="vb-rows">${pl.map(x=>`<div class="vb-r"><span><b>#${esc(x.no)}</b> ${esc(x.name)}</span><span class="vb-c"><button type="button" data-p="${esc(x.id)}" data-d="-1" aria-label="Remove one dig">-</button><b>${((m.vst||{})[x.id]||{}).dig||0}</b><button type="button" data-p="${esc(x.id)}" data-d="1" aria-label="Add one dig">+</button></span></div>`).join('')}</div><button class="btn dk cfm-b" value="x">Done</button></form>`};
    draw();d.returnValue='';
    d.onclick=async e=>{const b=e.target.closest('button[data-p]');if(!b)return;e.preventDefault();
      m.vst=m.vst||{};const s=m.vst[b.dataset.p]=m.vst[b.dataset.p]||{};s.dig=Math.max(0,(s.dig||0)+Number(b.dataset.d));
      draw();try{await DB.put('matches',m)}catch(err){toast('Could not save: '+(err.message||err),1)}};
    d.onclose=()=>{d.onclick=null};d.showModal();
  };
})();
