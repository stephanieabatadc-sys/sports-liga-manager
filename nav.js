/* nav.js - sidebar redesign, sport workspaces (quick actions + delete), sport labels in the
   league tools pages, and the new League Dashboard. Load LAST (after account.js).
   Works on top of the existing app: no data or database changes. */
(function(){
const $id=id=>document.getElementById(id);

/* ============================ icons ============================ */
const IC={
 dash:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
 trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
 ball:'<circle cx="12" cy="12" r="9.5"/><path d="M12 2.5v19M2.5 12h19"/><path d="M5.2 5.2c3.6 3.4 3.6 10.2 0 13.6M18.8 5.2c-3.6 3.4-3.6 10.2 0 13.6"/>',
 cal:'<rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/>',
 tools:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
 chart:'<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
 out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
 search:'<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
 chev:'<path d="m6 9 6 6 6-6"/>',
 left:'<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>',
 right:'<path d="m13 17 5-5-5-5"/><path d="m6 17 5-5-5-5"/>',
 x:'<path d="M18 6 6 18M6 6l12 12"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 trash:'<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
 arrow:'<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'
};
const svg=(k,s,cls)=>`<svg class="ic${cls?' '+cls:''}" width="${s||18}" height="${s||18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

/* ============================ sidebar ============================ */
const NK='slm_nav2';
const NS={sports:true,matches:false,tools:false,collapsed:false};
try{Object.assign(NS,JSON.parse(localStorage.getItem(NK)||'{}'))}catch(e){}
const saveNS=()=>{try{localStorage.setItem(NK,JSON.stringify(NS))}catch(e){}};
let SQ='',NAV_SCROLL=0,LASTKEY=null;
const MV=['mAll','mUp','mLive','mDone'];
const TV=['teams','schedule','scoring','standings','bracket','news','awards'];
const SETV=['settings','profile','password','notifprefs','help','notifications','accounts'];
const roleLabel=()=>adm()?'Administrator':'Committee member';
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase()||'?';
const avUrl=()=>{try{const v=localStorage.getItem('slm_avatar_'+((U&&U.id)||'x'));return v&&/^data:image\//.test(v)?v:''}catch(e){return ''}};
const nav2=v=>(X.nav?X.nav(v):(sport='all',X.go(v)));

function entries(){
  const ws=(V==='workspace'||V==='leagueWorkspace');
  return [
   {sec:'Overview',items:[
     {i:'dash',t:'League Dashboard',on:V==='dashboard',go:"X.sbGo('dashboard')"},
     {i:'trophy',t:'Leagues',on:V==='leagues'||V==='wizard',go:"X.sbGo('leagues')"}]},
   {sec:'League Operations',items:[
     {g:'sports',i:'ball',t:'Sports',kids:[
       {e:'🏀',t:'Basketball',on:ws&&sport==='basketball',go:"X.sbWs('basketball')"},
       {e:'🏐',t:'Volleyball',on:ws&&sport==='volleyball',go:"X.sbWs('volleyball')"}]},
     {g:'matches',i:'cal',t:'Matches',kids:[
       {t:'All Matches',on:V==='mAll',go:"X.sbGo('mAll')"},
       {t:'Upcoming',on:V==='mUp',go:"X.sbGo('mUp')"},
       {t:'Ongoing',on:V==='mLive',go:"X.sbGo('mLive')"},
       {t:'Completed',on:V==='mDone',go:"X.sbGo('mDone')"}]},
     {g:'tools',i:'tools',t:'League Tools',kids:[
       {t:'Teams & Players',on:V==='teams',go:"X.sbGo('teams')"},
       {t:'Schedule',on:V==='schedule',go:"X.sbGo('schedule')"},
       {t:'Live scoring',on:V==='scoring',go:"X.sbGo('scoring')"},
       {t:'Standings',on:V==='standings',go:"X.sbGo('standings')"},
       {t:'Brackets',on:V==='bracket',go:"X.sbGo('bracket')"},
       {t:'Announcements',on:V==='news',go:"X.sbGo('news')"},
       {t:'Awards',on:V==='awards',go:"X.sbGo('awards')"}]},
     {i:'users',t:'Committee',on:V==='committee',go:"X.sbGo('committee')"},
     {i:'chart',t:'Reports',on:V==='reports',go:"X.sbGo('reports')"}]},
   {sec:'Account',items:[
     {i:'gear',t:'Settings',on:SETV.includes(V),go:"X.sbGo('settings')"}]}
  ];
}
const itemHTML=e=>`<button type="button" class="sb-i${e.on?' on':''}" data-q="${esc(e.t.toLowerCase())}" title="${esc(e.t)}" onclick="${e.go}">${svg(e.i,18)}<span class="sb-t">${esc(e.t)}</span></button>`;
const groupHTML=e=>{
  const open=!!NS[e.g],hasOn=e.kids.some(k=>k.on);
  const q=[e.t].concat(e.kids.map(k=>k.t)).join(' ').toLowerCase();
  return `<div class="sb-g${open?' open':''}${hasOn?' has-on':''}" data-q="${esc(q)}"><button type="button" class="sb-i sb-gh" aria-expanded="${open}" title="${esc(e.t)}" onclick="X.sbTog('${e.g}')">${svg(e.i,18)}<span class="sb-t">${esc(e.t)}</span>${svg('chev',16,'sb-chev')}</button><div class="sb-kids">${e.kids.map(k=>`<button type="button" class="sb-k${k.on?' on':''}" data-q="${esc(k.t.toLowerCase())}" onclick="${k.go}">${k.e?`<span class="sb-ke">${k.e}</span>`:''}${esc(k.t)}</button>`).join('')}</div></div>`;
};
function autoOpen(){
  const key=V+'|'+sport;if(key===LASTKEY)return;LASTKEY=key;
  if(MV.includes(V))NS.matches=true;
  if(TV.includes(V))NS.tools=true;
  if(V==='workspace'||V==='leagueWorkspace')NS.sports=true;
  saveNS();
}
function applySearch(){
  const nav=$id('nav');if(!nav)return;
  const q=SQ.trim().toLowerCase();let total=0;
  nav.querySelectorAll('.sb-sec').forEach(sec=>{
    let any=0;
    sec.querySelectorAll(':scope > .sb-i, :scope > .sb-g').forEach(el=>{
      const hit=!q||el.dataset.q.includes(q);
      el.hidden=!hit;if(hit)any++;
      if(el.classList.contains('sb-g')){
        el.classList.toggle('sq',!!q&&hit);
        const showAll=!q||el.querySelector('.sb-t').textContent.toLowerCase().includes(q);
        el.querySelectorAll('.sb-k').forEach(k=>{k.hidden=!showAll&&!k.dataset.q.includes(q)});
      }
    });
    sec.hidden=!any;total+=any;
  });
  const none=nav.querySelector('.sb-none');if(none)none.hidden=!(q&&!total);
}
function drawNav(){
  const nav=$id('nav'),app=$id('app');if(!nav||!U)return;
  autoOpen();
  const photo=avUrl();
  nav.innerHTML=`<div class="sb-top"><div class="sb-logo">🏆</div><div class="sb-brand"><b>${esc(CFG.name)}</b><small>${esc(CFG.org||'League manager')}</small></div><button type="button" class="sb-collapse" onclick="X.sbCollapse()" title="${NS.collapsed?'Expand menu':'Collapse menu'}" aria-label="${NS.collapsed?'Expand menu':'Collapse menu'}">${svg(NS.collapsed?'right':'left',18)}</button><button type="button" class="sb-close" onclick="X.sbDrawer(false)" aria-label="Close menu">${svg('x',20)}</button></div>
  <div class="sb-sw"><label class="sb-search">${svg('search',16)}<input id="sb-q" type="search" placeholder="Search menu..." value="${esc(SQ)}" autocomplete="off" aria-label="Search menu" oninput="X.sbSearch(this.value)"></label></div>
  <div class="sb-scroll">${entries().map(s=>`<div class="sb-sec"><div class="sb-label">${esc(s.sec)}</div>${s.items.map(e=>e.kids?groupHTML(e):itemHTML(e)).join('')}</div>`).join('')}<p class="sb-none" hidden>No menu items match.</p></div>
  <div class="sb-foot"><button type="button" class="sb-user" onclick="X.sbGo('profile')" title="My profile"><span class="sb-av">${photo?`<img src="${photo}" alt="">`:esc(initials(U.name))}</span><span class="sb-ut"><b>${esc(U.name)}</b><small>${roleLabel()}</small></span></button><button type="button" class="sb-i sb-out" title="Log out" onclick="X.sbDrawer(false);X.out()">${svg('out',18)}<span class="sb-t">Log out</span></button></div>`;
  const sc=nav.querySelector('.sb-scroll');if(sc)sc.scrollTop=NAV_SCROLL;
  app.classList.toggle('nav-collapsed',!!NS.collapsed);
  applySearch();
}
document.addEventListener('scroll',e=>{if(e.target&&e.target.classList&&e.target.classList.contains('sb-scroll'))NAV_SCROLL=e.target.scrollTop},true);

X.sbSearch=v=>{SQ=v;applySearch()};
X.sbTog=k=>{if(NS.collapsed&&innerWidth>980){NS.collapsed=false;NS[k]=true}else NS[k]=!NS[k];saveNS();drawNav()};
X.sbCollapse=()=>{NS.collapsed=!NS.collapsed;saveNS();drawNav()};
X.sbDrawer=o=>document.body.classList.toggle('nav-open',!!o);
X.sbGo=v=>{X.sbDrawer(false);nav2(v)};
X.sbWs=sp=>{X.sbDrawer(false);NS.sports=true;saveNS();X.workspace(sp)};
if(!X.tool)X.tool=v=>nav2(v);
document.addEventListener('keydown',e=>{if(e.key==='Escape')X.sbDrawer(false)});
addEventListener('resize',()=>{if(innerWidth>980)X.sbDrawer(false)});

function burger(){
  const top=document.querySelector('header.top');if(!top||!U)return;
  if(!$id('nav-burger')){
    const b=document.createElement('button');
    b.id='nav-burger';b.type='button';b.className='nav-burger';b.setAttribute('aria-label','Open menu');
    b.innerHTML=svg('menu',22);b.onclick=()=>X.sbDrawer(true);
    top.insertBefore(b,top.firstChild);
  }
  if(!$id('nav-bd')){
    const d=document.createElement('div');d.id='nav-bd';d.onclick=()=>X.sbDrawer(false);document.body.appendChild(d);
  }
}

/* ============================ sport labels ============================ */
const SPE={basketball:'🏀',volleyball:'🏐',badminton:'🏸'};
const SPM=sp=>({basketball:{e:'🏀',n:'Basketball',c:'bb'},volleyball:{e:'🏐',n:'Volleyball',c:'vb'}}[sp]||{e:SPE[sp]||'🏅',n:String(sp||'Other').replace(/^./,c=>c.toUpperCase()),c:'ot'});
const byAt=(a,b)=>String(a.at).localeCompare(String(b.at));
function sportList(){
  const base=['basketball','volleyball'];
  const extra=[...new Set(D.leagues.map(l=>l.sport).filter(s=>s&&!base.includes(s)))];
  return sport==='all'?base.concat(extra):[sport];
}
/* One label per sport, with that sport's items underneath. noun = [singular, plural]. */
function sportBlocks(getItems,renderItems,emptyText,noun){
  return sportList().map(sp=>{
    const m=SPM(sp),it=getItems(sp);
    return `<div class="sport-label ${m.c}"><span class="sl-e">${m.e}</span><b>${esc(m.n)}</b><span class="sl-n">${it.length} ${it.length===1?noun[0]:noun[1]}</span></div>`
      +(it.length?renderItems(it,sp):`<div class="sport-empty">${esc(emptyText(m.n))}</div>`);
  }).join('');
}
const safeView=(name,fn)=>{
  const orig=VIEWS[name];
  VIEWS[name]=function(){try{return fn()}catch(e){console.error('nav.js '+name,e);return orig?orig.apply(this,arguments):''}};
};

/* ---- League tools, grouped by sport ---- */
const teamCard=t=>{
  const p=D.players.filter(x=>x.team===t.id).sort((a,b)=>a.no-b.no),lim=(lg(t.league).rules||{}).roster;
  return `<div class="card tcard"><div class="tc-head"><div class="tc-id"><b>${esc(t.name)}</b><span>${esc(lg(t.league).name)}${t.coach?' · Coach '+esc(t.coach):''}</span><small>${p.length} ${p.length===1?'player':'players'}${lim?' of '+lim:''}</small></div><div class="tc-acts"><button class="btn sm" onclick="X.ply('${t.id}')">＋ Add player</button><button class="btn sm danger-o" onclick="X.delT('${t.id}')">Delete team</button></div></div>${p.length?`<div class="tc-list">${p.map(x=>`<div class="tc-row"><span class="tc-no">#${esc(x.no)}</span><span class="tc-nm">${esc(x.name)}</span>${x.pos?`<span class="tc-pos">${esc(x.pos)}</span>`:''}<span class="tc-ra"><button class="btn ghost dk sm" onclick="X.editP('${x.id}')">Edit</button><button class="btn sm danger-o" onclick="X.delP('${x.id}')">Remove</button></span></div>`).join('')}</div>`:'<div class="mut tc-empty">No players yet. Use Add player or Paste a list of players.</div>'}</div>`;
};
safeView('teams',()=>{
  if(!D.leagues.length)return `<h2>Teams and players</h2>${empty('Create a league first, then register teams.')}`;
  const has=D.teams.length>0;
  return `<h2>Teams and players</h2><div class="tp-actions"><button class="btn" onclick="X.team()">＋ Register team</button>${has?'<button class="btn" onclick="X.addPlayer()">＋ Add player</button><button class="btn ghost dk" onclick="X.bulkP()">Paste a list of players</button>':''}<button class="btn ghost dk" onclick="X.expCsv()">Export to Excel (CSV)</button></div>`
    +sportBlocks(sp=>D.teams.filter(t=>lg(t.league).sport===sp),ts=>ts.map(teamCard).join(''),n=>`No ${n} teams yet.`,['team','teams']);
});
safeView('schedule',()=>{
  const day=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  return `<h2>Match schedule</h2><p class="mut">Review and edit each upcoming fixture before publishing. You can move a match to another date, time or court.</p>${mgr()?`<div class="row"><button class="btn" onclick="X.addM()">＋ Add match manually</button><button class="btn" onclick="X.rr()">Generate draft fixtures</button><button class="btn ghost dk" onclick="X.pubAll()">Publish schedule</button></div>`:''}`
    +sportBlocks(sp=>ms(m=>m.sport===sp).sort(byAt),list=>{
      const days=[...new Set(list.map(m=>String(m.at).slice(0,10)))].sort();
      return days.map(d=>`<h3 class="schedule-day">${day(d)}</h3>${list.filter(m=>String(m.at).slice(0,10)===d).map(mc).join('')}`).join('');
    },n=>`No ${n} matches scheduled yet.`,['match','matches']);
});
safeView('scoring',()=>`<h2>Live scoring</h2>`+sportBlocks(sp=>ms(m=>m.sport===sp&&m.status!=='completed'&&canScore(m)),l=>l.map(mc).join(''),n=>`No open ${n} matches. Create one in Match schedule.`,['match','matches']));
safeView('standings',()=>`<h2>Standings</h2>`+sportBlocks(sp=>D.leagues.filter(l=>l.sport===sp),ls=>ls.map(stTable).join(''),n=>`No ${n} leagues yet.`,['league','leagues']));
const bracketCard=l=>{
  const q=D.matches.filter(m=>m.league===l.id&&m.round&&vis(m)),R=Math.max(...q.map(m=>m.round));
  return `<div class="card tw" style="margin:8px 0"><h3>${esc(l.name)}</h3><div class="br">${Array.from({length:R},(_,i)=>`<div><b>${i+1===R?'Final':i+2===R?'Semifinals':'Round '+(i+1)}</b>${q.filter(m=>m.round===i+1).sort((a,b)=>a.slot-b.slot).map(m=>`<div class="bm ${m.status}" onclick="X.open('${m.id}')">${esc(m.a?nm(m.a):m.bye?'BYE':'TBD')}<br>${esc(m.b?nm(m.b):m.bye?'BYE':'TBD')}<div class="mut">${m.bye?'Bye':m.status==='upcoming'?'Upcoming':(m.status==='live'?'Live ':'Done ')+sum(m)}</div></div>`).join('')}</div>`).join('')}</div></div>`;
};
safeView('bracket',()=>`<h2>Brackets</h2>${mgr()?'<div class="row"><button class="btn" onclick="X.mkB()">Generate single-elimination bracket</button></div>':''}`
  +sportBlocks(sp=>D.leagues.filter(l=>l.sport===sp&&D.matches.some(m=>m.league===l.id&&m.round&&vis(m))),ls=>ls.map(bracketCard).join(''),n=>`No ${n} brackets yet. Generate one for a league with registered teams.`,['bracket','brackets']));
safeView('awards',()=>{
  const a=D.awards.filter(x=>mgr()||x.pub);
  return `<h2>Awards</h2>${mgr()?'<div class="row"><button class="btn" onclick="X.aw()">Add award</button></div>':''}`
    +sportBlocks(sp=>D.leagues.filter(l=>l.sport===sp&&a.some(x=>x.league===l.id)),ls=>ls.map(l=>{
      const w=a.filter(x=>x.league===l.id);
      return `<div class="card tw" style="margin:8px 0"><h3>${esc(l.name)}</h3><table>${w.map(x=>`<tr><td>${esc(x.cat)}</td><td><b>${esc(x.who)}</b></td><td>${x.pub?'':'<span class="b">Draft</span>'}</td>${mgr()?`<td><button class="btn sm" onclick="X.togW('${x.id}')">${x.pub?'Unpublish':'Publish'}</button> <button class="btn ghost dk sm" onclick="X.delW('${x.id}')">Delete</button></td>`:''}</tr>`).join('')}</table></div>`;
    }).join(''),n=>`No ${n} awards yet.`,['league with awards','leagues with awards']);
});


/* ---- Committee and Reports, grouped by sport too ---- */
safeView('committee',()=>`<h2>Committee</h2><p class="mut">League organizers, referees and committee members.</p>`
  +sportBlocks(sp=>D.leagues.filter(l=>l.sport===sp),ls=>ls.map(l=>`<div class="card" style="margin:8px 0"><h3>${esc(l.name)}</h3><p><b>Organizer:</b> ${esc(l.organizer||'Not assigned')}<br><b>Head referee:</b> ${esc(l.referee||'Not assigned')}<br><b>Committee members:</b> ${esc(l.scorekeepers||'Not assigned')}</p><button class="btn ghost dk sm" onclick="X.openLeague('${l.id}')">Open league</button></div>`).join(''),n=>`No ${n} leagues yet.`,['league','leagues']));
safeView('reports',()=>`<h2>Reports</h2><p class="mut">League results and activity summaries.</p>`
  +sportBlocks(sp=>D.leagues.filter(l=>l.sport===sp),ls=>ls.map(l=>`<div class="card" style="margin:8px 0"><h3>${esc(l.name)}</h3><div class="grid dash-stats">${[['Teams',D.teams.filter(t=>t.league===l.id).length],['Players',D.players.filter(p=>D.teams.some(t=>t.id===p.team&&t.league===l.id)).length],['Matches',D.matches.filter(m=>m.league===l.id).length],['Completed',D.matches.filter(m=>m.league===l.id&&m.status==='completed').length]].map(x=>`<div class="stat"><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div><button class="btn ghost dk sm" onclick="X.openLeague('${l.id}')">View league report</button></div>`).join(''),n=>`No ${n} leagues yet.`,['league','leagues']));

/* ============================ sport workspace ============================ */
const QA=(ic,t,sub,fn)=>`<button class="card quick" onclick="${fn}"><strong>${ic}</strong><b>${t}</b><small>${sub}</small></button>`;
safeView('workspace',()=>{
  const sp=sport==='all'?'volleyball':sport,ls=D.leagues.filter(l=>l.sport===sp&&visLeague(l)),matches=ms(),m=SPM(sp),label=SP[sp]||m.n;
  const lc=m.n.toLowerCase();
  return `<div class="dash-head"><div><p class="eyebrow">SPORT WORKSPACE</p><h2>${label} Workspace</h2><p class="mut">This area shows only ${label} leagues, teams, schedules and results. Your same account can switch between sports without mixing records.</p></div>${mgr()?`<button class="btn" onclick="X.wz('${sp}')">＋ Create ${lc} league</button>`:''}</div>
  <div class="grid dash-stats">${[['Leagues',ls.length],['Teams',D.teams.filter(t=>ls.some(l=>l.id===t.league)).length],['Upcoming matches',matches.filter(x=>x.status==='upcoming').length],['Completed matches',matches.filter(x=>x.status==='completed').length]].map(x=>`<div class="card stat"><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
  ${mgr()?`<h3>Quick actions</h3><div class="quick-actions qa-auto">${QA('＋',`Create ${lc} league`,'Set teams, rules and schedule',`X.wz('${sp}')`)}${QA('♧','Teams &amp; players',`Manage ${lc} rosters`,"X.go('teams')")}${QA('▦','Build schedule',`View and manage ${lc} fixtures`,"X.go('schedule')")}${QA('●','Live scoring',`Record ${lc} match scores`,"X.go('scoring')")}${QA('≡','Standings',`See the ${lc} league table`,"X.go('standings')")}</div>`:''}
  <h3>${label} leagues</h3>${ls.map(l=>`<div class="card league-row"><div><b>${esc(l.name)}</b><div class="mut">${esc(l.location||l.venue||'Venue not set')} · ${D.teams.filter(t=>t.league===l.id).length} teams · ${esc(l.status)}</div></div><div class="lr-acts"><button class="btn sm" onclick="X.openLeague('${l.id}')">Open league</button><button class="btn ghost dk sm lr-del" onclick="X.delLeague('${l.id}')">Delete</button></div></div>`).join('')||empty('No '+label+' leagues yet. Create one to get started.')}`;
});
X.delLeague=async id=>{
  const l=lg(id);if(!l||!l.id)return;
  const teams=D.teams.filter(t=>t.league===id),games=D.matches.filter(x=>x.league===id),done=games.filter(x=>x.status==='completed').length;
  const parts=[];
  if(teams.length)parts.push(teams.length+' team'+(teams.length===1?'':'s')+' and their players');
  if(games.length)parts.push(games.length+' match'+(games.length===1?'':'es')+(done?' ('+done+' with final results)':''));
  const msg='"'+(l.name||'This league')+'" will be permanently deleted'+(parts.length?', together with '+parts.join(' and '):'')+'. This cannot be undone.';
  const ok=await window.exConfirm({title:'Delete league?',message:msg,cancel:'Cancel',ok:'Yes, Delete League',danger:true,icon:svg('trash',26)});
  if(!ok)return;
  try{
    for(const t of teams)await X.cascade(t);
    for(const g of games)await DB.del('matches',g.id);
    for(const a of D.awards.filter(a=>a.league===id))await DB.del('awards',a.id);
    await DB.del('leagues',id);
    await DB.put('audit',{id:uid(),at:Date.now(),by:U.name,act:'Deleted league '+(l.name||'')});
    if(LID===id)LID=null;
    try{if(WZ&&WZ.id===id)WZ.id=null}catch(e){}
    await load();render();toast('League deleted.');
  }catch(e){toast('Could not delete the league: '+(e.message||e),1)}
};

/* ============================ league dashboard ============================ */
const plural=(n,a,b)=>n+' '+(n===1?a:(b||a+'s'));
safeView('dashboard',()=>{
  const first=String(U.name||'there').trim().split(/\s+/)[0],hr=new Date().getHours();
  const greet=hr<12?'Good morning':hr<18?'Good afternoon':'Good evening';
  const today=loc(new Date()).slice(0,10),all=D.matches.filter(x=>vis(x)&&x.a&&x.b);
  const live=all.filter(x=>x.status==='live').sort(byAt);
  const todayM=all.filter(x=>String(x.at).slice(0,10)===today&&x.status!=='completed').sort(byAt);
  const todayUp=todayM.filter(x=>x.status==='upcoming');
  const upcoming=all.filter(x=>x.status==='upcoming').sort(byAt);
  const done=all.filter(x=>x.status==='completed');
  const active=D.leagues.filter(l=>!['Completed','Archived'].includes(l.status));
  const drafts=D.leagues.filter(l=>l.status==='Draft');
  const unpub=all.filter(x=>x.status==='upcoming'&&!x.pub);
  const noPl=D.teams.filter(t=>!D.players.some(p=>p.team===t.id));
  const needRow=(ic,t,d,tag,btn,fn)=>`<div class="dx-need"><span class="dx-nic">${ic}</span><div class="dx-ntx"><b>${t}</b><small>${d}</small></div><span class="dx-tag">${tag}</span><button class="btn sm dx-nbtn" onclick="${fn}">${btn}</button></div>`;
  const needs=[];
  if(live.length)needs.push(needRow('●',plural(live.length,'match','matches')+' in progress','Keep the score up to date and finish each match when it ends.','live','Open',live.length===1?`X.open('${live[0].id}')`:"X.nav('mLive')"));
  if(todayUp.length)needs.push(needRow('📅',plural(todayUp.length,'match','matches')+' scheduled today','Start scoring when the teams are ready.','today','View',"X.nav('mUp')"));
  if(unpub.length)needs.push(needRow('📣',plural(unpub.length,'draft fixture')+' not published','Publish the schedule so teams and players can see it.','draft','Publish',"X.pubAll()"));
  if(drafts.length)needs.push(needRow('🛠️',plural(drafts.length,'league')+' still in setup',esc(drafts.slice(0,2).map(l=>l.name||'Untitled league').join(', '))+(drafts.length>2?' and more':''),'setup','Continue',drafts.length===1?`X.edit('${drafts[0].id}')`:"X.nav('leagues')"));
  if(noPl.length)needs.push(needRow('👥',plural(noPl.length,'team')+' with no players','Add rosters so scorecards list every player.','roster','Add players',"X.addPlayer()"));
  const feat=todayM.length?todayM:upcoming.slice(0,3),featLabel=todayM.length?'Today':'Next up';
  const tm=x=>{
    const isLive=x.status==='live',r=(isLive||x.status==='completed')?calc(x):null;
    const state=!r?'':x.sport==='basketball'?'Period '+x.period:'Set '+(r.g.length+1)+': '+r.cur[0]+'-'+r.cur[1];
    const t=new Date(x.at),time=isNaN(t)?'':t.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    return `<div class="dx-tm"><div class="dx-tm-h">${isLive?'<span class="dx-live"><i></i>LIVE</span>':`<span class="dx-time">${time}</span>`}<span>${esc(x.court||'Venue TBD')}</span>${state?`<span class="dx-st">${state}</span>`:''}</div><div class="dx-tr"><b>${esc(nm(x.a))}</b><em>${r?r.tot[0]:'–'}</em></div><div class="dx-tr"><b>${esc(nm(x.b))}</b><em>${r?r.tot[1]:'–'}</em></div><div class="dx-tf"><span>${SPE[x.sport]||''} ${esc(lg(x.league).name||'')}</span><button class="dx-open" onclick="X.open('${x.id}')">${isLive?'Open console':'Open match'} →</button></div></div>`;
  };
  const shown=feat.slice(0,3),more=feat.length-shown.length;
  const bb=D.leagues.filter(l=>l.sport==='basketball').length,vb=D.leagues.filter(l=>l.sport==='volleyball').length;
  const liveLine=live.length?` ${esc(nm(live[0].a))} ${calc(live[0]).tot[0]}–${calc(live[0]).tot[1]} ${esc(nm(live[0].b))} is live now.`:'';
  const tile=(n,l,sub,fn)=>`<button class="dx-tile" onclick="${fn}"><b>${n}</b><span><strong>${l}</strong><small>${sub}</small></span><i>${svg('arrow',16)}</i></button>`;
  const c=st=>all.filter(x=>x.status===st).length;
  return `<div class="dx-hero"><div class="dx-hero-top"><div class="dx-hero-id"><span class="dx-hero-logo">🏆</span><div><b>${esc(CFG.name)}</b><small>${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</small></div></div><span class="dx-pill">🏀 ${bb} · 🏐 ${vb} ${bb+vb===1?'league':'leagues'}</span></div>
   <h2>${greet}, ${esc(first)}</h2>
   <p class="dx-sub"><b>${needs.length?plural(needs.length,'thing')+' to look at when you can.':'Everything looks good right now.'}</b>${liveLine}</p>
   <div class="dx-tiles">${tile(active.length,'active '+(active.length===1?'league':'leagues'),D.teams.length+' teams · '+D.players.length+' players',"X.nav('leagues')")}${tile(live.length+todayUp.length,(live.length+todayUp.length===1?'match':'matches')+' today',live.length+' live now · '+todayUp.length+' still to play',live.length?"X.nav('mLive')":"X.nav('mUp')")}${tile(done.length,'results recorded',upcoming.length+' upcoming',"X.nav('mDone')")}</div></div>
  <div class="dx-cols"><section class="dx-card"><div class="dx-ch"><h3>Needs your attention</h3><small>${esc(CFG.name)}</small></div>${needs.join('')||`<div class="dx-clear"><span>✓</span><div><b>You are all caught up</b><small>Nothing needs your attention right now.</small></div></div>`}</section>
  <section class="dx-card dx-dark"><div class="dx-ch"><h3>${featLabel}</h3>${live.length?'<small class="dx-upd"><i></i>Updating live</small>':''}</div>${shown.map(tm).join('')||'<div class="dx-none">No matches scheduled yet. Create a match to see it here.</div>'}${more>0?`<button class="dx-more" onclick="X.nav('mUp')">+${more} more ${more===1?'match':'matches'} →</button>`:''}</section></div>
  <h3>Overview</h3><div class="grid dash-stats">${[['Active leagues',active.length,'Tournaments currently running'],['Registered teams',D.teams.length,'Across all leagues'],['Players',D.players.length,'Registered athletes'],['Upcoming matches',c('upcoming'),'Ready to be played'],['Live matches',c('live'),'Currently in progress'],['Completed matches',c('completed'),'Final results recorded']].map(x=>`<div class="card stat"><b>${x[1]}</b><span>${x[0]}</span><small class="h">${x[2]}</small></div>`).join('')}</div>
  ${mgr()?`<h3>Quick actions</h3><div class="quick-actions qa-auto">${QA('＋','Create a league','Set sport, teams, rules and schedule',"X.wz()")}${QA('♧','Manage teams','Register teams and players',"X.go('teams')")}${QA('＋','Add players','Add or edit team rosters',"X.addPlayer()")}${QA('▦','Build schedule','View and manage fixtures',"X.go('schedule')")}${QA('●','Live scoring','Record match scores',"X.go('scoring')")}</div>`:''}
  <h3>Your leagues</h3>${sportBlocks(sp=>active.filter(l=>l.sport===sp).slice(0,5),ls=>ls.map(l=>`<div class="card league-row"><div><b>${esc(l.name)}</b><div class="mut">${esc(l.location||l.venue||'Location not set')} · ${D.teams.filter(t=>t.league===l.id).length} teams</div></div><span class="b">${esc(l.status)}</span><button class="btn ghost dk sm" onclick="X.openLeague('${l.id}')">Open</button></div>`).join(''),n=>`No ${n} leagues yet.`,['league','leagues'])}
  <h3>Recent results</h3>${done.sort(byAt).slice(-5).reverse().map(mc).join('')||empty('Final scores will appear here after matches are completed.')}`;
});
/* ============================ draw ============================ */
const _render=render;
render=function(){
  _render();
  if(!U)return;
  try{drawNav();burger()}catch(e){console.error('nav.js',e)}
};
try{if(U&&D.leagues&&D.matches)render()}catch(e){console.warn(e)}
})();
