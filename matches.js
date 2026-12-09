/* matches.js - dedicated Matches pages and match exports.
   Pages: All Matches (mAll), Upcoming (mUp), Ongoing (mLive), Completed (mDone).
   Uses the existing matches data and the existing scoring, status and schedule functions.
   Also replaces the old print-based scorecard with real PDF and Word downloads.
   Load after extras2.js / install.js. */
(function(){
const SPI={basketball:'🏀',volleyball:'🏐',badminton:'🏸'};
const MIDF=m=>'M-'+String(m.id).replace(/-/g,'').slice(0,6).toUpperCase();
const STL=m=>m.forfeit?'Forfeit':m.status==='completed'?'Completed':m.status==='live'?'Ongoing':m.status==='postponed'?'Postponed':m.status==='cancelled'?'Cancelled':'Upcoming';
const STC=m=>m.forfeit?'forfeit':m.status;
const byAt=(a,b)=>String(a.at).localeCompare(String(b.at));
const fmtDate=at=>new Date(at).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const fmtTime=at=>new Date(at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const tm=id=>D.teams.find(t=>t.id===id)||{};
const safe=s=>String(s).replace(/[^\w\-]+/g,'_').replace(/^_+|_+$/g,'')||'match';

/* ---------- filters (shared by the four pages) ---------- */
const F={sport:'all',league:'all',q:'',from:'',to:'',status:'all'};
X.mset=(k,v)=>{F[k]=v;if(k==='sport')F.league='all';render()};
X.mclear=()=>{Object.assign(F,{sport:'all',league:'all',q:'',from:'',to:'',status:'all'});render()};
let qTimer=null;
X.msearch=el=>{
  clearTimeout(qTimer);
  qTimer=setTimeout(()=>{
    F.q=el.value;render();
    const n=document.getElementById('mf-q');
    if(n){n.focus();try{n.setSelectionRange(n.value.length,n.value.length)}catch(e){}}
  },300);
};
function list(pred){
  const q=F.q.trim().toLowerCase();
  return D.matches.filter(m=>vis(m)&&m.a&&m.b&&pred(m)
    &&(F.sport==='all'||m.sport===F.sport)
    &&(F.league==='all'||m.league===F.league)
    &&(!F.from||String(m.at).slice(0,10)>=F.from)
    &&(!F.to||String(m.at).slice(0,10)<=F.to)
    &&(!q||[nm(m.a),nm(m.b),m.court,lg(m.league).name,MIDF(m)].join(' ').toLowerCase().includes(q)));
}
function filterBar(withStatus){
  const seg=['all','basketball','volleyball'].map(s=>`<button class="ex-seg-b ${F.sport===s?'on':''}" onclick="X.mset('sport','${s}')">${s==='all'?'All sports':s==='basketball'?'🏀 Basketball':'🏐 Volleyball'}</button>`).join('');
  const lgs=D.leagues.filter(l=>F.sport==='all'||l.sport===F.sport);
  return `<div class="ex-filters"><div class="ex-seg">${seg}</div>
  <label>League<select onchange="X.mset('league',this.value)"><option value="all">All leagues</option>${lgs.map(l=>`<option value="${l.id}"${F.league===l.id?' selected':''}>${esc(l.name)}</option>`).join('')}</select></label>
  ${withStatus?`<label>Status<select onchange="X.mset('status',this.value)">${['all','upcoming','live','completed','postponed','cancelled'].map(s=>`<option value="${s}"${F.status===s?' selected':''}>${s==='all'?'All statuses':s==='live'?'Ongoing':s[0].toUpperCase()+s.slice(1)}</option>`).join('')}</select></label>`:''}
  <label>Search<input id="mf-q" type="search" value="${esc(F.q)}" placeholder="Team, venue, league or ID" oninput="X.msearch(this)"></label>
  <label>From<input type="date" value="${esc(F.from)}" onchange="X.mset('from',this.value)"></label>
  <label>To<input type="date" value="${esc(F.to)}" onchange="X.mset('to',this.value)"></label>
  <button class="btn ghost dk sm" onclick="X.mclear()">Clear filters</button></div>`;
}

/* ---------- small helpers ---------- */
function cd(at){
  const ms=new Date(at)-Date.now();
  if(isNaN(ms))return '';
  if(ms<=0)return 'Scheduled time reached';
  const m=Math.floor(ms/6e4),d=Math.floor(m/1440),h=Math.floor((m%1440)/60),mi=m%60;
  return 'Starts in '+(d?d+'d ':'')+(d||h?h+'h ':'')+mi+'m';
}
setInterval(()=>{document.querySelectorAll('.ex-cd').forEach(e=>{e.textContent=cd(e.dataset.at)})},30000);
function dayLabel(d){
  const today=loc(new Date()).slice(0,10),tmr=loc(new Date(Date.now()+864e5)).slice(0,10);
  const base=new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  return d===today?'Today, '+base:d===tmr?'Tomorrow, '+base:base;
}
function logo(t){
  if(t&&t.logo&&/^(data:image\/|https?:)/.test(t.logo))return `<img class="ex-logo" src="${esc(t.logo)}" alt="">`;
  const ini=String((t&&t.name)||'?').trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  return `<span class="ex-logo">${esc(ini)}</span>`;
}
function winnerOf(m){
  if(m.forfeit)return m.forfeit==='a'?nm(m.b):nm(m.a);
  const r=calc(m);return r.tot[0]===r.tot[1]?'-':(r.tot[0]>r.tot[1]?nm(m.a):nm(m.b));
}
function detailOf(m){
  const r=calc(m);
  if(m.forfeit)return 'Won by forfeit'+(m.reason?': '+m.reason:'');
  if(m.sport==='basketball')return r.per.map((p,i)=>`Q${i+1} ${p[0]}-${p[1]}`).join(' | ');
  return r.g.map((g,i)=>`Set ${i+1} ${g[0]}-${g[1]}`).join(' | ')||'No sets recorded';
}
const head=(title,sub,extra)=>`<div class="ex-phead"><div><h2>${title}</h2><p class="mut">${sub}</p></div><div class="row">${extra||''}</div></div>`;
const createBtns=`<button class="btn" onclick="X.addM()">＋ Create match</button><button class="btn ghost dk" onclick="X.rr()">Generate draft fixtures</button><button class="btn ghost dk" onclick="X.pubAll()">Publish schedule</button>`;

function acts(m){
  const open=['upcoming','live'].includes(m.status),sc=open&&canScore(m);
  return `<div class="ex-acts"><button class="btn ${sc?'':'ghost dk'} sm" onclick="X.open('${m.id}')">${m.status==='live'?'Live scoring':sc?'Start scoring':'View'}</button>`
   +(['upcoming','postponed'].includes(m.status)?`<button class="btn ghost dk sm" onclick="X.editMatchInfo('${m.id}')">Edit</button>`:'')
   +(m.status!=='completed'?`<button class="btn ghost dk sm" onclick="X.mstatus('${m.id}')">Status</button>`:'')
   +`<button class="btn ghost dk sm" onclick="X.sheet('${m.id}')">PDF</button>`
   +(m.status!=='live'?`<button class="btn ghost dk sm" onclick="X.delM('${m.id}')">Delete</button>`:'')+`</div>`;
}
const scoreOf=m=>m.forfeit?'Forfeit':(m.status==='live'||m.status==='completed')?sum(m):'-';

/* ---------- All Matches ---------- */
VIEWS.mAll=function(){
  const base=list(()=>true).sort(byAt);
  const rows=base.filter(m=>F.status==='all'||m.status===F.status);
  const n=s=>base.filter(m=>m.status===s).length;
  return `<div class="ex-page wide">${head('All Matches','Every fixture in your leagues. Create, edit, reschedule and score matches from here.',createBtns)}
  <div class="ex-stats"><div><b>${base.length}</b><span>Total matches</span></div><div><b>${n('upcoming')}</b><span>Upcoming</span></div><div><b>${n('live')}</b><span>Ongoing</span></div><div><b>${n('completed')}</b><span>Completed</span></div></div>
  ${filterBar(true)}
  <div class="ex-tblw"><table class="ex-tbl"><thead><tr><th>Match ID</th><th>League</th><th>Team A</th><th>Team B</th><th>Date</th><th>Time</th><th>Venue</th><th>Status</th><th>Actions</th></tr></thead><tbody>
  ${rows.map(m=>`<tr><td>${MIDF(m)}</td><td>${SPI[m.sport]||''} ${esc(lg(m.league).name||'')}</td><td><b>${esc(nm(m.a))}</b></td><td><b>${esc(nm(m.b))}</b></td><td>${fmtDate(m.at)}</td><td>${fmtTime(m.at)}</td><td>${esc(m.court||'TBD')}</td><td><span class="ex-st ${STC(m)}">${STL(m)}</span></td><td>${acts(m)}</td></tr>`).join('')||`<tr><td colspan="9" class="ex-empty">No matches found. Use Create match or Generate draft fixtures.</td></tr>`}
  </tbody></table></div></div>`;
};

/* ---------- Upcoming ---------- */
VIEWS.mUp=function(){
  const all=list(m=>m.status==='upcoming').sort(byAt);
  const next=all.find(m=>new Date(m.at)>=Date.now());
  const days=[...new Set(all.map(m=>String(m.at).slice(0,10)))];
  const card=m=>`<div class="ex-mcard"><div class="ex-mtop"><span class="ex-st">${SPI[m.sport]||''} ${esc(lg(m.league).name||'')}</span><span class="ex-cd" data-at="${esc(m.at)}">${cd(m.at)}</span></div>
  <div class="ex-vs"><div class="ex-team">${logo(tm(m.a))}<b>${esc(nm(m.a))}</b></div><span class="ex-vsl">VS</span><div class="ex-team">${logo(tm(m.b))}<b>${esc(nm(m.b))}</b></div></div>
  <div class="ex-meta"><span>📅 ${fmtDate(m.at)}</span><span>🕒 ${fmtTime(m.at)}</span><span>📍 ${esc(m.court||'Venue to be set')}</span></div>${acts(m)}</div>`;
  return `<div class="ex-page wide">${head('Upcoming Matches','Scheduled matches that have not started yet.',`<button class="btn" onclick="X.addM()">＋ Create match</button>`)}
  ${filterBar(false)}
  ${next?`<div class="ex-next"><div><small>Next match</small><h3>${esc(nm(next.a))} vs ${esc(nm(next.b))}</h3><small>${fmtDate(next.at)} at ${fmtTime(next.at)} · ${esc(next.court||'Venue to be set')}</small></div><div class="ex-cd" style="color:#fff" data-at="${esc(next.at)}">${cd(next.at)}</div></div>`:''}
  ${days.map(d=>`<h3 class="ex-day-h">${dayLabel(d)}</h3><div class="ex-mgrid">${all.filter(m=>String(m.at).slice(0,10)===d).map(card).join('')}</div>`).join('')||`<div class="ex-empty card">No upcoming matches match these filters. Create a match or clear the filters.</div>`}</div>`;
};

/* ---------- Ongoing ---------- */
VIEWS.mLive=function(){
  const all=list(m=>m.status==='live').sort(byAt);
  const card=m=>{
    const r=calc(m);
    const state=m.sport==='basketball'?`Period ${m.period}`:`Set ${r.g.length+1}: ${r.cur[0]}-${r.cur[1]}`;
    return `<div class="ex-mcard"><div class="ex-mtop"><span class="ex-st">${SPI[m.sport]||''} ${esc(lg(m.league).name||'')}</span><span class="ex-st live">Ongoing</span></div>
    <div class="ex-vs"><div class="ex-team">${logo(tm(m.a))}<b>${esc(nm(m.a))}</b></div><div class="ex-bigscore">${sum(m)}</div><div class="ex-team">${logo(tm(m.b))}<b>${esc(nm(m.b))}</b></div></div>
    <div class="ex-meta"><span>${state}</span><span>📍 ${esc(m.court||'Venue TBD')}</span><span>Started ${fmtTime(m.at)}</span></div>
    <div class="ex-acts"><button class="btn sm" onclick="X.open('${m.id}')">Open live scoring</button><button class="btn ghost dk sm" onclick="X.mstatus('${m.id}')">Status</button></div></div>`;
  };
  return `<div class="ex-page wide">${head('Ongoing Matches','Matches that are in progress right now. Open one to keep scoring.')}
  ${filterBar(false)}
  ${all.length?`<div class="ex-mgrid">${all.map(card).join('')}</div>`:`<div class="ex-empty card">No matches are in progress. Open an upcoming match and start scoring to see it here. <button class="ex-lnk" onclick="X.nav('mUp')">Go to upcoming matches</button></div>`}</div>`;
};

/* ---------- Completed ---------- */
VIEWS.mDone=function(){
  const all=list(m=>m.status==='completed').sort((a,b)=>byAt(b,a));
  return `<div class="ex-page wide">${head('Completed Matches','Finished matches with final scores. Download a match report as PDF or Word.',all.length?`<button class="btn ghost dk" onclick="X.mAllPdf()">Download all (PDF)</button><button class="btn ghost dk" onclick="X.mAllDoc()">Download all (Word)</button>`:'')}
  ${filterBar(false)}
  <div class="ex-tblw"><table class="ex-tbl"><thead><tr><th>Match ID</th><th>League</th><th>Match</th><th>Final score</th><th>Winner</th><th>Date</th><th>Details</th><th>Actions</th></tr></thead><tbody>
  ${all.map(m=>`<tr><td>${MIDF(m)}</td><td>${SPI[m.sport]||''} ${esc(lg(m.league).name||'')}</td><td><b>${esc(nm(m.a))}</b> vs <b>${esc(nm(m.b))}</b><br><small class="mut">📍 ${esc(m.court||'TBD')}</small></td><td><b>${scoreOf(m)}</b></td><td>🏆 ${esc(winnerOf(m))}</td><td>${fmtDate(m.at)}<br><small class="mut">${fmtTime(m.at)}</small></td><td><small class="mut">${esc(detailOf(m))}</small></td>
  <td><div class="ex-acts"><button class="btn ghost dk sm" onclick="X.open('${m.id}')">Match statistics</button><button class="btn ghost dk sm" onclick="X.sheet('${m.id}')">PDF</button><button class="btn ghost dk sm" onclick="X.sheetDoc('${m.id}')">Word</button></div></td></tr>`).join('')||`<tr><td colspan="8" class="ex-empty">No completed matches yet. Results appear here after you finish a match.</td></tr>`}
  </tbody></table></div></div>`;
};
X.mAllPdf=()=>pdfFor(list(m=>m.status==='completed').sort(byAt),'Completed_matches.pdf');
X.mAllDoc=()=>wordFor(list(m=>m.status==='completed').sort(byAt),'Completed_matches.doc');

/* ---------- edit match information ---------- */
X.editMatchInfo=async id=>{
  const m=mt(id);if(!m)return;
  if(!['upcoming','postponed'].includes(m.status)||(m.events&&m.events.length))return toast('Only matches that have not started can be edited.',1);
  const o=D.teams.filter(t=>t.league===m.league).map(t=>[t.id,t.name]),bracket=!!m.round;
  const fields=(bracket?[]:[{k:'a',l:'Team A',o,v:m.a},{k:'b',l:'Team B',o,v:m.b}]).concat([{k:'at',l:'Date and time',t:'datetime-local',v:m.at},{k:'court',l:'Venue / court',v:m.court||''}]);
  const v=await ask('Edit match '+MIDF(m),fields);
  if(!v)return;
  const a=bracket?m.a:v.a,b=bracket?m.b:v.b;
  if(a===b)return toast('Pick two different teams.',1);
  if(!v.at)return toast('Choose a date and time.',1);
  const next={...m,a,b,at:v.at,court:v.court.trim()};
  if(clash(next))return toast('Conflict: a team or the venue is already booked at that time.',1);
  if(m.status==='postponed'&&v.at!==m.at){next.status='upcoming';next.reason=''}
  const same=a===m.a&&b===m.b;
  await save('matches',next,(same?'Rescheduled ':'Updated match ')+nm(a)+' vs '+nm(b));
};

/* ---------- match page: stats block + download buttons ---------- */
const _match=VIEWS.match;
VIEWS.match=function(){
  let h=_match();const m=mt(MID);if(!m)return h;
  h=h.replace('>Official scorecard (print / PDF)</button>',()=>`>Scorecard (PDF)</button><button class="btn ghost dk" onclick="X.sheetDoc('${m.id}')">Scorecard (Word)</button>`);
  const ps=m.pstats||{},rows=Object.entries(ps).map(([pid,n])=>{const p=D.players.find(x=>x.id===pid);return p?{p,n}:null}).filter(Boolean).sort((a,b)=>b.n-a.n);
  if(rows.length){
    const block=`<div class="card" style="margin:10px 0"><h3 style="margin-top:0">Player points</h3><div class="tw"><table><tr><th>Player</th><th>Team</th><th>Points</th></tr>${rows.map(x=>`<tr><td>${esc(x.p.name)}</td><td>${esc(nm(x.p.team))}</td><td><b>${x.n}</b></td></tr>`).join('')}</table></div></div>`;
    h=h.replace('<div class="card print-sig mut">',()=>block+'<div class="card print-sig mut">');
  }
  return h;
};
const _lw=VIEWS.leagueWorkspace;
VIEWS.leagueWorkspace=function(){return _lw().replace('>Print all score sheets<','>Download scorecards (PDF)<')};

/* ---------- exports: PDF (jsPDF) and Word ---------- */
const JSPDF='https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
const ATBL='https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js';
const LIBS={};
function loadScript(src){
  if(LIBS[src])return LIBS[src];
  return LIBS[src]=new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{delete LIBS[src];rej(new Error('could not load '+src))};
    document.head.appendChild(s);
  });
}
async function pdfLib(){
  if(!(window.jspdf&&window.jspdf.jsPDF))await loadScript(JSPDF);
  if(!(window.jspdf.jsPDF.API&&window.jspdf.jsPDF.API.autoTable))await loadScript(ATBL);
  return window.jspdf.jsPDF;
}
function sheetModel(m){
  const l=lg(m.league),sp=m.sport,bb=sp==='basketball',vb=sp==='volleyball',rl=l.rules||{};
  const cols=bb?['PTS']:vb?['PTS','ACE','KILL','BLK','DIG','ERR']:['PTS'];
  const w=new Date(m.at),A=nm(m.a),B=nm(m.b),r=calc(m),has=(m.events||[]).length>0&&!m.forfeit,done=m.status==='completed',ps=m.pstats||{};
  const roster=tid=>{
    const pl=D.players.filter(p=>p.team===tid).sort((a,b)=>a.no-b.no),n=Math.max(pl.length+(bb?1:2),bb?8:vb?14:4);
    if(bb){const rw=pl.map(p=>[String(p.no),p.name,ps[p.id]!=null?String(ps[p.id]):'']);while(rw.length<n)rw.push(['','','']);return rw}
    const rows=pl.map(p=>[String(p.no),p.name,p.pos||'',...cols.map((c,i)=>i===0&&ps[p.id]!=null?String(ps[p.id]):'')]);
    while(rows.length<n)rows.push(['','','',...cols.map(()=>'')]);
    return rows;
  };
  let heads,ra,rb;
  if(bb){
    const np=rl.periods||4,per=has?r.per:[];
    heads=[...Array.from({length:np},(_,i)=>'Q'+(i+1)),'OT','Final'];
    const ot=k=>per.slice(np).reduce((s,x)=>s+x[k],0);
    const cell=k=>[...Array.from({length:np},(_,i)=>has&&per[i]?String(per[i][k]):''),has&&per.length>np?String(ot(k)):'',has?String(r.tot[k]):''];
    ra=cell(0);rb=cell(1);
  }else{
    const nb=rl.bestOf||3;
    heads=[...Array.from({length:nb},(_,i)=>(vb?'Set ':'Game ')+(i+1)),'Final'];
    const cell=k=>[...Array.from({length:nb},(_,i)=>has&&r.g[i]?String(r.g[i][k]):''),has?String(r.tot[k]):''];
    ra=cell(0);rb=cell(1);
  }
  let result=null;
  if(done){
    let win,txt;
    if(m.forfeit){win=m.forfeit==='a'?B:A;txt=`${win} wins by forfeit (${m.forfeit==='a'?A:B} forfeited)`+(m.reason?' - '+m.reason:'')}
    else{win=r.tot[0]>r.tot[1]?A:B;txt=`${A} ${r.tot[0]} - ${r.tot[1]} ${B}`+(bb?'':' ('+r.g.map(g=>g[0]+'-'+g[1]).join(', ')+')')}
    result={winner:win,text:txt};
  }
  let pog=null;
  if(bb&&done&&!m.forfeit){const all=[...D.players.filter(p=>p.team===m.a||p.team===m.b)].map(p=>({p,n:ps[p.id]||0})).filter(x=>x.n>0);if(all.length){const mx=Math.max(...all.map(x=>x.n));pog={pts:mx,names:all.filter(x=>x.n===mx).map(x=>x.p.name+' ('+nm(x.p.team)+')').join(' & ')}}}
  return {bb,pog,has,tA:Object.entries(ps).reduce((s,[id,n])=>s+(D.players.find(p=>p.id===id&&p.team===m.a)?n:0),0),tB:Object.entries(ps).reduce((s,[id,n])=>s+(D.players.find(p=>p.id===id&&p.team===m.b)?n:0),0),info:{league:l.name||CFG.name,date:w.toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'}),time:w.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),venue:m.court||l.venue||l.location||'',id:MIDF(m)},A,B,cols,home:roster(m.a),away:roster(m.b),heads,ra,rb,result,referee:l.referee||''};
}
const HINT="Played: fill in every box, 0 for none. Didn't play: leave the whole line empty. Team totals: add up each column.";
function drawBB(doc,mo){
  const W=doc.internal.pageSize.getWidth(),L=14,Rr=W-14,half=(Rr-L-6)/2;
  let y=14;const ink=()=>doc.setTextColor(26,32,44);ink();
  doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text(mo.info.league,W/2,y,{align:'center'});
  y+=7;doc.setFontSize(17);doc.text('OFFICIAL SCORECARD',W/2,y,{align:'center'});
  y+=4;doc.setFillColor(237,242,247);doc.rect(L,y,Rr-L,8,'F');doc.setFontSize(8.5);doc.setFont('helvetica','normal');
  doc.text('Date: '+mo.info.date,L+2,y+5.3);doc.text('Time: '+mo.info.time,L+62,y+5.3);doc.text('Venue: '+mo.info.venue,L+98,y+5.3,{maxWidth:50});doc.text('Game #: '+mo.info.id,Rr-2,y+5.3,{align:'right'});
  y+=15;const tot=(k)=>mo.has?String(k):'';
  const tbl=(rows,x,name,sum)=>{doc.setFont('helvetica','bolditalic');doc.setFontSize(10.5);doc.text(name,x,y,{maxWidth:half});
    doc.autoTable({startY:y+2,head:[['#','Player Name','PTS']],body:rows,foot:[['','TEAM TOTAL',sum>0?String(sum):'']],theme:'grid',margin:{left:x,right:W-x-half},tableWidth:half,
    styles:{fontSize:8.5,cellPadding:1.4,lineColor:[203,213,224],lineWidth:.2,minCellHeight:6,textColor:[26,32,44]},headStyles:{fillColor:[15,30,58],textColor:255,halign:'center'},
    footStyles:{fillColor:[255,255,255],textColor:[26,32,44],fontStyle:'bold'},alternateRowStyles:{fillColor:[241,245,249]},columnStyles:{0:{halign:'center',cellWidth:10},2:{halign:'center',cellWidth:16}}});return doc.lastAutoTable.finalY};
  const e1=tbl(mo.home,L,mo.A,mo.tA),e2=tbl(mo.away,L+half+6,mo.B,mo.tB);
  y=Math.max(e1,e2)+7;
  doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text('SCORING BY PERIOD',L,y);
  doc.autoTable({startY:y+2,head:[['Team',...mo.heads]],body:[[mo.A,...mo.ra],[mo.B,...mo.rb]],theme:'grid',margin:{left:L,right:14},
    styles:{fontSize:10,fontStyle:'bold',cellPadding:2.2,lineColor:[203,213,224],lineWidth:.2,textColor:[26,32,44],halign:'center'},headStyles:{fillColor:[15,30,58],textColor:255,fontSize:8.5},columnStyles:{0:{halign:'left',cellWidth:60}}});
  y=doc.lastAutoTable.finalY+6;
  if(mo.result){doc.setFillColor(234,241,255);doc.rect(L,y,Rr-L,mo.pog?21:13,'F');doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('FINAL RESULT',L+2,y+5);doc.setFontSize(10.5);doc.text(mo.result.text,L+2,y+10.3,{maxWidth:Rr-L-4});
    if(mo.pog){doc.setFontSize(9);doc.text('PLAYER OF THE GAME',L+2,y+15.5);doc.setFontSize(10.5);doc.text(mo.pog.names+' - '+mo.pog.pts+' pts',L+44,y+15.5,{maxWidth:Rr-L-46})}
    y+=(mo.pog?27:19)}
  doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text('OFFICIALS',L,y);y+=6.5;
  const line=(lab,val)=>{doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(lab+':',L,y);doc.line(L+38,y+1,L+98,y+1);if(val)doc.text(val,L+40,y);doc.text('Signature:',L+104,y);doc.line(L+124,y+1,Rr,y+1);y+=7.5};
  line('Referee',mo.referee);line('Assistant Referee 1','');line('Assistant Referee 2','');line('Scorer','');
  if(y<270){y+=1;doc.setFont('helvetica','bolditalic');doc.text('NOTES',L,y);y+=6;for(let i=0;i<2&&y<286;i++){doc.line(L,y,Rr,y);y+=7}}
}
function drawSheet(doc,mo,first){
  if(!first)doc.addPage();
  if(mo.bb)return drawBB(doc,mo);
  const W=doc.internal.pageSize.getWidth(),L=14,Rr=W-14;
  let y=15;
  doc.setTextColor(26,32,44);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(mo.info.league,W/2,y,{align:'center'});
  y+=8;doc.setFontSize(18);doc.text('OFFICIAL SCORECARD',W/2,y,{align:'center'});
  y+=5;doc.setFillColor(237,242,247);doc.rect(L,y,Rr-L,8,'F');
  doc.setFontSize(8.5);doc.setFont('helvetica','normal');
  doc.text('Date: '+mo.info.date,L+2,y+5.3);doc.text('Time: '+mo.info.time,L+62,y+5.3);doc.text('Venue: '+mo.info.venue,L+98,y+5.3,{maxWidth:50});doc.text('Game #: '+mo.info.id,Rr-2,y+5.3,{align:'right'});
  y+=17;doc.setFont('helvetica','bold');doc.setFontSize(12);
  doc.text(mo.A,L,y,{maxWidth:75});doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('vs',W/2,y,{align:'center'});doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(mo.B,Rr,y,{align:'right',maxWidth:75});
  y+=4;doc.setDrawColor(226,232,240);doc.line(L,y,Rr,y);
  y+=7;doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text(mo.A,L,y);
  y+=4.5;doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(113,128,150);doc.text(HINT,L,y);doc.setTextColor(26,32,44);
  const tbl=(rows,startY)=>doc.autoTable({startY,head:[['#','Player Name','Pos',...mo.cols]],body:rows,foot:[['','TEAM TOTALS','',...mo.cols.map(()=>'')]],showFoot:'lastPage',theme:'grid',margin:{left:L,right:14},
    styles:{fontSize:8,cellPadding:1.6,lineColor:[203,213,224],lineWidth:.2,minCellHeight:6.6,textColor:[26,32,44]},
    headStyles:{fillColor:[45,55,72],textColor:255,halign:'center'},footStyles:{fillColor:[255,255,255],textColor:[26,32,44],fontStyle:'bold'},
    alternateRowStyles:{fillColor:[241,245,249]},columnStyles:{0:{halign:'center',cellWidth:10},1:{cellWidth:46},2:{halign:'center',cellWidth:24}}});
  tbl(mo.home,y+2);
  doc.addPage();y=15;
  doc.setFillColor(237,242,247);doc.rect(L,y,Rr-L,8,'F');doc.setFont('helvetica','normal');doc.setFontSize(8);
  doc.text(mo.info.league+' - '+mo.A+' vs '+mo.B,L+2,y+5.3,{maxWidth:100});doc.text(mo.info.date+' | '+mo.info.time+' | '+mo.info.id,Rr-2,y+5.3,{align:'right'});
  y+=15;doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text(mo.B,L,y);
  y+=4.5;doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(113,128,150);doc.text(HINT,L,y);doc.setTextColor(26,32,44);
  tbl(mo.away,y+2);
  y=doc.lastAutoTable.finalY+8;
  doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text('SCORING BY PERIOD',L,y);
  doc.autoTable({startY:y+2,head:[['Team',...mo.heads]],body:[[mo.A,...mo.ra],[mo.B,...mo.rb]],theme:'grid',margin:{left:L,right:14},
    styles:{fontSize:10,fontStyle:'bold',cellPadding:2.6,lineColor:[203,213,224],lineWidth:.2,textColor:[26,32,44],halign:'center'},
    headStyles:{fillColor:[45,55,72],textColor:255,fontSize:8.5},columnStyles:{0:{halign:'left',cellWidth:60}}});
  y=doc.lastAutoTable.finalY+7;
  if(mo.result){
    doc.setFillColor(234,241,255);doc.rect(L,y,Rr-L,13,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text('FINAL RESULT',L+2,y+5);
    doc.setFontSize(10.5);doc.text(mo.result.text,L+2,y+10.3,{maxWidth:Rr-L-4});
    y+=19;
  }
  doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text('OFFICIALS',L,y);y+=7;
  const line=(lab,val)=>{doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(lab+':',L,y);doc.line(L+38,y+1,L+98,y+1);if(val)doc.text(val,L+40,y);doc.text('Signature:',L+104,y);doc.line(L+124,y+1,Rr,y+1);y+=8};
  line('Referee',mo.referee);line('Assistant Referee 1','');line('Assistant Referee 2','');line('Scorer','');
  y+=2;doc.setFont('helvetica','bolditalic');doc.setFontSize(10);doc.text('NOTES',L,y);y+=7;
  for(let i=0;i<3;i++){doc.line(L,y,Rr,y);y+=7}
}
async function pdfFor(list,name){
  if(!list.length)return toast('No matches to export.',1);
  try{
    toast('Preparing PDF...');
    const jsPDF=await pdfLib(),doc=new jsPDF({unit:'mm',format:'a4'});
    list.forEach((m,i)=>drawSheet(doc,sheetModel(m),i===0));
    doc.save(name);
  }catch(e){toast('Could not create the PDF: '+e.message+'. Check your internet connection and try again.',1)}
}
function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
}
function wordHTML(mo){
  const tbl=(rows,foot)=>`<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;width:100%;font-size:10pt"><tr style="background:#2d3748;color:#fff"><th>#</th><th align="left">Player Name</th>${mo.bb?'':'<th>Pos</th>'}${mo.cols.map(c=>`<th>${c}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${i===1?'':' align="center"'}>${esc(c)||'&nbsp;'}</td>`).join('')}</tr>`).join('')}${foot?`<tr><td></td><td><b>TEAM TOTALS</b></td>${mo.bb?'':'<td></td>'}${mo.cols.map(()=>'<td>&nbsp;</td>').join('')}</tr>`:''}</table>`;
  return `<div style="page-break-after:always"><h3 align="center" style="margin:0">${esc(mo.info.league)}</h3><h1 align="center" style="margin:4pt 0">OFFICIAL SCORECARD</h1>
  <p style="background:#edf2f7;padding:4pt"><b>Date:</b> ${esc(mo.info.date)} &nbsp; <b>Time:</b> ${esc(mo.info.time)} &nbsp; <b>Venue:</b> ${esc(mo.info.venue)} &nbsp; <b>Game #:</b> ${mo.info.id}</p>
  <p style="font-size:14pt"><b>${esc(mo.A)}</b> &nbsp;vs&nbsp; <b>${esc(mo.B)}</b></p>
  <p><b><i>${esc(mo.A)}</i></b><br><span style="font-size:8pt;color:#718096">${esc(HINT)}</span></p>${tbl(mo.home,true)}</div>
  <div><p style="background:#edf2f7;padding:4pt;font-size:9pt">${esc(mo.info.league)} - ${esc(mo.A)} vs ${esc(mo.B)} | ${esc(mo.info.date)} | ${esc(mo.info.time)} | ${mo.info.id}</p>
  <p><b><i>${esc(mo.B)}</i></b></p>${tbl(mo.away,true)}
  <p><b><i>SCORING BY PERIOD</i></b></p><table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%"><tr style="background:#2d3748;color:#fff"><th align="left">Team</th>${mo.heads.map(h=>`<th>${h}</th>`).join('')}</tr><tr><td><b>${esc(mo.A)}</b></td>${mo.ra.map(x=>`<td align="center"><b>${esc(x)||'&nbsp;'}</b></td>`).join('')}</tr><tr><td><b>${esc(mo.B)}</b></td>${mo.rb.map(x=>`<td align="center"><b>${esc(x)||'&nbsp;'}</b></td>`).join('')}</tr></table>
  ${mo.result?`<p style="background:#eaf1ff;padding:6pt"><b>FINAL RESULT:</b> ${esc(mo.result.text)}<br>${mo.pog?'<b>Player of the Game:</b> '+esc(mo.pog.names)+' - '+mo.pog.pts+' pts<br>':''}<b>Winner:</b> ${esc(mo.result.winner)}</p>`:''}
  <p><b><i>OFFICIALS</i></b></p><p>Referee: ${esc(mo.referee)||'______________________'} &nbsp; Signature: ______________________<br><br>Assistant Referee 1: ______________________ &nbsp; Signature: ______________________<br><br>Assistant Referee 2: ______________________ &nbsp; Signature: ______________________<br><br>Scorer: ______________________ &nbsp; Signature: ______________________</p>
  <p><b><i>NOTES</i></b></p><p>________________________________________________________________<br><br>________________________________________________________________</p></div>`;
}
function wordFor(list,name){
  if(!list.length)return toast('No matches to export.',1);
  const html=`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Scorecard</title><style>body{font-family:Arial,sans-serif;font-size:10pt}</style></head><body>${list.map(m=>wordHTML(sheetModel(m))).join('<br clear="all" style="page-break-before:always">')}</body></html>`;
  download(new Blob(['\ufeff',html],{type:'application/msword'}),name);
  toast('Word file downloaded.');
}
const one=id=>{const m=mt(id);if(!m||!m.a||!m.b){toast('This match does not have both teams yet.',1);return null}return m};
const fname=(m,ext)=>`Scorecard_${safe(nm(m.a))}_vs_${safe(nm(m.b))}_${String(m.at).slice(0,10)}.${ext}`;
X.sheet=id=>{const m=one(id);if(m)return pdfFor([m],fname(m,'pdf'))};
X.sheetDoc=id=>{const m=one(id);if(m)wordFor([m],fname(m,'doc'))};
X.sheets=lid=>pdfFor(D.matches.filter(m=>m.league===lid&&m.a&&m.b&&vis(m)).sort(byAt),'Scorecards_'+safe(lg(lid).name)+'.pdf');

window.SLM_EXPORT={sheetModel,drawSheet,wordHTML,pdfFor,wordFor,MIDF};
})();
