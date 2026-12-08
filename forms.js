/* forms.js - load AFTER live.js.
   1. Add / edit player: errors show inside the form (red box + message) instead of a hidden toast
   2. Paste a list of players: live preview, flexible format, clear result
   3. Edit league: only the rules that belong to the chosen sport (basketball vs volleyball)
   4. League setup wizard: short plain-language explanation of each sport's scoring */
(function(){
const $id=id=>document.getElementById(id);
const svgI=p=>`<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICK=svgI('<circle cx="12" cy="12" r="10"/><path d="m8 12.5 2.8 2.8L16 9.5"/>');
const ICI=svgI('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>');

/* single-button information pop-up */
function notice(o){
  return new Promise(res=>{
    const d=$id('dlg');
    d.innerHTML=`<form method="dialog" class="cfm"><div class="cfm-ic">${o.icon||ICK}</div><h3>${esc(o.title)}</h3><p>${o.html||esc(o.message||'')}</p><button class="btn cfm-b" value="ok" autofocus>${esc(o.ok||'OK')}</button></form>`;
    d.returnValue='';d.onclose=()=>res(true);d.showModal();
  });
}

/* ================= players ================= */
const VB_POS=['Outside Hitter','Opposite Hitter','Setter','Middle Blocker','Libero','Service Specialist'];
const VB_ABBR={OH:'Outside Hitter',OPP:'Opposite Hitter',OP:'Opposite Hitter',S:'Setter',MB:'Middle Blocker',L:'Libero',SS:'Service Specialist'};
const sportOf=tid=>{const t=D.teams.find(x=>x.id===tid);return t?(lg(t.league).sport||''):''};
const canonVb=s=>{const t=String(s||'').trim();if(!t)return '';return VB_POS.find(p=>p.toLowerCase()===t.toLowerCase())||VB_ABBR[t.toUpperCase()]||''};
const rosterLim=tid=>{const t=D.teams.find(x=>x.id===tid);return t?((lg(t.league).rules||{}).roster||20):20};
const nextFree=(tid,ignore,taken)=>{const used=new Set(D.players.filter(p=>p.team===tid&&p.id!==ignore).map(p=>+p.no));(taken||[]).forEach(n=>used.add(+n));let n=1;while(used.has(n))n++;return n};
const posHTML=(tid,cur)=>{
  if(sportOf(tid)==='volleyball'){
    const c=canonVb(cur)||cur||'',extra=c&&!VB_POS.includes(c)?[c]:[];
    return `<label class="ff">Player position <small class="h">(optional)</small><select name="pos"><option value="">Not set</option>${[...VB_POS,...extra].map(p=>`<option value="${esc(p)}"${p===c?' selected':''}>${esc(p)}</option>`).join('')}</select></label>`;
  }
  return `<label class="ff">Position <small class="h">(optional)</small><input name="pos" value="${esc(cur||'')}" autocomplete="off" maxlength="30"></label>`;
};

function playerForm(o){
  return new Promise(res=>{
    const d=$id('dlg'),p=o.p||{},teams=o.teams||D.teams;
    d.innerHTML=`<form method="dialog" class="pf" novalidate><h3>${esc(o.title)}</h3>
      <label class="ff">Team<select name="team">${teams.map(t=>`<option value="${esc(t.id)}"${t.id===o.team?' selected':''}>${esc(t.name)} (${esc(lg(t.league).name)})</option>`).join('')}</select><span class="ff-err"></span></label>
      <label class="ff">Player name<input name="name" value="${esc(p.name||'')}" autocomplete="off" maxlength="60"><span class="ff-err"></span></label>
      <label class="ff">Jersey number<input name="no" type="number" inputmode="numeric" min="0" max="999" value="${esc(p.no??'')}"><span class="ff-err"></span></label>
      <div id="pos-box">${posHTML(o.team,p.pos)}</div>
      <div class="row"><button class="btn" value="ok" id="pf-ok">Save</button><button class="btn ghost dk" value="x" formnovalidate>Cancel</button></div></form>`;
    const f=d.querySelector('form'),touched={};
    const setErr=(n,msg)=>{const inp=f.elements[n],box=inp.closest('.ff');box.classList.toggle('bad',!!msg);box.querySelector('.ff-err').textContent=msg||'';inp.setAttribute('aria-invalid',msg?'true':'false')};
    const errors=()=>{
      const e={},team=f.elements.team.value,name=f.elements.name.value.trim(),raw=f.elements.no.value.trim();
      if(!name)e.name="Enter the player's name.";
      if(raw==='')e.no='Enter a jersey number.';
      else if(!/^\d{1,3}$/.test(raw))e.no='Use a whole number from 0 to 999.';
      else{
        const c=D.players.find(x=>x.team===team&&x.id!==p.id&&+x.no===+raw);
        if(c)e.no=`Jersey number ${+raw} is already taken by ${c.name} on this team. Try ${nextFree(team,p.id)}.`;
      }
      if((!p.id||team!==p.team)&&D.players.filter(x=>x.team===team).length>=rosterLim(team))e.team=`This team's roster is full (${rosterLim(team)} players).`;
      return e;
    };
    const paint=all=>{const e=errors();['team','name','no'].forEach(n=>setErr(n,(all||touched[n])?e[n]:''));return e};
    ['name','no'].forEach(n=>f.elements[n].addEventListener('input',()=>{touched[n]=true;paint()}));
    f.elements.team.addEventListener('change',()=>{
      touched.no=!!f.elements.no.value;touched.team=true;
      const prev=f.elements.pos?f.elements.pos.value:'',vb=sportOf(f.elements.team.value)==='volleyball';
      d.querySelector('#pos-box').innerHTML=posHTML(f.elements.team.value,vb?(VB_POS.includes(prev)?prev:''):prev);
      paint();
    });
    f.querySelector('#pf-ok').addEventListener('click',ev=>{
      const e=paint(true),first=['team','name','no'].find(n=>e[n]);
      if(first){ev.preventDefault();f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');f.elements[first].focus()}
    });
    d.returnValue='';
    d.onclose=()=>res(d.returnValue==='ok'?Object.fromEntries(new FormData(f)):null);
    d.showModal();
    (p.name?f.elements.no:f.elements.name).focus();
  });
}
X.addPlayer=async tid=>{
  if(!U)return;
  if(!D.teams.length)return toast('Register a team first, then add players.',1);
  const guess=tid||((LID&&D.teams.find(t=>t.league===LID))||D.teams[0]).id;
  const v=await playerForm({title:'Add player',team:guess});
  if(!v)return;
  const name=v.name.trim(),t=D.teams.find(x=>x.id===v.team);
  await save('players',{id:uid(),team:v.team,name,no:+v.no,pos:v.pos||''},'Added player '+name);
  const again=await window.exConfirm({title:'Player added',message:`${name} (#${+v.no}) is now on ${t.name}.`,ok:'＋ Add Another Player',cancel:'Done',icon:ICK});
  if(again)X.addPlayer(v.team);
};
X.ply=X.addPlayer;
X.editP=async id=>{
  const p=D.players.find(x=>x.id===id);if(!p||!U)return;
  const t=D.teams.find(x=>x.id===p.team);if(!t)return;
  const v=await playerForm({title:'Edit player',team:p.team,p,teams:D.teams.filter(x=>x.league===t.league)});
  if(!v)return;
  await save('players',{...p,name:v.name.trim(),no:+v.no,pos:v.pos||'',team:v.team},'Edited player '+v.name.trim());
};

