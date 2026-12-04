/* extras2.js - no scorekeeper roles + obvious "Add player" buttons. Load AFTER extras.js */
(function(){
const stripScorer=()=>{try{(D.matches||[]).forEach(m=>{if(m.scorer)m.scorer=''})}catch(e){}};

/* ---------- 1. no scorekeeper assignment ---------- */
const _load=load;
load=async function(){await _load();stripScorer()};

try{
const _mc=mc;
mc=function(m){
  return _mc(m)
    .replace(/<button[^>]*X\.assign[^>]*>Assign<\/button>/g,'')
    .replace(/<br>Scorekeeper: [^<]*/g,'');
};
}catch(e){console.warn('extras2.js: could not update match cards',e)}

X.addM=async()=>{
  if(D.teams.length<2)return toast('Register at least two teams first',1);
  const o=D.teams.map(t=>[t.id,t.name+' ('+lg(t.league).name+')']);
  const v=await ask('Add match',[{k:'a',l:'Team A',o},{k:'b',l:'Team B',o},{k:'at',l:'Date and time',t:'datetime-local'},{k:'court',l:'Court / venue',v:'Court 1'}]);
  if(!v)return;
  const ta=D.teams.find(t=>t.id===v.a),tb=D.teams.find(t=>t.id===v.b);
  if(v.a===v.b)return toast('Pick two different teams',1);
  if(ta.league!==tb.league)return toast('Both teams must be in the same league',1);
  if(!v.at)return toast('Pick a date and time',1);
  const m=mk(lg(ta.league),v.a,v.b,v.at,v.court,'',false);
  const c=clash(m);
  if(c&&!confirm(`Conflict: ${nm(c.a)} vs ${nm(c.b)} already uses this court or a team at that time. Schedule anyway?`))return;
  await save('matches',m,`Scheduled ${nm(m.a)} vs ${nm(m.b)}`);
};

X.editM=async id=>{
  const m=mt(id);
  if(!m||!['upcoming','postponed'].includes(m.status))return toast('Only upcoming or postponed matches can be rescheduled.',1);
  const v=await ask('Edit match schedule',[{k:'at',l:'Game date and time',t:'datetime-local',v:m.at},{k:'court',l:'Court / venue',v:m.court||'Court 1'}]);
  if(!v)return;
  if(!v.at)return toast('Choose a date and time.',1);
  const next={...m,at:v.at,court:v.court.trim(),scorer:''};
  if(clash(next))return toast('Schedule conflict: this team or court is already booked at that time.',1);
  if(m.status==='postponed'&&v.at!==m.at){next.status='upcoming';next.reason=''}
  await save('matches',next,'Rescheduled '+nm(m.a)+' vs '+nm(m.b));
};

/* anyone can reopen a finished match to fix a score */
X.reopen=async id=>{
  const m=mt(id);
  if(!m||!confirm('Reopen this finalized result for correction?'))return;
  if(m.next){
    const n=mt(m.next.id);
    if(n.events.length||n.status!=='upcoming')return toast('The next round has already started. Reopen that match first.',1);
    n[m.next.side]=null;await DB.put('matches',n);
  }
  m.status='live';delete m.forfeit;
  await save('matches',m,'Reopened result '+nm(m.a)+' vs '+nm(m.b));
};

const _match=VIEWS.match;
VIEWS.match=function(){
  let h=_match();
  h=h.replace(/<button[^>]*X\.assign[^>]*>Assign scorekeeper<\/button>/g,'');
  const m=mt(MID);
  if(m&&m.status==='completed'&&!adm()){
    h=h.replace('<div class="card print-sig mut">',()=>`<div class="row"><button class="btn ghost dk" onclick="X.reopen('${m.id}')">Reopen result</button></div><div class="card print-sig mut">`);
  }
  return h;
};

/* ---------- 2. obvious "Add player" buttons ---------- */
X.addPlayer=async tid=>{
  if(!U)return;
  if(!D.teams.length)return toast('Register a team first, then add players.',1);
  const guess=tid||((LID&&D.teams.find(t=>t.league===LID))||D.teams[0]).id;
  const v=await ask('Add player',[
    {k:'team',l:'Team',o:D.teams.map(t=>[t.id,t.name+' ('+lg(t.league).name+')']),v:guess},
    {k:'name',l:'Player name'},
    {k:'no',l:'Jersey number',t:'number'},
    {k:'pos',l:'Position (optional)'}]);
  if(!v)return;
  if(!v.name.trim()||v.no==='')return toast('Name and jersey number are required',1);
  const t=D.teams.find(x=>x.id===v.team),r=D.players.filter(p=>p.team===v.team),lim=(lg(t.league).rules||{}).roster||20;
  if(r.length>=lim)return toast(`Roster limit (${lim}) reached for ${t.name}`,1);
  if(r.some(p=>p.no==+v.no))return toast('That jersey number is taken on this team',1);
  await save('players',{id:uid(),team:v.team,name:v.name.trim(),no:+v.no,pos:v.pos},'Added player '+v.name.trim());
  if(confirm('Added '+v.name.trim()+' to '+t.name+'. Add another player to this team?'))X.addPlayer(v.team);
};
X.ply=X.addPlayer;

X.bulkP=function(tid){
  if(!D.teams.length)return toast('Register a team first, then add players.',1);
  const d=document.getElementById('dlg');
  const pick=tid||((LID&&D.teams.find(t=>t.league===LID))||D.teams[0]).id;
  d.innerHTML=`<form method="dialog"><h3>Paste a list of players</h3>
  <label>Team<select name="team">${D.teams.map(t=>`<option value="${t.id}"${t.id===pick?' selected':''}>${esc(t.name)} (${esc(lg(t.league).name)})</option>`).join('')}</select></label>
  <label>One player per line: number, name, position (optional)<textarea name="list" rows="9" placeholder="4, Juan Dela Cruz, Setter&#10;7, Maria Santos, Libero"></textarea></label>
  <div class="row"><button class="btn" value="ok">Add players</button><button class="btn ghost dk" value="x" formnovalidate>Cancel</button></div></form>`;
  d.onclose=async()=>{
    if(d.returnValue!=='ok')return;
    const fd=new FormData(d.querySelector('form'));
    const team=fd.get('team'),t=D.teams.find(x=>x.id===team);if(!t)return;
    const lim=(lg(t.league).rules||{}).roster||20;
    let count=D.players.filter(p=>p.team===team).length,added=0,skipped=0;
    const nos=new Set(D.players.filter(p=>p.team===team).map(p=>+p.no));
    for(const raw of String(fd.get('list')||'').split('\n')){
      const line=raw.trim();if(!line)continue;
      const parts=line.split(',').map(s=>s.trim()),no=parseInt(parts[0],10),name=parts[1]||'';
      if(!(no>=0)||!name||nos.has(no)||count>=lim){skipped++;continue}
      await DB.put('players',{id:uid(),team,name,no,pos:parts[2]||''});
      nos.add(no);count++;added++;
    }
    if(added)await DB.put('audit',{id:uid(),at:Date.now(),by:U.name,act:`Added ${added} players to ${t.name}`});
    await load();render();
    toast(added+' player(s) added'+(skipped?`, ${skipped} line(s) skipped (missing number or name, duplicate jersey, or roster full)`:''),!added&&skipped?1:0);
  };
  d.showModal();
};

const bigAdd=h=>h
  .replace(/class="btn sm" onclick="X\.ply\(/g,'class="btn" onclick="X.ply(')
  .replace(/>Add player<\/button>/g,'>＋ Add player</button>');
const addBar=tid=>`<div class="row"><button class="btn" onclick="X.addPlayer(${tid?`'${tid}'`:''})">＋ Add player</button><button class="btn ghost dk" onclick="X.bulkP(${tid?`'${tid}'`:''})">＋ Paste a list of players</button></div>`;

const _teams=VIEWS.teams;
VIEWS.teams=function(){
  const h=_teams();
  if(!D.teams.length)return h;
  return bigAdd(h.replace('<div class="row">',()=>addBar()+'<div class="row">'));
};

const _lw=VIEWS.leagueWorkspace;
VIEWS.leagueWorkspace=function(){
  let h=_lw();
  if(LTAB==='Players'||LTAB==='Teams'){
    const first=D.teams.find(t=>t.league===LID);
    h=h.replace('</nav>',()=>'</nav>'+addBar(first&&first.id)+'<p class="mut">Pick the team, add the player, and use "edit" or "remove" next to any player at any time.</p>');
  }
  return bigAdd(h);
};

const _dash=VIEWS.dashboard;
VIEWS.dashboard=function(){
  let h=_dash();
  h=h.replace('Here are the matches assigned to you and the latest league activity.','Create leagues, manage teams and players, and score matches from one place.');
  const key='<div class="quick-actions">';
  return h.replace(key,()=>key+`<button class="card quick" onclick="X.tool('teams')"><strong>＋</strong><b>Add players</b><small>Add or edit team rosters</small></button>`);
};

try{if(U&&D.leagues&&D.matches){stripScorer();render()}}catch(e){console.warn(e)}
})();