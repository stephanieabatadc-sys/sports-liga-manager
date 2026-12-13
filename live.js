/* live.js - load AFTER nav.js.
   1. Pop-up confirmations (replaces the browser's "127.0.0.1 says" boxes)
   2. Back button on every page (+ phone back button support)
   3. New live scoring console: credit points to players, editable referee / scorer / date
   4. Downloadable match result (PDF, Word, Excel-friendly CSV)
   5. Standings with full words, and volleyball sets */
(function(){
const $id=id=>document.getElementById(id);
const svgI=p=>`<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICQ=svgI('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>');
const ICT=svgI('<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>');
const ICK=svgI('<circle cx="12" cy="12" r="10"/><path d="m8 12.5 2.8 2.8L16 9.5"/>');
const ICF=svgI('<path d="M4 22V4"/><path d="M4 4h13l-2 4 2 4H4"/>');
const safe=s=>String(s||'').replace(/[^\w\-]+/g,'_').replace(/^_+|_+$/g,'')||'match';

/* ================= 1. pop-up confirmations ================= */
function popupFor(msg){
  msg=String(msg);let m;
  const d={title:'Please confirm',message:msg,ok:'Yes, Continue',cancel:'Cancel',danger:false,icon:ICQ};
  if(/^Delete this record/i.test(msg))return{...d,title:'Delete this record?',message:'This will be permanently deleted. This cannot be undone.',ok:'Yes, Delete',danger:true,icon:ICT};
  if(/^Reopen this finalized/i.test(msg))return{...d,title:'Reopen this result?',message:'The match goes back to live so you can correct the score.',ok:'Yes, Reopen'};
  if(/^Remove all demo/i.test(msg))return{...d,title:'Remove demo data?',message:'All demo leagues, teams, players and matches will be deleted.',ok:'Yes, Remove',danger:true,icon:ICT};
  if(/^Archive this league/i.test(msg))return{...d,title:'Archive this league?',message:'It will be hidden from active lists. All results are kept.',ok:'Yes, Archive'};
  if(/^Changing the sport/i.test(msg))return{...d,title:'Change the sport?',ok:'Yes, Change Sport'};
  if(m=msg.match(/^Publish (\d+) matches for (.+)\?$/))return{...d,title:'Publish schedule?',message:`${m[1]} matches for ${m[2]} will become visible to everyone.`,ok:'Yes, Publish',icon:ICK};
  if(/^Replace ALL current data/i.test(msg))return{...d,title:'Restore this backup?',message:msg.replace(/\?$/,'.')+' This cannot be undone.',ok:'Yes, Replace Everything',danger:true,icon:ICT};
  if(/^Conflict:/i.test(msg))return{...d,title:'Schedule conflict',message:msg.replace(/\s*Schedule anyway\?$/i,'')+' Do you want to schedule it anyway?',ok:'Schedule Anyway'};
  if(/already has matches/i.test(msg))return{...d,title:'Add another schedule?',message:'This league already has matches. A new set of fixtures will be added to them.',ok:'Yes, Add Schedule'};
  return d;
}
/* Runs an existing function whose code calls the browser confirm(). The first run is a dry run: the
   confirm is intercepted, a pop-up is shown, and on "yes" the function runs again with the same form answers. */
async function withPopup(fn,self,args){
  let msg=null,replay=false,i=0;const cache=[];
  const _ask=ask,_cf=window.confirm;
  ask=async function(){if(replay)return cache[i++];const v=await _ask.apply(this,arguments);cache.push(v);return v};
  window.confirm=m=>{if(replay)return true;msg=m;return false};
  try{
    const out=await fn.apply(self,args);
    if(msg!==null){
      replay=true;i=0;
      const ok=await window.exConfirm(popupFor(msg));
      if(ok)return await fn.apply(self,args);
      return;
    }
    return out;
  }finally{ask=_ask;window.confirm=_cf}
}
['rr','pubAll','imp','clrDemo','arc','pick','reopen','addM'].forEach(k=>{
  const f=X[k];if(typeof f!=='function')return;
  X[k]=function(){return withPopup(f,this,arguments)};
});
try{const _rm=rm;rm=function(){return withPopup(_rm,this,arguments)}}catch(e){console.warn('live.js rm',e)}

/* app update prompt */
const _nativeConfirm=window.confirm.bind(window);
window.confirm=function(m){
  if(/update is available/i.test(m)){
    window.exConfirm({title:'Update available',message:'A new version of the app is ready. Reload now to use it?',ok:'Reload Now',cancel:'Later',icon:ICK}).then(ok=>{
      if(!ok)return;
      navigator.serviceWorker&&navigator.serviceWorker.getRegistration().then(r=>{const w=r&&(r.waiting||r.installing);if(w)w.postMessage('skip');setTimeout(()=>location.reload(),400)}).catch(()=>location.reload());
    });
    return false;
  }
  return _nativeConfirm(m);
};
/* conflict while adding a match (copy of the original, with the pop-up) */
const _addM=X.addM;
X.addM=async function(){
  if(D.teams.length<2)return toast('Register at least two teams first',1);
  const o=D.teams.map(t=>[t.id,t.name+' ('+lg(t.league).name+')']);
  const v=await ask('Add match',[{k:'a',l:'Team A',o},{k:'b',l:'Team B',o},{k:'at',l:'Date and time',t:'datetime-local'},{k:'court',l:'Court / venue',v:'Court 1'}]);
  if(!v)return;
  const ta=D.teams.find(t=>t.id===v.a),tb=D.teams.find(t=>t.id===v.b);
  if(v.a===v.b)return toast('Pick two different teams',1);
  if(ta.league!==tb.league)return toast('Both teams must be in the same league',1);
  if(!v.at)return toast('Pick a date and time',1);
  const m=mk(lg(ta.league),v.a,v.b,v.at,v.court,'',false),c=clash(m);
  if(c&&!(await window.exConfirm(popupFor('Conflict: '+nm(c.a)+' vs '+nm(c.b)+' already uses this court or a team at that time. Schedule anyway?'))))return;
  await save('matches',m,'Scheduled '+nm(m.a)+' vs '+nm(m.b));
};

/* ================= 2. back button on every page ================= */
const STACK=[];let LAST=null,LASTU=null,RESTORING=false;
const TITLES={dashboard:'Dashboard',leagues:'Leagues',wizard:'League setup',mAll:'All Matches',mUp:'Upcoming',mLive:'Ongoing',mDone:'Completed',teams:'Teams & Players',schedule:'Schedule',scoring:'Live scoring',standings:'Standings',bracket:'Brackets',news:'Announcements',awards:'Awards',committee:'Committee',reports:'Reports',settings:'Settings',match:'Match',backup:'Backup',profile:'Profile',help:'Help'};
const snap=()=>({V,sport,LID,LTAB,MID});
const skey=s=>[s.V,s.sport,s.LID,s.LTAB,s.MID].join('|');
const titleOf=s=>s.V==='workspace'?((sport2(s.sport))+' workspace'):s.V==='leagueWorkspace'?'League':(TITLES[s.V]||'previous page');
const sport2=sp=>sp==='basketball'?'Basketball':sp==='volleyball'?'Volleyball':'Sport';
function restore(s){RESTORING=true;try{V=s.V;sport=s.sport;LID=s.LID;LTAB=s.LTAB;MID=s.MID;render()}finally{RESTORING=false}scrollTo(0,0)}
X.back=()=>{
  if(!STACK.length){if(V!=='dashboard')X.go('dashboard');return}
  try{if(history.state&&history.state.slm){history.back();return}}catch(e){}
  restore(STACK.pop());
};
addEventListener('popstate',e=>{const d=(e.state&&e.state.d)||0;let s=null;while(U&&STACK.length>d)s=STACK.pop();if(s)restore(s)});
function backBtn(){
  const v=$id('view');if(!v||!U)return;
  if(V==='dashboard'&&!STACK.length)return;
  if(v.querySelector('.back-row'))return;
  const lab=STACK.length?'Back':'Back to Dashboard';
  v.insertAdjacentHTML('afterbegin',`<div class="back-row"><button type="button" class="back-btn" onclick="X.back()"><span aria-hidden="true">←</span> ${esc(lab)}</button></div>`);
}
const _renderOuter=render;
render=function(){
  if(U){
    const who=U.username||U.name;
    if(who!==LASTU){STACK.length=0;LAST=null;LASTU=who}
    const cur=snap(),k=skey(cur);
    if(LAST&&LAST.k!==k&&!RESTORING){STACK.push(LAST.s);if(STACK.length>40)STACK.shift();try{history.pushState({slm:1,d:STACK.length},'')}catch(e){}}
    LAST={k,s:cur};
  }
  _renderOuter();
  try{backBtn()}catch(e){console.error('live.js back',e)}
};

/* ================= 3. live scoring console ================= */
const SPN={basketball:'Basketball',volleyball:'Volleyball'};
const SPEM={basketball:'🏀',volleyball:'🏐'};
const askOn=()=>{try{return localStorage.getItem('slm_askplayer')!=='0'}catch(e){return true}};
X.lvAsk=on=>{try{localStorage.setItem('slm_askplayer',on?'1':'0')}catch(e){}};
const offs=m=>{const l=lg(m.league),o=m.officials||{};return{referee:o.referee??(l.referee||''),scorer:o.scorer??(U?U.name:''),date:o.date||String(m.at).slice(0,10),notes:o.notes||''}};

X.pt=async(id,t,p,pl)=>{
  const m=mt(id);if(!m||!canScore(m)||m.status==='completed')return;
  if(m.sport!=='basketball'&&calc(m).done)return toast('Match already won. Review and finish it.',1);
  m.status='live';if(!m.officials)m.officials=offs(m);
  const e={t,p,per:m.period,at:Date.now(),by:U.username};
  if(pl){e.pl=pl;m.pstats=m.pstats||{};m.pstats[pl]=(m.pstats[pl]||0)+p}
  m.events.push(e);await save('matches',m);
};
X.undo=async id=>{
  const m=mt(id);if(!m||m.status==='completed'||!m.events.length)return;
  const e=m.events.pop();
  if(e.pl&&m.pstats)m.pstats[e.pl]=Math.max(0,(m.pstats[e.pl]||0)-e.p);
  await save('matches',m,'Undo score on '+nm(m.a)+' vs '+nm(m.b));
};
function pickPlayer(m,t,p){
  return new Promise(res=>{
    const tid=t==='a'?m.a:m.b,pl=D.players.filter(x=>x.team===tid).sort((a,b)=>a.no-b.no),d=$id('dlg');
    d.innerHTML=`<form method="dialog" class="pk"><h3>Who scored +${p}?</h3><p class="pk-sub">${esc(nm(tid))}</p><div class="pk-grid">${pl.map(x=>`<button class="pk-p" value="${esc(x.id)}"><b>#${esc(x.no)}</b><span>${esc(x.name)}</span></button>`).join('')}</div><button class="btn ghost dk cfm-b" value="team">Team point (no player)</button><button class="btn ghost dk cfm-b" value="x" formnovalidate>Cancel</button></form>`;
    d.returnValue='';d.onclose=()=>res(d.returnValue);d.showModal();
  });
}
X.lvPt=async(id,t,p)=>{
  const m=mt(id);if(!m||!canScore(m)||m.status==='completed')return;
  const tid=t==='a'?m.a:m.b;
  if(askOn()&&D.players.some(x=>x.team===tid)){
    const r=await pickPlayer(m,t,p);
    if(!r||r==='x')return;
    return X.pt(id,t,p,r==='team'?null:r);
  }
  return X.pt(id,t,p);
};
X.lvInfo=async(id,k,v)=>{
  const m=mt(id);if(!m)return;
  m.officials=m.officials||offs(m);m.officials[k]=v;
  try{await DB.put('matches',m);const s=$id('lv-saved');if(s){s.textContent='✓ Saved';clearTimeout(s._t);s._t=setTimeout(()=>{s.textContent=''},1800)}}
  catch(e){toast('Could not save: '+(e.message||e),1)}
};
X.fin=async id=>{
  const m=mt(id);if(!m)return;const r=calc(m);
  if(!r.done)return toast(m.sport==='basketball'?'Scores are tied. Add overtime (next period) first.':'The match has no winner yet under the configured rules.',1);
  const ok=await window.exConfirm({title:'Finish this match?',message:`${nm(m.a)} ${r.tot[0]} - ${r.tot[1]} ${nm(m.b)}. Standings will update and the result can be downloaded.`,ok:'Yes, Finish Match',cancel:'Keep Scoring',icon:ICF});
  if(!ok)return;
  m.status='completed';m.final=r.tot;m.officials=m.officials||offs(m);
  if(m.next){const n=mt(m.next.id);n[m.next.side]=r.tot[0]>r.tot[1]?m.a:m.b;await DB.put('matches',n)}
  await save('matches',m,'Finalized '+nm(m.a)+' vs '+nm(m.b)+' ('+sum(m)+')');
  toast('Result confirmed. You can now download it.');
};

/* per-event labels: period / set, running score */
function evRows(m){
  const bb=m.sport==='basketball',rules=m.rules||{},out=[];
  if(bb){let a=0,b=0;m.events.forEach(e=>{e.t==='a'?a+=e.p:b+=e.p;out.push({lab:(e.per>(rules.periods||4)?'OT'+(e.per-(rules.periods||4)):'Q'+e.per),run:a+' - '+b,e})});return out}
  let a=0,b=0,g=0;
  m.events.forEach(e=>{
    e.t==='a'?a++:b++;
    const need=g===(rules.bestOf||3)-1?rules.decider:rules.target,mx=Math.max(a,b);
    out.push({lab:'Set '+(g+1),run:a+' - '+b,e});
    if((mx>=need&&Math.abs(a-b)>=rules.margin)||(rules.cap&&mx>=rules.cap)){g++;a=b=0}
  });
  return out;
}
function playerRows(m,t){
  const tid=t==='a'?m.a:m.b,stat={};
  m.events.forEach(e=>{if(!e.pl)return;const p=D.players.find(x=>x.id===e.pl);if(!p||p.team!==tid)return;const s=stat[e.pl]||(stat[e.pl]={p,pts:0,p1:0,p2:0,p3:0});s.pts+=e.p;s['p'+e.p]=(s['p'+e.p]||0)+1});
  return Object.values(stat).sort((x,y)=>y.pts-x.pts||x.p.no-y.p.no);
}
const stepper=(m,t,k,lab,ed,c)=>`<div class="lv-step"><span>${lab}</span><div>${ed?`<button type="button" class="lv-sb" aria-label="Remove one ${lab}" onclick="X.cnt('${m.id}','${t}','${k}',-1)">−</button>`:''}<b>${(c[t]||{})[k]||0}</b>${ed?`<button type="button" class="lv-sb" aria-label="Add one ${lab}" onclick="X.cnt('${m.id}','${t}','${k}',1)">+</button>`:''}</div></div>`;

const _matchView=VIEWS.match;
VIEWS.match=function(){
  try{return consoleHTML()}catch(e){console.error('live.js console',e);return _matchView?_matchView():''}
};
function consoleHTML(){
  const m=mt(MID);if(!m)return empty('Match not found.');
  const bb=m.sport==='basketball',r=calc(m),fin=m.status==='completed',ed=canScore(m)&&!fin,rules=m.rules||{},l=lg(m.league),o=offs(m);
  const c=m.cnt||{a:{},b:{}},A=nm(m.a),B=nm(m.b),big=k=>(bb||fin)?r.tot[k]:r.cur[k];
  const gl=r.g||[],setNo=Math.min(gl.length+1,rules.bestOf||3),need=gl.length===(rules.bestOf||3)-1?rules.decider:rules.target;
  const statusCls=fin?'Completed':m.status==='live'?'Live':'Upcoming',statusTxt=fin?'Final':m.status==='live'?'Live':'Not started';
  const win=fin?(r.tot[0]>r.tot[1]?A:B):'';
  const pad=t=>ed?`<div class="lv-pad">${(bb?[1,2,3]:[1]).map(p=>`<button type="button" class="lv-pt" onclick="X.lvPt('${m.id}','${t}',${p})">+${p}${bb?'':' point'}</button>`).join('')}${bb?'':`<button type="button" class="lv-more" onclick="X.vbMore('${m.id}','${t}')">+ Dig / more stats</button>`}</div>`:'';
  const team=(t,name,k)=>`<div class="lv-team${fin&&win===name?' won':''}"><h3>${esc(name)}</h3><div class="lv-big">${big(k)}</div><div class="lv-sub">${bb?(fin?'Final score':'Total points'):(fin?'Sets won':'Sets won: <b>'+r.tot[k]+'</b>')}</div>${pad(t)}</div>`;
  const IC={start:'<path d="M8 5v14l11-7z"/>',pause:'<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',reset:'<path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/>'},LB={start:'Start clock',pause:'Pause clock',reset:'Reset clock'};
  const icb=a=>`<button type="button" class="lv-ic${a==='start'?' pri':''}" aria-label="${LB[a]}" title="${LB[a]}" onclick="X.clk('${m.id}','${a}')"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${IC[a]}</svg></button>`;
  const clockCard=bb?`<div class="card lv-clkcard"><div class="lv-ctop"><div><div class="lv-lab">${m.period>(rules.periods||4)?'Overtime '+(m.period-(rules.periods||4)):'Quarter '+m.period+' of '+(rules.periods||4)}</div><div class="lv-clock" id="clk">${fmt(left(ck(m)))}</div></div>${ed?`<div class="lv-cbtn">${icb('start')}${icb('pause')}${icb('reset')}</div>`:''}</div>${ed?'<div id="sc-slot"></div>':''}</div>`:'';
  const mid=bb?''
    :`<div class="lv-mid"><div class="lv-lab">${fin?'Final':'Set '+setNo+' of '+(rules.bestOf||3)}</div>${fin?'':`<div class="lv-rule">First to ${need}<br>win by ${rules.margin||2}</div>`}</div>`;
  const ks=bb?[['foul','Team fouls'],['to','Timeouts']]:[['to','Timeouts'],['sub','Substitutions']];
  const stats=`<div class="lv-stats">${['a','b'].map(t=>`<div>${ks.map(k=>stepper(m,t,k[0],k[1],ed,c)).join('')}</div>`).join('')}</div>`;
  const chips=bb?r.per.map((p,i)=>`<span class="lv-chip${!fin&&i+1===m.period?' cur':''}"><small>${i<(rules.periods||4)?'Quarter '+(i+1):'Overtime '+(i-(rules.periods||4)+1)}</small><b>${p[0]} – ${p[1]}</b></span>`).join('')
    :r.g.map((g,i)=>`<span class="lv-chip"><small>Set ${i+1}</small><b>${g[0]} – ${g[1]}</b><i>${esc(g[0]>g[1]?A:B)} won</i></span>`).join('')+((!fin&&!r.done)?`<span class="lv-chip cur"><small>Set ${setNo} (now)</small><b>${r.cur[0]} – ${r.cur[1]}</b></span>`:'');
  const progress=`<div class="card lv-card"><h3>${bb?'Score by quarter':'Score by set'}</h3><div class="lv-chips">${chips||'<span class="mut">No points yet.</span>'}</div></div>`;
  const ppl=['a','b'].map(t=>({n:t==='a'?A:B,rows:playerRows(m,t)}));
  const pcard=ppl.some(x=>x.rows.length)?`<div class="card lv-card"><h3>Player points</h3><div class="lv-pp">${ppl.map(x=>`<div><b>${esc(x.n)}</b>${x.rows.length?x.rows.map(y=>`<div class="lv-pr"><span>#${esc(y.p.no)} ${esc(y.p.name)}</span><b>${y.pts}</b></div>`).join(''):'<div class="mut">No player points yet.</div>'}</div>`).join('')}</div></div>`:'';
  const evs=evRows(m),recent=evs.slice(-8).reverse();
  const log=evs.length?`<details class="card lv-card lv-log"><summary>Recent points (${evs.length} total)</summary>${recent.map(x=>{const p=x.e.pl&&D.players.find(z=>z.id===x.e.pl);return`<div class="lv-lr"><span>${x.lab} · ${x.run}</span><span>${esc(nm(x.e.t==='a'?m.a:m.b))} +${x.e.p}${p?' · #'+esc(p.no)+' '+esc(p.name):''}</span></div>`}).join('')}</details>`:'';
  const ask=ed?`<label class="lv-ask"><input type="checkbox" ${askOn()?'checked':''} onchange="X.lvAsk(this.checked)"> Ask which player scored</label>`:'';
  const actions=ed?`<div class="lv-actions"><button type="button" class="btn ghost dk" onclick="X.undo('${m.id}')">↶ Undo last point</button>${bb?`<button type="button" class="btn ghost dk" onclick="X.per('${m.id}')">Next quarter / overtime</button>`:''}<button type="button" class="btn lv-fin" onclick="X.fin('${m.id}')">Finish match</button></div>`:'';
  const result=fin?`<div class="card lv-result"><div class="lv-rt"><small>FINAL RESULT</small><b>${esc(win)} won</b><span>${esc(A)} ${r.tot[0]} – ${r.tot[1]} ${esc(B)}${bb?'':' ('+r.g.map(g=>g[0]+'-'+g[1]).join(', ')+')'}</span></div><div class="lv-dl"><b>Download the result</b><div><button type="button" class="btn" onclick="X.lvDl('${m.id}','pdf')">⬇ PDF</button><button type="button" class="btn ghost dk" onclick="X.lvDl('${m.id}','doc')">⬇ Word</button><button type="button" class="btn ghost dk" onclick="X.lvDl('${m.id}','csv')">⬇ Excel (CSV)</button></div></div>${canScore(m)?`<button type="button" class="lv-reopen" onclick="X.reopen('${m.id}')">Reopen result to correct it</button>`:''}</div>`:'';
  const can=!!U;
  const fld=(k,lab,type,val,ph)=>`<label>${lab}<input type="${type}" value="${esc(val)}" placeholder="${ph||''}" ${can?'':'disabled'} onchange="X.lvInfo('${m.id}','${k}',this.value)"></label>`;
  const info=`<div class="card lv-card"><div class="lv-ih"><h3>Match sheet</h3><span id="lv-saved" class="lv-saved"></span></div><div class="lv-form">${fld('referee','Referee','text',o.referee,'Name of referee')}${fld('scorer','Scorer','text',o.scorer,'Name of scorer')}${fld('date','Date','date',o.date)}</div><label class="lv-notes">Notes (optional)<textarea rows="2" ${can?'':'disabled'} placeholder="Anything to record about this match" onchange="X.lvInfo('${m.id}','notes',this.value)">${esc(o.notes)}</textarea></label><p class="mut lv-hint">These details are saved automatically and printed on the downloaded result.</p></div>`;
  return `<div class="lv"><div class="lv-head"><div><div class="lv-eyebrow">${SPEM[m.sport]||''} ${SPN[m.sport]||esc(m.sport)} · ${esc(l.name||'')}</div><h2>${esc(A)} <span>vs</span> ${esc(B)}</h2><div class="mut">${new Date(m.at).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})} · ${esc(m.court||l.venue||'Venue TBD')}</div></div><span class="b ${statusCls}">${statusTxt}</span></div>
  ${result}${ask}${clockCard}<div class="card lv-board${bb?' bb':''}">${team('a',A,0)}${mid}${team('b',B,1)}</div>${stats}${actions}${progress}${pcard}${log}${info}</div>`;
}

/* ================= 4. downloadable result ================= */
function resultModel(m){
  const l=lg(m.league),bb=m.sport==='basketball',r=calc(m),A=nm(m.a),B=nm(m.b),o=offs(m),fin=m.status==='completed',rules=m.rules||{};
  let heads,rowA,rowB;
  if(bb){const n=rules.periods||4;heads=r.per.map((_,i)=>i<n?'Q'+(i+1):'OT'+(i-n+1));rowA=r.per.map(p=>String(p[0]));rowB=r.per.map(p=>String(p[1]))}
  else{heads=r.g.map((_,i)=>'Set '+(i+1));rowA=r.g.map(g=>String(g[0]));rowB=r.g.map(g=>String(g[1]))}
  heads.push('Final');rowA.push(String(r.tot[0]));rowB.push(String(r.tot[1]));
  const w=new Date(m.at),c=m.cnt||{a:{},b:{}};
  const ks=bb?[['foul','Team fouls'],['to','Timeouts']]:[['to','Timeouts'],['sub','Substitutions']];
  let winner='',text='';
  if(fin){
    if(m.forfeit){winner=m.forfeit==='a'?B:A;text=`${winner} won by forfeit`}
    else{winner=r.tot[0]>r.tot[1]?A:B;text=`${A} ${r.tot[0]} - ${r.tot[1]} ${B}`}
  }
  return{bb,league:l.name||CFG.name,sportName:SPN[m.sport]||m.sport,A,B,score:r.tot,fin,winner,text,heads,rowA,rowB,
    pa:playerRows(m,'a'),pb:playerRows(m,'b'),ks:ks.map(k=>[k[1],(c.a||{})[k[0]]||0,(c.b||{})[k[0]]||0]),
    off:o,venue:m.court||l.venue||'',date:w.toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'}),
    time:w.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),id:((window.SLM_EXPORT&&SLM_EXPORT.MIDF)||(x=>'M-'+String(x.id).replace(/-/g,'').slice(0,6).toUpperCase()))(m),
    rows:evRows(m),status:fin?'Final':m.status==='live'?'In progress':'Not started',per:r.per,m};
}
const fname=(mo,ext)=>`Result_${safe(mo.A)}_vs_${safe(mo.B)}_${safe(mo.off.date)}.${ext}`;
function saveBlob(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
}
function csvResult(mo){
  const q=v=>`"${String(v??'').replace(/"/g,'""')}"`,L=[],row=a=>L.push(a.map(q).join(','));
  row(['MATCH RESULT']);row(['League',mo.league]);row(['Sport',mo.sportName]);row(['Date',mo.off.date]);row(['Venue',mo.venue]);row(['Match ID',mo.id]);row(['Status',mo.status]);
  row([mo.A,mo.score[0]]);row([mo.B,mo.score[1]]);row(['Winner',mo.winner||'Not finished']);
  row(['Referee',mo.off.referee]);row(['Scorer',mo.off.scorer]);row(['Notes',mo.off.notes]);L.push('');
  row([mo.bb?'SCORE BY QUARTER':'SCORE BY SET']);row(['Team',...mo.heads]);row([mo.A,...mo.rowA]);row([mo.B,...mo.rowB]);L.push('');
  row(['PLAYER POINTS']);row(mo.bb?['Team','Jersey','Player','Total points','1-point baskets','2-point baskets','3-point baskets']:['Team','Jersey','Player','Points scored']);
  [[mo.A,mo.pa],[mo.B,mo.pb]].forEach(([n,rs])=>rs.forEach(y=>row(mo.bb?[n,y.p.no,y.p.name,y.pts,y.p1,y.p2,y.p3]:[n,y.p.no,y.p.name,y.pts])));L.push('');
  row(['TEAM STATISTICS']);row(['',mo.A,mo.B]);mo.ks.forEach(k=>row(k));L.push('');
  row(['SCORING LOG']);row(['#',mo.bb?'Quarter':'Set','Score after this point','Team','Points','Player','Time']);
  mo.rows.forEach((x,i)=>{const p=x.e.pl&&D.players.find(z=>z.id===x.e.pl);row([i+1,x.lab,x.run,x.e.t==='a'?mo.A:mo.B,x.e.p,p?'#'+p.no+' '+p.name:'',new Date(x.e.at).toLocaleTimeString()])});
  return L.join('\r\n');
}
function htmlResult(mo,forPrint){
  const tb=(head,rows)=>`<table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:10pt"><tr style="background:#1f2d4d;color:#fff">${head.map(h=>`<th align="left">${esc(h)}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  const pl=(n,rs)=>`<h3 style="margin:14pt 0 4pt">${esc(n)} - player points</h3>`+(rs.length?tb(mo.bb?['#','Player','Total points','1-point','2-point','3-point']:['#','Player','Points scored'],rs.map(y=>mo.bb?[y.p.no,y.p.name,y.pts,y.p1,y.p2,y.p3]:[y.p.no,y.p.name,y.pts])):'<p style="color:#666">No player points were recorded for this team.</p>');
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Match result</title><style>body{font-family:Arial,sans-serif;font-size:10.5pt;color:#1a202c;margin:18mm}h1{margin:2pt 0}.big{font-size:26pt;font-weight:bold;text-align:center;margin:8pt 0}@media print{.noprint{display:none}}</style></head><body>
  <div style="text-align:center;color:#555">${esc(mo.league)}</div><h1 style="text-align:center">MATCH RESULT</h1>
  <p style="background:#edf2f7;padding:5pt"><b>Sport:</b> ${esc(mo.sportName)} &nbsp; <b>Date:</b> ${esc(mo.off.date)} &nbsp; <b>Time:</b> ${esc(mo.time)} &nbsp; <b>Venue:</b> ${esc(mo.venue||'-')} &nbsp; <b>Match ID:</b> ${esc(mo.id)}</p>
  <div style="background:#eaf1ff;padding:8pt;text-align:center"><div style="font-size:13pt"><b>${esc(mo.A)}</b> &nbsp;vs&nbsp; <b>${esc(mo.B)}</b></div><div class="big">${mo.score[0]} - ${mo.score[1]}</div><div>${mo.fin?'<b>Winner: '+esc(mo.winner)+'</b>':'Match not finished ('+esc(mo.status)+')'}</div></div>
  <h3 style="margin:14pt 0 4pt">${mo.bb?'Score by quarter':'Score by set'}</h3>${tb(['Team',...mo.heads],[[mo.A,...mo.rowA],[mo.B,...mo.rowB]])}
  ${pl(mo.A,mo.pa)}${pl(mo.B,mo.pb)}
  <h3 style="margin:14pt 0 4pt">Team statistics</h3>${tb(['',mo.A,mo.B],mo.ks)}
  <h3 style="margin:14pt 0 4pt">Officials</h3><p><b>Referee:</b> ${esc(mo.off.referee||'______________________')} &nbsp;&nbsp; Signature: ______________________</p><p><b>Scorer:</b> ${esc(mo.off.scorer||'______________________')} &nbsp;&nbsp; Signature: ______________________</p><p><b>Date:</b> ${esc(mo.off.date)}</p>${mo.off.notes?`<p><b>Notes:</b> ${esc(mo.off.notes)}</p>`:''}
  <p style="color:#777;font-size:8.5pt;margin-top:18pt">Generated by ${esc(CFG.name)} on ${new Date().toLocaleString()}</p></body></html>`;
}
const LOADED={};
const loadJs=src=>LOADED[src]||(LOADED[src]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{delete LOADED[src];rej(new Error('Could not load '+src))};document.head.appendChild(s)}));
async function jsPDFLib(){
  if(!(window.jspdf&&window.jspdf.jsPDF))await loadJs('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
  if(!window.jspdf.jsPDF.API.autoTable)await loadJs('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js');
  return window.jspdf.jsPDF;
}
async function pdfResult(mo){
  const J=await jsPDFLib(),doc=new J({unit:'mm',format:'a4'}),W=210,L=14,R=196;let y=16;
  if(mo.bb&&window.SLM_drawBB){
    const m=mo.m,pts={},all=[...mo.pa,...mo.pb];all.forEach(r=>{pts[r.p.id]=r.pts});
    const rows=t=>D.players.filter(p=>p.team===t).sort((a,b)=>a.no-b.no).map(p=>[String(p.no),p.name,pts[p.id]?String(pts[p.id]):'']);
    const sum=t=>D.players.filter(p=>p.team===t).reduce((s,p)=>s+(pts[p.id]||0),0),mx=Math.max(0,...all.map(r=>r.pts));
    window.SLM_drawBB(doc,{title:'MATCH RESULT',league:mo.league,info:[mo.sportName,mo.off.date,mo.time,mo.venue||'-'],id:mo.id,A:mo.A,B:mo.B,home:rows(m.a),away:rows(m.b),tA:sum(m.a),tB:sum(m.b),sA:mo.score[0],sB:mo.score[1],heads:mo.heads,ra:mo.rowA,rb:mo.rowB,
      resultText:mo.fin?mo.A+' '+mo.score[0]+' - '+mo.score[1]+' '+mo.B+'   |   Winner: '+mo.winner:'Match not finished ('+mo.status+')',ks:mo.ks,
      pog:(()=>{const wt=mo.score[0]>mo.score[1]?m.a:mo.score[1]>mo.score[0]?m.b:null,w=all.filter(r=>r.p.team===wt),wm=Math.max(0,...w.map(r=>r.pts));return mo.fin&&!m.forfeit&&wt&&wm>0?{pts:wm,names:w.filter(r=>r.pts===wm).map(r=>r.p.name+' ('+nm(r.p.team)+')').join(' & ')}:null})(),
      officials:[['Referee',mo.off.referee],['Scorer',mo.off.scorer]]});
    doc.save(fname(mo,'pdf'));return;
  }
  const ink=()=>doc.setTextColor(26,32,44),need=h=>{if(y+h>280){doc.addPage();y=16}};
  const tbl=(head,body,extra)=>{doc.autoTable({startY:y,head:[head],body,theme:'grid',margin:{left:L,right:14},styles:{fontSize:9.5,cellPadding:2.2,lineColor:[203,213,224],lineWidth:.2,textColor:[26,32,44]},headStyles:{fillColor:[31,45,77],textColor:255},alternateRowStyles:{fillColor:[241,245,249]},...(extra||{})});y=doc.lastAutoTable.finalY+7};
  const h3=t=>{need(20);doc.setFont('helvetica','bold');doc.setFontSize(11);ink();doc.text(t,L,y);y+=3};
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(90,100,120);doc.text(mo.league,W/2,y,{align:'center'});
  y+=9;doc.setFont('helvetica','bold');doc.setFontSize(20);ink();doc.text('MATCH RESULT',W/2,y,{align:'center'});
  y+=6;doc.setFillColor(237,242,247);doc.rect(L,y,R-L,9,'F');doc.setFont('helvetica','normal');doc.setFontSize(8.5);
  doc.text(`${mo.sportName}   |   ${mo.off.date}   |   ${mo.time}   |   ${mo.venue||'-'}`,L+2,y+5.8,{maxWidth:R-L-40});doc.text('ID: '+mo.id,R-2,y+5.8,{align:'right'});
  y+=14;doc.setFillColor(234,241,255);doc.rect(L,y,R-L,36,'F');
  doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(mo.A,L+6,y+12,{maxWidth:60});doc.text(mo.B,R-6,y+12,{align:'right',maxWidth:60});
  doc.setFontSize(32);doc.text(`${mo.score[0]}  -  ${mo.score[1]}`,W/2,y+20,{align:'center'});
  doc.setFontSize(11);doc.text(mo.fin?'Winner: '+mo.winner:'Match not finished ('+mo.status+')',W/2,y+31,{align:'center'});
  y+=44;h3(mo.bb?'Score by quarter':'Score by set');tbl(['Team',...mo.heads],[[mo.A,...mo.rowA],[mo.B,...mo.rowB]],{columnStyles:{0:{cellWidth:50,fontStyle:'bold'}}});
  [[mo.A,mo.pa],[mo.B,mo.pb]].forEach(([n,rs])=>{
    h3(n+' - player points');
    if(rs.length)tbl(mo.bb?['#','Player','Total points','1-point','2-point','3-point']:['#','Player','Points scored'],rs.map(r=>mo.bb?[r.p.no,r.p.name,r.pts,r.p1,r.p2,r.p3]:[r.p.no,r.p.name,r.pts]),{columnStyles:{0:{cellWidth:14}}});
    else{y+=5;doc.setFont('helvetica','italic');doc.setFontSize(9);doc.setTextColor(113,128,150);doc.text('No player points were recorded for this team.',L,y);ink();y+=8}
  });
  h3('Team statistics');tbl(['',mo.A,mo.B],mo.ks,{columnStyles:{0:{cellWidth:60}}});
  need(48);h3('Officials');y+=6;
  const line=(lab,val)=>{doc.setFont('helvetica','normal');doc.setFontSize(10);ink();doc.text(lab+':',L,y);doc.setFont('helvetica','bold');doc.text(val||'',L+26,y);doc.setDrawColor(150,160,175);doc.line(L+25,y+1.5,L+88,y+1.5);doc.setFont('helvetica','normal');doc.text('Signature:',L+98,y);doc.line(L+120,y+1.5,R,y+1.5);y+=10};
  line('Referee',mo.off.referee);line('Scorer',mo.off.scorer);
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text('Date:',L,y);doc.setFont('helvetica','bold');doc.text(mo.off.date,L+26,y);y+=9;
  if(mo.off.notes){doc.setFont('helvetica','normal');doc.text('Notes:',L,y);doc.setFont('helvetica','bold');const t=doc.splitTextToSize(mo.off.notes,R-L-26);doc.text(t,L+26,y);y+=t.length*5+3}
  const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(120,130,145);doc.text(`Generated by ${CFG.name} on ${new Date().toLocaleString()}   |   Page ${i} of ${pages}`,W/2,291,{align:'center'})}
  doc.save(fname(mo,'pdf'));
}
function printFallback(mo){
  const w=window.open('','_blank');
  if(!w)return toast('Allow pop-ups to print or save the result as PDF.',1);
  w.document.open();w.document.write(htmlResult(mo,true).replace('</body>','<script>setTimeout(function(){print()},300)<\/script></body>'));w.document.close();
}
X.lvDl=async(id,type)=>{
  const m=mt(id);if(!m)return;const mo=resultModel(m);
  try{
    if(type==='csv'){saveBlob(new Blob(['\ufeff'+csvResult(mo)],{type:'text/csv;charset=utf-8'}),fname(mo,'csv'));toast('Excel file downloaded.')}
    else if(type==='doc'){saveBlob(new Blob(['\ufeff',htmlResult(mo)],{type:'application/msword'}),fname(mo,'doc'));toast('Word file downloaded.')}
    else{
      toast('Preparing PDF...');
      try{await pdfResult(mo)}catch(e){console.warn(e);toast('PDF tool could not load (no internet?). Opening the print page: choose "Save as PDF".',1);printFallback(mo)}
    }
  }catch(e){toast('Could not create the file: '+(e.message||e),1)}
};
window.SLM_RESULT={resultModel,csvResult,htmlResult};

/* ================= 5. standings with full words ================= */
stand=function(l){
  const vb=l.sport!=='basketball',t={};
  D.teams.filter(x=>x.league===l.id).forEach(x=>t[x.id]={n:x.name,p:0,w:0,l:0,pf:0,pa:0,sw:0,sl:0});
  D.matches.filter(m=>m.league===l.id&&m.status==='completed').forEach(m=>{
    const a=t[m.a],b=t[m.b];if(!a||!b)return;const r=calc(m);
    a.p++;b.p++;a.pf+=r.pts[0];a.pa+=r.pts[1];b.pf+=r.pts[1];b.pa+=r.pts[0];
    if(vb){a.sw+=r.tot[0];a.sl+=r.tot[1];b.sw+=r.tot[1];b.sl+=r.tot[0]}
    if(r.tot[0]>r.tot[1]){a.w++;b.l++}else{b.w++;a.l++}
  });
  const wp=(l.rules||{}).winPts??2,lp=(l.rules||{}).lossPts??0;
  return Object.values(t).map(x=>({...x,pts:x.w*wp+x.l*lp})).sort((x,y)=>y.pts-x.pts||y.w-x.w||(vb?((y.sw-y.sl)-(x.sw-x.sl)):0)||(y.pf-y.pa)-(x.pf-x.pa)||x.n.localeCompare(y.n));
};
stTable=function(l){
  const r=stand(l),vb=l.sport!=='basketball',wp=(l.rules||{}).winPts??2,lp=(l.rules||{}).lossPts??0;
  const head=['Rank','Team','Played','Wins','Losses'].concat(vb?['Sets Won','Sets Lost']:[],['League Points','Points Scored','Points Allowed','Point Difference']);
  const sign=n=>n>0?'+'+n:String(n);
  const body=x=>[x.p,x.w,x.l].concat(vb?[x.sw,x.sl]:[],[x.pts,x.pf,x.pa,sign(x.pf-x.pa)]);
  return `<div class="card tw st-card"><h3>${esc(l.name)} <span class="mut">${SP[l.sport]}</span></h3>${r.length?`<table class="st"><tr>${head.map((h,i)=>`<th${i===1?' class="l"':''}>${h}</th>`).join('')}</tr>${r.map((x,i)=>`<tr class="${i===0&&x.p?'st-top':''}"><td>${i+1}</td><td class="l"><b>${esc(x.n)}</b></td>${body(x).map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</table><p class="mut st-note"><b>How to read this table:</b> a win gives ${wp} league points and a loss gives ${lp}. Teams are ranked by League Points, then Wins${vb?', then Sets Won minus Sets Lost':''}, then Point Difference (Points Scored minus Points Allowed). ${vb?'Points are rally points scored in all sets. ':''}Only finished matches count.</p>`:'<p class="mut">No teams registered yet.</p>'}</div>`;
};
right=function(){
  const up=ms(m=>m.status==='upcoming').slice(0,3),l=leaguesF()[0],a=adm()?D.audit.sort((x,y)=>y.at-x.at).slice(0,5):[];
  const top=l?stand(l):[];
  return(up.length?`<div class="card"><b>Next matches</b>${up.map(m=>`<div class="mut">${esc(nm(m.a))} vs ${esc(nm(m.b))}<br>${new Date(m.at).toLocaleString()}</div>`).join('')}</div>`:'')
   +(top.length?`<div class="card"><b>Top teams: ${esc(l.name)}</b>${top.slice(0,3).map((x,i)=>`<div>${i+1}. ${esc(x.n)} <span class="mut">${x.w} ${x.w===1?'win':'wins'}, ${x.l} ${x.l===1?'loss':'losses'}</span></div>`).join('')}</div>`:'')
   +(a.length?`<div class="card"><b>Recent activity</b>${a.map(x=>`<div class="mut">${esc(x.act)}</div>`).join('')}</div>`:'');
};

try{if(U&&D.leagues&&D.matches)render()}catch(e){console.warn(e)}
})();
