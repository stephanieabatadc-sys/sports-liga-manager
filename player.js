/* players.js - Volleyball "Player Position" dropdown.
   Adds the dropdown to the add / edit / paste-a-list player forms for VOLLEYBALL teams only.
   Basketball (and other sports) keep the free-text position field.
   The position is optional and is saved in the existing players records (field "pos"),
   so no database change is needed. Load after extras2.js. */
(function(){
const VB_POS=['Outside Hitter','Opposite Hitter','Setter','Middle Blocker','Libero','Defensive Specialist','Service Specialist'];
const VB_ABBR={OH:'Outside Hitter',OPP:'Opposite Hitter',OP:'Opposite Hitter',S:'Setter',MB:'Middle Blocker',L:'Libero',SS:'Service Specialist'};

const sportOfTeam=tid=>{const t=D.teams.find(x=>x.id===tid);return t?(lg(t.league).sport||''):''};
const canonVb=s=>{
  const t=String(s||'').trim();if(!t)return '';
  const hit=VB_POS.find(p=>p.toLowerCase()===t.toLowerCase());
  return hit||VB_ABBR[t.toUpperCase()]||'';
};

function posField(tid,cur){
  if(sportOfTeam(tid)==='volleyball'){
    const canon=canonVb(cur)||cur||'';
    const extra=canon&&!VB_POS.includes(canon)?[canon]:[];
    return `<label>Player Position <small class="h">(required)</small><select name="pos" required><option value="">Select position</option>${[...VB_POS,...extra].map(p=>`<option value="${esc(p)}"${p===canon?' selected':''}>${esc(p)}</option>`).join('')}</select></label>`;
  }
  return `<label>Position (optional)<input name="pos" value="${esc(cur||'')}" autocomplete="off"></label>`;
}

function playerDialog(o){
  return new Promise(res=>{
    const d=document.getElementById('dlg'),p=o.p||{},teams=o.teams||D.teams;
    d.innerHTML=`<form method="dialog"><h3>${esc(o.title)}</h3>
      <label>Team<select name="team">${teams.map(t=>`<option value="${t.id}"${t.id===o.team?' selected':''}>${esc(t.name)} (${esc(lg(t.league).name)})</option>`).join('')}</select></label>
      <label>Player name<input name="name" value="${esc(p.name||'')}" autocomplete="off"></label>
      <label>Jersey number<input name="no" type="number" min="0" value="${esc(p.no??'')}"></label>
      <div id="pos-box">${posField(o.team,p.pos)}</div>
      <div class="row"><button class="btn" value="ok">Save</button><button class="btn ghost dk" value="x" formnovalidate>Cancel</button></div></form>`;
    const f=d.querySelector('form');
    f.elements.team.addEventListener('change',()=>{
      const prev=f.elements.pos?f.elements.pos.value:'';
      const vb=sportOfTeam(f.elements.team.value)==='volleyball';
      const keep=vb?(VB_POS.includes(prev)?prev:''):prev;
      d.querySelector('#pos-box').innerHTML=posField(f.elements.team.value,keep);
    });
    d.returnValue='';
    d.onclose=()=>res(d.returnValue==='ok'?Object.fromEntries(new FormData(f)):null);
    d.showModal();
  });
}

X.addPlayer=async tid=>{
  if(!U)return;
  if(!D.teams.length)return toast('Register a team first, then add players.',1);
  const guess=tid||((LID&&D.teams.find(t=>t.league===LID))||D.teams[0]).id;
  const v=await playerDialog({title:'Add player',team:guess});
  if(!v)return;
  if(!v.name.trim()||v.no==='')return toast('Name and jersey number are required',1);
  if(sportOfTeam(v.team)==='volleyball'&&!v.pos)return toast('Select a volleyball player position.',1);
  const t=D.teams.find(x=>x.id===v.team),r=D.players.filter(p=>p.team===v.team),lim=(lg(t.league).rules||{}).roster||20;
  if(r.length>=lim)return toast(`Roster limit (${lim}) reached for ${t.name}`,1);
  if(r.some(p=>p.no==+v.no))return toast('That jersey number is taken on this team',1);
  await save('players',{id:uid(),team:v.team,name:v.name.trim(),no:+v.no,pos:v.pos||''},'Added player '+v.name.trim());
  if(confirm('Added '+v.name.trim()+' to '+t.name+'. Add another player to this team?'))X.addPlayer(v.team);
};
X.ply=X.addPlayer;

X.editP=async id=>{
  const p=D.players.find(x=>x.id===id);if(!p||!U)return;
  const t=D.teams.find(x=>x.id===p.team);if(!t)return;
  const mates=D.teams.filter(x=>x.league===t.league);
  const v=await playerDialog({title:'Edit player',team:p.team,p,teams:mates});
  if(!v)return;
  if(!v.name.trim()||v.no==='')return toast('Name and jersey number are required',1);
  if(sportOfTeam(v.team)==='volleyball'&&!v.pos)return toast('Select a volleyball player position.',1);
  const others=D.players.filter(x=>x.team===v.team&&x.id!==p.id);
  if(others.some(x=>x.no==+v.no))return toast('That jersey number is taken on that team',1);
  const lim=(lg(t.league).rules||{}).roster||20;
  if(v.team!==p.team&&others.length>=lim)return toast(`Roster limit (${lim}) reached for that team`,1);
  await save('players',{...p,name:v.name.trim(),no:+v.no,pos:v.pos||'',team:v.team},'Edited player '+v.name.trim());
};

X.bulkP=function(tid){
  if(!D.teams.length)return toast('Register a team first, then add players.',1);
  const d=document.getElementById('dlg');
  const pick=tid||((LID&&D.teams.find(t=>t.league===LID))||D.teams[0]).id;
  const hint=id=>sportOfTeam(id)==='volleyball'
    ?'Positions: '+VB_POS.join(', ')+'. Short forms OH, OPP, S, MB, L and SS also work. Leave it blank if unknown.'
    :'Position is optional.';
  d.innerHTML=`<form method="dialog"><h3>Paste a list of players</h3>
  <label>Team<select name="team">${D.teams.map(t=>`<option value="${t.id}"${t.id===pick?' selected':''}>${esc(t.name)} (${esc(lg(t.league).name)})</option>`).join('')}</select></label>
  <label>One player per line: number, name, position (optional)<textarea name="list" rows="9" placeholder="4, Juan Dela Cruz, Setter&#10;7, Maria Santos, Libero"></textarea></label>
  <p class="mut" id="bulkhint">${esc(hint(pick))}</p>
  <div class="row"><button class="btn" value="ok">Add players</button><button class="btn ghost dk" value="x" formnovalidate>Cancel</button></div></form>`;
  const f=d.querySelector('form');
  f.elements.team.addEventListener('change',()=>{d.querySelector('#bulkhint').textContent=hint(f.elements.team.value)});
  d.returnValue='';
  d.onclose=async()=>{
    if(d.returnValue!=='ok')return;
    const fd=new FormData(f),team=fd.get('team'),t=D.teams.find(x=>x.id===team);if(!t)return;
    const vb=sportOfTeam(team)==='volleyball',lim=(lg(t.league).rules||{}).roster||20;
    let count=D.players.filter(p=>p.team===team).length,added=0,skipped=0,noPos=0;
    const nos=new Set(D.players.filter(p=>p.team===team).map(p=>+p.no));
    for(const raw of String(fd.get('list')||'').split('\n')){
      const line=raw.trim();if(!line)continue;
      const parts=line.split(',').map(s=>s.trim()),no=parseInt(parts[0],10),name=parts[1]||'';
      if(!(no>=0)||!name||nos.has(no)||count>=lim){skipped++;continue}
      let pos=parts.slice(2).join(', ');
      if(vb){const c=canonVb(pos);if(pos&&!c)noPos++;pos=c}
      await DB.put('players',{id:uid(),team,name,no,pos});
      nos.add(no);count++;added++;
    }
    if(added)await DB.put('audit',{id:uid(),at:Date.now(),by:U.name,act:`Added ${added} players to ${t.name}`});
    await load();render();
    let msg=added+' player(s) added';
    if(skipped)msg+=`, ${skipped} line(s) skipped (missing number or name, duplicate jersey, or roster full)`;
    if(noPos)msg+=`, ${noPos} position(s) not recognised and left blank`;
    toast(msg,!added&&skipped?1:0);
  };
  d.showModal();
};
})();