/* ---------- paste a list ---------- */
function parseLine(raw){
  const line=String(raw).replace(/^[\s\u2022*\-]+/,'').trim();if(!line)return null;
  const parts=line.split(/[,;\t|]+/).map(s=>s.trim()).filter(Boolean);
  const isNum=s=>/^#?\d{1,3}\.?$/.test(s),num=s=>parseInt(s.replace(/\D/g,''),10);
  let no=null,name='',pos='';
  if(parts.length>=2&&isNum(parts[0])){no=num(parts[0]);name=parts[1];pos=parts.slice(2).join(', ')}
  else if(parts.length>=2&&isNum(parts[1])){name=parts[0];no=num(parts[1]);pos=parts.slice(2).join(', ')}
  else if(parts.length===1){
    let m=line.match(/^#?(\d{1,3})[\s.:)\-]+(.+)$/);
    if(m){no=+m[1];name=m[2].trim()}
    else if((m=line.match(/^(.+?)[\s\-]+#?(\d{1,3})$/))){name=m[1].trim();no=+m[2]}
    else name=line;
  }else{name=parts[0];pos=parts.slice(1).join(', ')}
  return{raw:line,no,name,pos};
}
function planList(text,team,auto){
  const t=D.teams.find(x=>x.id===team),vb=sportOf(team)==='volleyball',lim=rosterLim(team);
  const have=D.players.filter(p=>p.team===team),byNo=new Map(have.map(p=>[+p.no,p]));
  const rows=String(text||'').split(/\r?\n/).map(parseLine).filter(Boolean);
  const used=new Set(byNo.keys());
  rows.forEach(r=>{
    r.err='';r.warn='';
    if(!r.name){r.err='Missing name';return}
    if(vb&&r.pos){const c=canonVb(r.pos);if(!c)r.warn='position not recognised, left blank';r.pos=c}
    if(r.no!=null){
      if(byNo.has(r.no))r.err=`#${r.no} is already used by ${byNo.get(r.no).name}`;
      else if(used.has(r.no))r.err=`#${r.no} appears twice in your list`;
      else used.add(r.no);
    }
  });
  rows.forEach(r=>{
    if(r.err||r.no!=null)return;
    if(!auto){r.err='No jersey number';return}
    let n=1;while(used.has(n))n++;r.no=n;used.add(n);r.auto=true;
  });
  let room=lim-have.length;
  rows.forEach(r=>{if(r.err)return;if(room<=0){r.err=`Roster is full (limit ${lim})`;return}room--});
  return{rows,ok:rows.filter(r=>!r.err),bad:rows.filter(r=>r.err),t,lim,have:have.length};
}
X.bulkP=function(tid){
  if(!D.teams.length)return toast('Register a team first, then add players.',1);
  const d=$id('dlg'),pick=tid||((LID&&D.teams.find(t=>t.league===LID))||D.teams[0]).id;
  const hint=id=>sportOf(id)==='volleyball'?'Optional position: '+VB_POS.join(', ')+'.':'Position is optional.';
  d.innerHTML=`<form method="dialog" class="pf bk" novalidate><h3>Paste a list of players</h3>
    <label class="ff">Team<select name="team">${D.teams.map(t=>`<option value="${esc(t.id)}"${t.id===pick?' selected':''}>${esc(t.name)} (${esc(lg(t.league).name)})</option>`).join('')}</select></label>
    <label class="ff">One player per line<textarea name="list" rows="6" placeholder="7, Juan Dela Cruz&#10;12, Maria Santos, Setter&#10;Pedro Reyes"></textarea></label>
    <p class="mut bk-help">Write the <b>number, name</b> and optional position. Names without a number get the next free jersey number. You can also paste straight from Excel. <span id="bk-hint">${esc(hint(pick))}</span></p>
    <label class="inl bk-auto"><input type="checkbox" name="auto" checked> Give a jersey number automatically when none is written</label>
    <div id="bk-prev" class="bk-prev" aria-live="polite"></div>
    <div class="row"><button class="btn" value="ok" id="bk-ok" disabled>Add players</button><button class="btn ghost dk" value="x" formnovalidate>Cancel</button></div></form>`;
  const f=d.querySelector('form'),prev=f.querySelector('#bk-prev'),ok=f.querySelector('#bk-ok');
  let plan=null;
  const draw=()=>{
    plan=planList(f.elements.list.value,f.elements.team.value,f.elements.auto.checked);
    f.querySelector('#bk-hint').textContent=hint(f.elements.team.value);
    if(!plan.rows.length){prev.innerHTML='';ok.disabled=true;ok.textContent='Add players';return}
    prev.innerHTML=`<div class="bk-sum"><b>${plan.ok.length} ready to add</b>${plan.bad.length?`<span class="bk-badn">${plan.bad.length} will be skipped</span>`:''}</div><div class="bk-rows">${plan.rows.map(r=>`<div class="bk-row ${r.err?'bad':'ok'}"><span class="bk-no">${r.no!=null?'#'+r.no:'#?'}</span><span class="bk-nm">${esc(r.name||r.raw)}${r.pos?` <small>${esc(r.pos)}</small>`:''}${r.auto?' <small>(auto number)</small>':''}</span><span class="bk-st">${r.err?esc(r.err):'✓'+(r.warn?' ('+esc(r.warn)+')':'')}</span></div>`).join('')}</div>`;
    ok.disabled=!plan.ok.length;
    ok.textContent=plan.ok.length?`Add ${plan.ok.length} player${plan.ok.length===1?'':'s'}`:'Nothing to add yet';
  };
  ['input','change'].forEach(ev=>f.addEventListener(ev,draw));
  d.returnValue='';
  d.onclose=async()=>{
    if(d.returnValue!=='ok'||!plan||!plan.ok.length)return;
    const team=f.elements.team.value,t=plan.t;
    try{
      for(const r of plan.ok)await DB.put('players',{id:uid(),team,name:r.name,no:r.no,pos:r.pos||''});
      await DB.put('audit',{id:uid(),at:Date.now(),by:U.name,act:`Added ${plan.ok.length} players to ${t.name}`});
      await load();render();
    }catch(e){return toast('Could not save the players: '+(e.message||e),1)}
    const sk=plan.bad.slice(0,6).map(r=>`<li>${esc(r.name||r.raw)}: ${esc(r.err)}</li>`).join('');
    notice({title:`${plan.ok.length} player${plan.ok.length===1?'':'s'} added`,html:`They are now on <b>${esc(t.name)}</b>.${plan.bad.length?`<br><br><b>${plan.bad.length} skipped:</b><ul class="bk-skip">${sk}${plan.bad.length>6?'<li>…</li>':''}</ul>`:''}${plan.ok.some(r=>r.auto)?'<br><br>Some jersey numbers were given automatically. Use Edit to change them.':''}`});
  };
  d.showModal();
  f.elements.list.focus();
};

/* ================= league rules ================= */
const SPORT_OPTS={basketball:'🏀 Basketball',volleyball:'🏐 Volleyball',badminton:'🏸 Badminton'};
const NOTE={
  basketball:'<b>How basketball is scored:</b> a game is played in quarters. Each basket is worth 1 (free throw), 2 or 3 points. The team with the most points after the last quarter wins. A tie is settled with overtime.',
  volleyball:'<b>How volleyball is scored:</b> a match is played in sets. Every rally gives 1 point. A team wins a set by reaching the set target and leading by the "win by" margin. The first team to win the needed number of sets wins the match.',
  badminton:'<b>How badminton is scored:</b> a match is played in games. Every rally gives 1 point. A team wins a game by reaching the target and leading by the "win by" margin.'
};
function rf(name,label,val,hint,min,max){return `<label class="ff">${label}<input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${esc(val)}" data-min="${min}" data-max="${max}"><small class="h">${hint}</small><span class="ff-err"></span></label>`}
function ruleSection(sp,vals){
  const u=sp==='badminton'?'game':'set';
  let body;
  if(sp==='basketball')body=rf('periods','Number of quarters',vals.periods,'Recommended: 4',1,8)+rf('mins','Minutes per quarter',vals.mins,'Recommended: 10',1,60)+rf('otMins','Overtime length (minutes)',vals.otMins,'Recommended: 5. Played when the score is tied at the end.',1,20)+rf('fouls','Fouls before a player is out',vals.fouls,'Recommended: 5',1,10)+rf('timeouts','Timeouts per team',vals.timeouts,'Recommended: 5',0,10);
  else{
    const bo=[1,3,5].includes(+vals.bestOf)?+vals.bestOf:3;
    body=`<label class="ff">Match length<select name="bestOf">${[[1,`Single ${u}`],[3,`Best of 3 ${u}s (first to win 2)`],[5,`Best of 5 ${u}s (first to win 3)`]].map(o=>`<option value="${o[0]}"${o[0]===bo?' selected':''}>${o[1]}</option>`).join('')}</select><small class="h">Recommended: best of 3</small></label>`
      +rf('target',`Points to win a ${u}`,vals.target,'Recommended: '+(sp==='badminton'?21:25),5,50)+rf('decider',`Points to win the last (deciding) ${u}`,vals.decider,'Recommended: '+(sp==='badminton'?21:15),5,50)
      +rf('margin','Must win by at least (points)',vals.margin,'Recommended: 2',1,5)+rf('cap','Highest score allowed (0 = no limit)',vals.cap,'Leave 0 unless your league uses a cap.',0,99);
  }
  return `<fieldset class="rl" data-sp="${sp}"><legend>${esc(SPORT_OPTS[sp]||sp)} rules</legend><p class="rl-note">${NOTE[sp]||''}</p>${body}</fieldset>`;
}
const DEFAULTS=sp=>({...(DEF[sp]||DEF.volleyball)});
X.lg=async id=>{
  if(id&&!own(lg(id)))return toast('You can only edit leagues you created',1);
  const l=id?lg(id):{},r=l.rules||{},sp0=l.sport||'volleyball';
  const locked=!!id&&D.matches.some(m=>m.league===id);
  const sports=Object.keys(SPORT_OPTS).filter(s=>s!=='badminton'||sp0==='badminton');
  const vals=sp=>({...DEFAULTS(sp),...(sp===sp0?Object.fromEntries(Object.entries(r).filter(([,v])=>v!==''&&v!=null)):{})});
  const d=$id('dlg');
  d.innerHTML=`<form method="dialog" class="pf lgf" novalidate><h3>${id?'Edit league':'New league'}</h3>
   <label class="ff">League name<input name="name" value="${esc(l.name||'')}" maxlength="80" autocomplete="off"><span class="ff-err"></span></label>
   <label class="ff">Sport<select name="sport"${locked?' disabled':''}>${sports.map(s=>`<option value="${s}"${s===sp0?' selected':''}>${SPORT_OPTS[s]}</option>`).join('')}</select><small class="h">${locked?'The sport cannot be changed because this league already has matches.':'Pick the sport first. The rules below change to match it.'}</small></label>
   <div class="ff-2"><label class="ff">Season year<input name="year" type="number" inputmode="numeric" value="${esc(l.year||new Date().getFullYear())}" data-min="2000" data-max="2100"><span class="ff-err"></span></label>
   <label class="ff">Status<select name="status">${['Draft','Registration Open','Upcoming','Ongoing','Completed','Archived'].map(s=>`<option${s===(l.status||'Draft')?' selected':''}>${s}</option>`).join('')}</select></label></div>
   <label class="ff">Venue<input name="venue" value="${esc(l.venue||'')}" maxlength="80" autocomplete="off"></label>
   ${sports.map(s=>ruleSection(s,vals(s))).join('')}
   <fieldset class="rl"><legend>Teams and standings</legend>
    ${rf('roster','Players allowed per team',r.roster??DEFAULTS(sp0).roster,'Recommended: 12',1,30)}
    <div class="ff-2">${rf('winPts','League points for a win',r.winPts??DEFAULTS(sp0).winPts,'Recommended: 2',0,10)}${rf('lossPts','League points for a loss',r.lossPts??DEFAULTS(sp0).lossPts,sp0==='basketball'?'Recommended: 1':'Recommended: 0',0,10)}</div>
   </fieldset>
   ${id?'<p class="mut rl-foot">Changes apply to matches created after you save. Matches that already exist keep their original rules.</p>':''}
   <div class="row"><button class="btn" value="ok" id="lg-ok">Save league</button><button class="btn ghost dk" value="x" formnovalidate>Cancel</button></div></form>`;
  const f=d.querySelector('form');
  const sync=()=>{const sp=f.elements.sport.value;f.querySelectorAll('fieldset.rl[data-sp]').forEach(fs=>{const on=fs.dataset.sp===sp;fs.hidden=!on;fs.disabled=!on})};
  sync();
  f.elements.sport.addEventListener('change',()=>{
    sync();
    const dflt=DEFAULTS(f.elements.sport.value);
    ['roster','winPts','lossPts'].forEach(k=>{f.elements[k].value=dflt[k]});
  });
  const setErr=(inp,msg)=>{const box=inp.closest('.ff');box.classList.toggle('bad',!!msg);box.querySelector('.ff-err').textContent=msg||''};
  const validate=()=>{
    let first=null;const bad=(inp,m)=>{setErr(inp,m);if(!first)first=inp};
    f.querySelectorAll('.ff.bad').forEach(b=>{b.classList.remove('bad');b.querySelector('.ff-err').textContent=''});
    const name=f.elements.name.value.trim();
    if(!name)bad(f.elements.name,'League name is required.');
    else if(D.leagues.some(x=>x.id!==id&&(x.name||'').toLowerCase()===name.toLowerCase()))bad(f.elements.name,'A league with this name already exists.');
    f.querySelectorAll('input[type=number]').forEach(inp=>{
      if(inp.disabled||inp.closest('[hidden]'))return;
      const v=inp.value.trim(),mn=+inp.dataset.min,mx=+inp.dataset.max;
      if(v===''||!/^\d+$/.test(v))return bad(inp,'Enter a whole number.');
      if(+v<mn||+v>mx)return bad(inp,`Use a number from ${mn} to ${mx}.`);
    });
    const sp=f.elements.sport.value;
    if(sp!=='basketball'){
      const cap=+f.elements.cap.value,tg=+f.elements.target.value;
      if(cap&&cap<tg&&!f.elements.cap.closest('.bad'))bad(f.elements.cap,'The highest score must be at least the points needed to win a set (or 0 for no limit).');
    }
    if(first){first.focus();f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake')}
    return !first;
  };
  f.querySelector('#lg-ok').addEventListener('click',ev=>{if(!validate())ev.preventDefault()});
  d.returnValue='';
  const v=await new Promise(res=>{d.onclose=()=>res(d.returnValue==='ok'?new FormData(f):null);d.showModal();f.elements.name.focus()});
  if(!v)return;
  const sp=locked?sp0:v.get('sport'),keys=sp==='basketball'?['periods','mins','otMins','fouls','timeouts']:['bestOf','target','decider','margin','cap'];
  const picked={};[...keys,'roster','winPts','lossPts'].forEach(k=>{if(v.get(k)!=null)picked[k]=+v.get(k)});
  const rules=(sp===sp0?{...r}:{...DEFAULTS(sp)});Object.assign(rules,picked);
  await save('leagues',{...l,owner:l.owner||U.username,id:id||uid(),name:v.get('name').trim(),sport:sp,year:+v.get('year'),venue:v.get('venue').trim(),status:v.get('status'),rules},(id?'Updated league ':'Created league ')+v.get('name').trim());
  toast('League saved.');
};

/* ================= wizard explanations ================= */
const _wz=VIEWS.wizard;
VIEWS.wizard=function(){
  let h=_wz();
  const l=(typeof wl==='function')?wl():null;
  h=h.replace(/(<h3>Which sport\?<\/h3><div class="choice">[\s\S]*?<\/div>)/,(m)=>m+`<div class="sp-compare"><div class="sp-c bb"><b>🏀 Basketball</b><ul><li>Played in <b>quarters</b> (usually 4 × 10 minutes)</li><li>Baskets are worth <b>1, 2 or 3 points</b></li><li>The team with <b>more points</b> after the last quarter wins</li><li>A tie goes to <b>overtime</b></li></ul></div><div class="sp-c vb"><b>🏐 Volleyball</b><ul><li>Played in <b>sets</b> (usually best of 3)</li><li>Every rally is worth <b>1 point</b></li><li>A set is won at <b>25 points</b> (deciding set: 15), win by 2</li><li>The first team to win <b>2 sets</b> wins the match</li></ul></div></div>`);
  if(l&&l.sport&&NOTE[l.sport])h=h.replace('<p class="mut">The recommended defaults are filled in. Change only what your league needs.</p>',m=>m+`<div class="rl-note wz-note">${NOTE[l.sport]} These settings only apply to ${esc(SPORT_OPTS[l.sport]||l.sport)} leagues.</div>`);
  return h;
};

try{if(U&&D.leagues&&D.matches)render()}catch(e){console.warn(e)}
})();
