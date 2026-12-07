/* account.js - header actions (notification bell + profile menu), sidebar organisation,
   logout confirmation, dark mode, notifications, profile, settings, change password,
   help & support. Load LAST (after matches.js and players.js). */
(function(){
const APP_VERSION='2.0.0';
const $id=id=>document.getElementById(id);
const enc=encodeURIComponent;
const fmtDT=t=>new Date(t).toLocaleString([],{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});
const fmtT=at=>new Date(at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase()||'?';
const roleName=()=>adm()?'Administrator':'Committee Member';
const emailOf=()=>(U&&(U.email||U.username))||'';

/* ---------- generic confirmation dialog ---------- */
const ICON_OUT='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>';
/* Centered layout: icon, title, message, then the main button on top and Cancel underneath. */
function confirmBox(o){
  return new Promise(res=>{
    const d=$id('dlg');
    d.innerHTML=`<form method="dialog" class="cfm">${o.icon?`<div class="cfm-ic${o.danger?' bad':''}">${o.icon}</div>`:''}<h3>${esc(o.title)}</h3><p>${esc(o.message)}</p><button class="btn cfm-b${o.danger?' danger':''}" value="ok">${esc(o.ok||'OK')}</button><button class="btn ghost dk cfm-b" value="x" formnovalidate${o.danger?' autofocus':''}>${esc(o.cancel||'Cancel')}</button></form>`;
    d.returnValue='';
    d.onclose=()=>res(d.returnValue==='ok');
    d.showModal();
  });
}
window.exConfirm=confirmBox;

/* ---------- theme (light / dark / device) ---------- */
const THEME_KEY='slm_theme_pref';
const themePref=()=>localStorage.getItem(THEME_KEY)||(localStorage.getItem('slm_theme')==='dark'?'dark':'light');
const sysDark=()=>!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);
const isDark=()=>document.documentElement.dataset.theme==='dark';
function applyTheme(pref){
  const dark=pref==='dark'||(pref==='system'&&sysDark());
  document.documentElement.dataset.theme=dark?'dark':'';
  try{localStorage.setItem('slm_theme',dark?'dark':'')}catch(e){}
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',dark?'#0b1426':'#0F1E3A');
}
function setTheme(pref){try{localStorage.setItem(THEME_KEY,pref)}catch(e){}applyTheme(pref)}
applyTheme(themePref());
try{const mq=matchMedia('(prefers-color-scheme: dark)');if(mq.addEventListener)mq.addEventListener('change',()=>{if(themePref()==='system'){applyTheme('system');if(U)render()}})}catch(e){}
X.setDark=on=>{setTheme(on?'dark':'light');render()};
X.setSystem=on=>{setTheme(on?'system':(isDark()?'dark':'light'));render()};
X.toggleDark=()=>{setTheme(isDark()?'light':'dark');render()};

/* ---------- notifications ---------- */
const NC={
  match_new:{label:'New Match Scheduled',icon:'📅'},
  reminder:{label:'Upcoming Match Reminder',icon:'⏰'},
  match_update:{label:'Match Schedule Updated',icon:'🔄'},
  match_result:{label:'Match Result Posted',icon:'🏆'},
  team:{label:'Team Registration',icon:'👥'},
  player:{label:'Player Registration',icon:'🏃'},
  announcement:{label:'League Announcements',icon:'📣'},
  system:{label:'System Updates',icon:'⚙️'}
};
const DEFPREF=Object.fromEntries(Object.keys(NC).map(k=>[k,true]));
function classify(a){
  a=String(a||'');
  if(/^Scheduled /.test(a)||/^Generated /.test(a))return 'match_new';
  if(/^(Rescheduled|Updated match|Postponed|Cancelled|Reset status|Published schedule|Reopened result)/.test(a))return 'match_update';
  if(/^(Finalized|Forfeit)/.test(a))return 'match_result';
  if(/^Registered team/.test(a))return 'team';
  if(/^(Added player|Added \d+ players|Edited player|Removed player)/.test(a))return 'player';
  if(/^(Announcement|Published league|Created league)/.test(a))return 'announcement';
  return null;
}
/* Attach a link to the related record when the app writes an activity entry.
   The activity log is the existing "audit" store, so entries sync like every other record. */
let LASTPUT=null;
const _put=DB.put;
DB.put=function(store,obj){
  try{
    if(store!=='audit'){LASTPUT={store,id:obj&&obj.id,t:Date.now()}}
    else if(obj&&obj.act&&!obj.ref){
      const k=classify(obj.act);
      const want={match_new:'matches',match_update:'matches',match_result:'matches',team:'teams',player:'players',announcement:'announcements'}[k];
      const noRef=/^(Generated|Published schedule|Published league|Created league|Added \d+ players)/.test(obj.act);
      if(want&&!noRef&&LASTPUT&&LASTPUT.store===want&&Date.now()-LASTPUT.t<2000)obj.ref={type:want,id:LASTPUT.id};
    }
  }catch(e){}
  return _put.apply(this,arguments);
};
const NKEY=()=>'slm_notif_'+((U&&U.id)||'x');
function nstate(){try{return JSON.parse(localStorage.getItem(NKEY())||'{}')}catch(e){return {}}}
function nsave(s){try{localStorage.setItem(NKEY(),JSON.stringify(s))}catch(e){}}
const prefsOf=st=>Object.assign({},DEFPREF,st.prefs||{});
function sysEntry(){
  const key='slm_sys_seen_'+APP_VERSION;
  let t=+localStorage.getItem(key);
  if(!t){t=Date.now();try{localStorage.setItem(key,String(t))}catch(e){}}
  return {id:'s:'+APP_VERSION,kind:'system',at:t,text:`Sports Liga Manager was updated to version ${APP_VERSION}: Matches pages, notifications, profile, settings, dark mode and help are now available.`,ref:null};
}
function isRead(n,st){
  if(st.read&&Object.prototype.hasOwnProperty.call(st.read,n.id))return st.read[n.id]===1;
  if(n.id[0]==='a'&&st.allAt&&n.at<=st.allAt)return true;
  if(n.id[0]==='a'&&n.by&&U&&n.by===U.name)return true;
  return false;
}
function notifications(all){
  if(!U||!D.matches)return [];
  const st=nstate(),pr=prefsOf(st),out=[],now=Date.now();
  (D.audit||[]).forEach(a=>{const k=classify(a.act);if(k)out.push({id:'a:'+a.id,kind:k,at:a.at||0,text:a.act,by:a.by,ref:a.ref||null})});
  (D.matches||[]).forEach(m=>{
    if(m.status!=='upcoming'||!m.a||!m.b)return;
    const t=new Date(m.at).getTime();
    if(isNaN(t)||t<now||t-now>864e5)return;
    out.push({id:'r:'+m.id+':'+m.at,kind:'reminder',at:t,text:`${nm(m.a)} vs ${nm(m.b)} starts at ${fmtT(m.at)}${m.court?' at '+m.court:''}.`,ref:{type:'matches',id:m.id}});
  });
  out.push(sysEntry());
  return out.filter(n=>all||pr[n.kind]!==false).sort((a,b)=>b.at-a.at).slice(0,200).map(n=>({...n,read:isRead(n,st)}));
}
const unreadCount=()=>notifications().filter(n=>!n.read).length;
function markRead(id,val){const st=nstate();st.read=st.read||{};st.read[id]=val?1:0;nsave(st)}
X.nOpen=async eid=>{
  const id=decodeURIComponent(eid),n=notifications(true).find(x=>x.id===id);
  markRead(id,true);closePops();
  if(!n)return render();
  const r=n.ref;
  if(r&&r.type==='matches'){if(mt(r.id))return X.open(r.id);toast('That match no longer exists.',1);return X.nav('mAll')}
  if(r&&r.type==='teams'||r&&r.type==='players')return X.nav('teams');
  if(r&&r.type==='announcements')return X.nav('news');
  if(n.kind==='match_new'||n.kind==='match_update')return X.nav('mUp');
  if(n.kind==='match_result')return X.nav('mDone');
  if(n.kind==='team'||n.kind==='player')return X.nav('teams');
  if(n.kind==='announcement')return X.nav('news');
  if(n.kind==='system')return X.help('about');
  render();
};
X.nToggle=eid=>{const id=decodeURIComponent(eid),n=notifications(true).find(x=>x.id===id);markRead(id,!!(n&&!n.read));render()};
X.nReadAll=()=>{
  const st=nstate();st.read=st.read||{};
  notifications(true).forEach(n=>{st.read[n.id]=1});st.allAt=Date.now();nsave(st);render();
};
X.nPref=(k,on)=>{const st=nstate();st.prefs=Object.assign({},DEFPREF,st.prefs||{});st.prefs[k]=!!on;nsave(st);render()};
X.nRefresh=async()=>{try{await load();toast('Notifications refreshed.')}catch(e){toast('Could not refresh: '+e.message,1)}render()};
let NF='all';
X.nf=k=>{NF=k;render()};
function dayLbl(t){
  const d=new Date(t),n=new Date(),y=new Date(Date.now()-864e5),same=(a,b)=>a.toDateString()===b.toDateString();
  if(d>n&&!same(d,n))return 'Upcoming';
  return same(d,n)?'Today':same(d,y)?'Yesterday':d.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'});
}
function nItem(n,compact){
  const c=NC[n.kind],id=enc(n.id);
  return `<div class="ex-n ${n.read?'':'unread'}"><span class="ex-nic">${c.icon}</span><div class="ex-nb" onclick="X.nOpen('${id}')"><b>${n.read?'':'<span class="ex-dot"></span>'}${c.label}</b><p>${esc(n.text)}</p><small>${n.kind==='reminder'?'Match time: ':''}${fmtDT(n.at)}${n.by?' · by '+esc(n.by):''}</small></div>${compact?'':`<div class="ex-na"><button class="btn ghost dk sm" onclick="X.nOpen('${id}')">Open</button><button class="btn ghost dk sm" onclick="X.nToggle('${id}')">${n.read?'Mark as unread':'Mark as read'}</button></div>`}</div>`;
}
VIEWS.notifications=function(){
  const all=notifications(),un=all.filter(n=>!n.read).length;
  const list=all.filter(n=>NF==='all'||(NF==='unread'?!n.read:n.kind===NF));
  const groups=[];
  list.forEach(n=>{const l=dayLbl(n.at);let g=groups.find(x=>x.l===l);if(!g){g={l,items:[]};groups.push(g)}g.items.push(n)});
  const chips=[['all','All'],['unread','Unread ('+un+')']].concat(Object.keys(NC).map(k=>[k,NC[k].label]));
  return `<div class="ex-page"><div class="ex-phead"><div><h2>Notifications</h2><p class="mut">${un?un+' unread':'You are all caught up'}. Built from activity in your workspace; it refreshes when the app loads, saves or syncs.</p></div>
  <div class="row"><button class="btn ghost dk" onclick="X.nRefresh()">Refresh</button><button class="btn" onclick="X.nReadAll()" ${un?'':'disabled'}>Mark all as read</button><button class="btn ghost dk" onclick="X.go('notifprefs')">Preferences</button></div></div>
  <div class="ex-chips">${chips.map(([k,t])=>`<button class="${NF===k?'on':''}" onclick="X.nf('${k}')">${esc(t)}</button>`).join('')}</div>
  ${groups.map(g=>`<div class="ex-day">${g.l}</div><div class="ex-list">${g.items.map(n=>nItem(n,false)).join('')}</div>`).join('')||`<div class="ex-list"><div class="ex-empty">No notifications here yet. New matches, schedule changes, results, registrations and announcements will appear as they happen.</div></div>`}</div>`;
};
VIEWS.notifprefs=function(){
  const pr=prefsOf(nstate());
  return `<div class="ex-page narrow"><button class="ex-back" onclick="X.go('settings')">‹ Settings</button><h2>Notification Preferences</h2>
  <p class="mut">Choose which in-app notifications you see. Email notifications are not available yet.</p>
  <div class="ex-list">${Object.keys(NC).map(k=>`<div class="ex-row"><span class="ex-ico">${NC[k].icon}</span><span class="ex-txt"><b>${NC[k].label}</b></span><label class="ex-sw"><input type="checkbox" ${pr[k]!==false?'checked':''} onchange="X.nPref('${k}',this.checked)"><span></span></label></div>`).join('')}</div>
  <p class="mut" style="margin-top:12px">These preferences are saved on this device for your account.</p></div>`;
};

/* ---------- avatar, profile ---------- */
const AVK=()=>'slm_avatar_'+((U&&U.id)||'x');
const avatarImg=()=>{try{const v=localStorage.getItem(AVK());return v&&/^data:image\//.test(v)?v:''}catch(e){return ''}};
const avatarHTML=s=>{const i=avatarImg();return `<span class="ex-av" style="--s:${s}px">${i?`<img src="${i}" alt="">`:esc(initials(U&&U.name))}</span>`};
let WSN=null,WSU=null;
async function wsLoad(){
  if(!U||WSU===U.id)return;
  WSU=U.id;WSN=null;
  try{
    if(Auth.demo||!U.workspace_id||!Auth.client){WSN='';return}
    const {data}=await Auth.client.from('workspaces').select('name').eq('id',U.workspace_id).maybeSingle();
    WSN=(data&&data.name)||'';
  }catch(e){WSN=''}
  if(['profile','settings','help'].includes(V))render();
}
const wsText=()=>!U||!U.workspace_id?'Not assigned':(WSN||'Workspace '+String(U.workspace_id).slice(0,8));
VIEWS.profile=function(){
  wsLoad();
  const photo=!!avatarImg();
  return `<div class="ex-page"><button class="ex-back" onclick="X.go('settings')">‹ Settings</button>
  <div class="ex-prof">${avatarHTML(84)}<div style="flex:1;min-width:200px"><h3>${esc(U.name)}</h3><small>${esc(emailOf())}</small><div style="margin-top:6px"><span class="ex-chip">${roleName()}</span></div></div>
  <div class="ex-acts"><button class="btn" onclick="X.editProfile()">Edit profile</button><label class="btn ghost dk" style="margin:0;cursor:pointer">Change photo<input type="file" accept="image/*" hidden onchange="X.photo(this.files[0])"></label>${photo?`<button class="btn ghost dk" onclick="X.rmPhoto()">Remove photo</button>`:''}</div></div>
  <div class="ex-info"><div><small>Full name</small><b>${esc(U.name)}</b></div><div><small>Email address</small><b>${esc(emailOf())}</b></div><div><small>Account role</small><b>${roleName()}</b></div><div><small>Workspace</small><b>${esc(wsText())}</b></div></div>
  <div class="ex-sec">ACCOUNT</div><div class="ex-list">
   <button class="ex-row" onclick="X.go('password')"><span class="ex-ico">🔒</span><span class="ex-txt"><b>Change Password</b><small>Update your sign-in password</small></span><span class="ex-chev">›</span></button>
   <button class="ex-row" onclick="X.go('notifprefs')"><span class="ex-ico">🔔</span><span class="ex-txt"><b>Notification Preferences</b><small>Choose which alerts you see</small></span><span class="ex-chev">›</span></button>
   <button class="ex-row" onclick="X.go('settings')"><span class="ex-ico">⚙️</span><span class="ex-txt"><b>Account Settings</b><small>Appearance, help and system information</small></span><span class="ex-chev">›</span></button></div>
  <p class="mut" style="margin-top:12px">Your role and workspace are set by your administrator and cannot be changed here. Your profile photo is stored on this device only.</p></div>`;
};
X.editProfile=async()=>{
  const v=await ask('Edit profile',[{k:'name',l:'Full name',v:U.name}]);
  if(!v)return;
  const name=v.name.trim();
  if(name.length<2)return toast('Enter your full name.',1);
  if(name===U.name)return;
  try{
    if(!Auth.demo&&Auth.client){
      const {data,error}=await Auth.client.from('profiles').update({display_name:name}).eq('id',U.id).select('id');
      if(error)throw error;
      if(!data||!data.length)throw new Error('Your profile could not be updated. Ask your administrator to run the profile SQL migration included with this update.');
      try{await Auth.client.auth.updateUser({data:{display_name:name}})}catch(e){}
    }
    U.name=name;
    try{sessionStorage.setItem('slm_u',JSON.stringify(U));localStorage.setItem('slm_profile_cache_'+U.id,JSON.stringify(U))}catch(e){}
    toast('Profile updated.');render();
  }catch(e){toast(e.message||'Could not update the profile.',1)}
};
X.photo=file=>{
  if(!file||!U)return;
  if(!/^image\//.test(file.type))return toast('Choose an image file.',1);
  const fr=new FileReader();
  fr.onload=()=>{
    const img=new Image();
    img.onload=()=>{
      const s=192,c=document.createElement('canvas');c.width=c.height=s;
      const m=Math.min(img.width,img.height);
      c.getContext('2d').drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,s,s);
      try{localStorage.setItem(AVK(),c.toDataURL('image/jpeg',.85));toast('Profile photo updated on this device.');render()}
      catch(e){toast('Could not save the photo.',1)}
    };
    img.onerror=()=>toast('That image could not be read.',1);
    img.src=fr.result;
  };
  fr.readAsDataURL(file);
};
X.rmPhoto=()=>{try{localStorage.removeItem(AVK())}catch(e){}render()};

/* ---------- change password ---------- */
const pwField=(id,label,ac)=>`<label>${label}<span class="ex-pw"><input id="${id}" type="password" autocomplete="${ac}"><button type="button" onclick="X.eye('${id}',this)">Show</button></span></label>`;
X.eye=(id,b)=>{const i=$id(id),show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show'};
VIEWS.password=function(){
  return `<div class="ex-page narrow"><button class="ex-back" onclick="X.go('settings')">‹ Settings</button><h2>Change Password</h2>
  <p class="mut">Enter your current password, then choose a new one.</p>
  <form class="card ex-form" onsubmit="X.pwSave(event)" oninput="X.pwHint()" novalidate>
  <input type="text" value="${esc(emailOf())}" autocomplete="username" style="display:none" tabindex="-1" aria-hidden="true">
  ${pwField('cp-cur','Current Password','current-password')}${pwField('cp-new','New Password','new-password')}${pwField('cp-con','Confirm New Password','new-password')}
  <ul class="ex-rules" id="cp-rules"><li id="r1">At least 8 characters</li><li id="r2">Different from your current password</li><li id="r3">New password and confirmation match</li></ul>
  <p id="cp-msg" class="errt" role="alert"></p>
  <div class="row"><button class="btn" id="cp-save">Save Changes</button><button type="button" class="btn ghost dk" onclick="X.go('settings')">Cancel</button></div></form></div>`;
};
X.pwHint=()=>{
  const c=$id('cp-cur'),n=$id('cp-new'),f=$id('cp-con');if(!c||!n||!f)return;
  const set=(id,ok)=>{const e=$id(id);if(e)e.className=ok?'ok':''};
  set('r1',n.value.length>=8);set('r2',!!n.value&&n.value!==c.value);set('r3',!!f.value&&f.value===n.value);
};
X.pwSave=async e=>{
  e.preventDefault();
  const cur=$id('cp-cur').value,nw=$id('cp-new').value,con=$id('cp-con').value,msg=$id('cp-msg');
  msg.className='errt';msg.textContent='';
  if(Auth.demo||!Auth.client){msg.textContent='Password changes are not available in demo mode.';return}
  if(!cur){msg.textContent='Enter your current password.';return}
  if(nw.length<8){msg.textContent='The new password must be at least 8 characters.';return}
  if(nw===cur){msg.textContent='The new password must be different from your current password.';return}
  if(nw!==con){msg.textContent='The new password and confirmation do not match.';return}
  const ok=await confirmBox({title:'Save new password?',message:'Your password will be changed. Use the new password the next time you log in.',cancel:'Cancel',ok:'Yes, Save Password'});
  if(!ok)return;
  const btn=$id('cp-save');if(btn)btn.disabled=true;
  try{
    const {error:e1}=await Auth.client.auth.signInWithPassword({email:emailOf(),password:cur});
    if(e1)throw new Error(/invalid/i.test(e1.message)?'Your current password is incorrect.':e1.message);
    const {error:e2}=await Auth.client.auth.updateUser({password:nw});
    if(e2)throw e2;
    toast('Password updated.');X.go('settings');
  }catch(err){
    const m2=$id('cp-msg');if(m2){m2.className='errt';m2.textContent=err.message||'Could not change the password.'}
    const b2=$id('cp-save');if(b2)b2.disabled=false;
  }
};

/* ---------- settings ---------- */
const row=(icon,title,sub,act)=>`<button class="ex-row" onclick="${act}"><span class="ex-ico">${icon}</span><span class="ex-txt"><b>${title}</b><small>${sub}</small></span><span class="ex-chev">›</span></button>`;
const swRow=(icon,title,sub,on,fn,dis)=>`<div class="ex-row"><span class="ex-ico">${icon}</span><span class="ex-txt"><b>${title}</b><small>${sub}</small></span><label class="ex-sw"><input type="checkbox" ${on?'checked':''} ${dis?'disabled':''} onchange="${fn}(this.checked)" aria-label="${esc(title)}"><span></span></label></div>`;
X.help=t=>{HT=t||'faq';X.go('help')};
VIEWS.settings=function(){
  wsLoad();
  const pref=themePref(),sys=pref==='system',contact=CFG.supportEmail||CFG.supportPhone||'Not set yet';
  return `<div class="ex-page"><h2>Settings</h2><p class="mut">Manage your account, appearance and get help.</p>
  <div class="ex-sec">ACCOUNT</div><div class="ex-list">
   ${row('👤','Profile',esc(U.name)+' · '+roleName(),"X.go('profile')")}
   ${row('🔒','Change Password','Update your sign-in password',"X.go('password')")}
   ${row('🔔','Email / Notification Preferences','Choose which in-app alerts you see',"X.go('notifprefs')")}</div>
  <div class="ex-sec">PREFERENCES</div><div class="ex-list">
   ${swRow('🌙','Dark Mode','Use a dark navy theme',isDark(),'X.setDark',sys)}
   ${swRow('🖥️','Use device theme','Follow your phone or computer setting',sys,'X.setSystem',false)}</div>
  <div class="ex-sec">APP</div><div class="ex-list">
   ${typeof X.install==='function'?row('📲','Install app','Add Sports Liga Manager to your home screen',"X.install()"):''}
   ${typeof X.copy==='function'?row('🔗','Copy app link','Share the link with your committee',"X.copy('app')"):''}
   ${row('🔄','Refresh data','Reload leagues, matches and notifications',"X.nRefresh()")}</div>
  <div class="ex-sec">ABOUT</div><div class="ex-list">
   ${row('❓','Help &amp; Support','FAQs, system guide and contact',"X.help('faq')")}
   ${row('💬','FAQs','Answers to common questions',"X.help('faq')")}
   ${row('☎️','Contact Information',esc(contact),"X.help('contact')")}
   ${row('ℹ️','System Information','Version '+APP_VERSION+' · connection and device details',"X.help('sysinfo')")}
   ${row('🐞','Report a Problem','Tell your administrator what went wrong',"X.help('report')")}</div>
  ${adm()?`<div class="ex-sec">SYSTEM (ADMINISTRATOR)</div><div class="ex-list">${row('🏷️','System details','Name: '+esc(CFG.name)+' · Printout line: '+esc(CFG.org||'none')+' · Support: '+esc(contact),"X.cfg()")}${VIEWS.accounts?row('👥','Accounts','See who has signed up and change roles',"X.go('accounts')"):''}</div>`:''}
  <p class="mut" style="margin-top:14px">Sync: ${navigator.onLine?'Online':'Offline'}. ${DB.cloudEnabled?'Cloud workspace connected; offline changes queue for sync.':'Local mode: data is stored on this device only.'}</p></div>`;
};
X.cfg=async()=>{
  const v=await ask('System details',[{k:'name',l:'System name',v:CFG.name},{k:'org',l:'Organizer line for printouts',v:CFG.org},{k:'supportEmail',l:'Support email',t:'email',v:CFG.supportEmail||''},{k:'supportPhone',l:'Support phone',v:CFG.supportPhone||''}]);
  if(!v)return;
  if(!v.name.trim())return toast('System name is required',1);
  Object.assign(CFG,{name:v.name.trim(),org:v.org,supportEmail:v.supportEmail.trim(),supportPhone:v.supportPhone.trim()});
  try{localStorage.setItem('slm_cfg',JSON.stringify(CFG))}catch(e){}
  render();
};

/* ---------- help & support ---------- */
let HT='faq';
const ERRS=[];
addEventListener('error',e=>{ERRS.push((e.message||'error')+' @'+String(e.filename||'').split('/').pop()+':'+(e.lineno||''));if(ERRS.length>5)ERRS.shift()});
addEventListener('unhandledrejection',e=>{ERRS.push('Promise: '+((e.reason&&e.reason.message)||e.reason));if(ERRS.length>5)ERRS.shift()});
const FAQS=[
 ['How do I create a league?','From the Dashboard choose Create a league. Pick the sport, fill in the league details, list your teams, set game dates and rules, then publish. Publishing creates the teams and a draft schedule.'],
 ['How do I add or edit players?','Open Sports, League tools, Teams & Players (or a league\'s Players tab) and choose Add player. For volleyball teams you can pick a Player Position from a dropdown; it is optional. Use edit or remove next to any player at any time.'],
 ['How do I score a match?','Open Sports, Matches, Upcoming (or Ongoing) and choose Start scoring. Tap +1 for the team that scored (basketball also has +2 and +3). Use Undo last point to fix a mistake and Finish match when it is over.'],
 ['How do I postpone, cancel or record a forfeit?','On any match choose Status, then Postpone, Cancel match or a forfeit. A postponed match returns to Upcoming when you set a new date with Edit.'],
 ['Where can I see results and download them?','Sports, Matches, Completed lists every finished match with its final score and winner. Use PDF or Word to download a match report.'],
 ['How are standings calculated?','Standings use the points for a win and a loss from the league rules, then wins and point difference. Only finished matches count. You can correct a row with the edit button on the Standings tab.'],
 ['Does the app work offline?','Yes. Changes are saved on your device first and sync to the cloud when you are back online.'],
 ['How do I install the app on my phone?','Open Settings and choose Install app. On an iPhone use Safari, tap Share, then Add to Home Screen.'],
 ['I forgot my password.','On the login page choose Forgot password, enter your email and open the reset link we send you. If the link has expired, request a new one.'],
 ['Who can see my league data?','Everyone who signs in to your workspace sees the same leagues, teams and matches. Only signed-in users can read or change them.']
];
const GUIDE=[
 ['1. Sign in','Create an account or log in with your email. Verify your email once, then log in.'],
 ['2. Create a league','Dashboard, Create a league. The setup wizard covers sport, details, teams, schedule, rules and committee. Review and publish.'],
 ['3. Register teams and players','Sports, League tools, Teams & Players. Add players one at a time or paste a list. Edit or remove a player whenever you need to.'],
 ['4. Schedule matches','Sports, Matches, All Matches. Create a match, generate draft fixtures, then Publish schedule. Use Edit to move a match.'],
 ['5. Score matches','Sports, Matches, Upcoming. Start scoring, record points, then Finish match. Ongoing matches are listed under Sports, Matches, Ongoing.'],
 ['6. Standings and brackets','Open a league to see Standings and Brackets. Standings update when a match is finished.'],
 ['7. Reports and downloads','Completed matches can be downloaded as PDF or Word. Reports shows league summaries.'],
 ['8. Notifications','The bell shows new matches, schedule changes, results, registrations and announcements. Set what you see in Settings.']
];
function sysRows(){
  return [['App version',APP_VERSION],['Signed in as',emailOf()||'-'],['Role',roleName()],['Workspace',wsText()],
   ['Connection',navigator.onLine?'Online':'Offline'],['Data storage',DB.cloudEnabled?'Cloud connected with local-first storage':'Local storage on this device'],
   ['Installed app',(matchMedia('(display-mode: standalone)').matches||navigator.standalone)?'Yes':'No (running in the browser)'],
   ['Theme',({light:'Light',dark:'Dark',system:'Device ('+(isDark()?'dark':'light')+')'})[themePref()]],
   ['Browser',navigator.userAgent],['Screen',screen.width+' x '+screen.height]];
}
function diagText(){
  return sysRows().map(r=>r[0]+': '+r[1]).concat(['Page: '+V,'Time: '+new Date().toString(),'Recent errors: '+(ERRS.length?ERRS.join(' | '):'none')]).join('\n');
}
X.ht=t=>{HT=t;render()};
VIEWS.help=function(){
  wsLoad();
  const tabs=[['faq','FAQs'],['guide','System Guide'],['contact','Contact Support'],['report','Report a Problem'],['sysinfo','System Information'],['about','About']];
  let body='';
  if(HT==='faq')body=FAQS.map(f=>`<details class="ex-faq"><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('');
  else if(HT==='guide')body=`<div class="ex-guide">${GUIDE.map(g=>`<div><h4>${esc(g[0])}</h4><p>${esc(g[1])}</p></div>`).join('')}</div>`;
  else if(HT==='contact'){
    const em=CFG.supportEmail,ph=CFG.supportPhone;
    body=`<div class="card"><h3 style="margin-top:0">Contact Support</h3>${em||ph?`<dl class="ex-kv" style="border:0;padding:0">${em?`<dt>Email</dt><dd><a href="mailto:${esc(em)}">${esc(em)}</a></dd>`:''}${ph?`<dt>Phone</dt><dd>${esc(ph)}</dd>`:''}</dl>`:`<p>No support contact has been added yet. Ask your system administrator for help${adm()?', or add one now.':'.'}</p>`}
    ${adm()?`<button class="btn" onclick="X.cfg()">${em||ph?'Edit':'Add'} support contact</button>`:''}<p class="mut" style="margin-bottom:0">You can also use Report a Problem to send details of an issue.</p></div>`;
  }
  else if(HT==='report')body=`<form class="card ex-form" onsubmit="return false"><h3 style="margin-top:0">Report a Problem</h3><label>What kind of problem is it?<select id="rp-type"><option>Something is not working</option><option>Wrong or missing data</option><option>Login or account</option><option>Suggestion</option><option>Other</option></select></label>
    <label>Describe what happened<textarea id="rp-desc" placeholder="What did you do, what did you expect, and what happened instead?"></textarea></label>
    <label style="font-weight:400"><input type="checkbox" id="rp-diag" checked> Include technical details (version, browser, recent errors)</label>
    <div class="row"><button class="btn" onclick="X.rpMail()">Send by email</button><button class="btn ghost dk" onclick="X.rpCopy()">Copy report</button></div>
    <p class="mut">${CFG.supportEmail?'The email opens in your mail app, addressed to '+esc(CFG.supportEmail)+'.':'No support email is set yet, so use Copy report and send it to your administrator.'}</p></form>`;
  else if(HT==='sysinfo')body=`<dl class="ex-kv">${sysRows().map(r=>`<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl><div class="row" style="margin-top:12px"><button class="btn ghost dk" onclick="X.rpCopy(true)">Copy system information</button></div>`;
  else body=`<div class="card"><h3 style="margin-top:0">About Sports Liga Manager</h3><p>Sports Liga Manager helps league committees schedule matches, score games live, track standings and publish results for basketball and volleyball leagues.</p>
    <p>It works offline first: changes are saved on your device and synced to the cloud when you are online. Version ${APP_VERSION}.</p></div>`;
  return `<div class="ex-page"><button class="ex-back" onclick="X.go('settings')">‹ Settings</button><h2>Help &amp; Support</h2>
  <div class="ex-chips">${tabs.map(([k,t])=>`<button class="${HT===k?'on':''}" onclick="X.ht('${k}')">${t}</button>`).join('')}</div>${body}</div>`;
};
function reportText(sysOnly){
  if(sysOnly)return 'Sports Liga Manager system information\n'+diagText();
  const t=$id('rp-type'),d=$id('rp-desc'),g=$id('rp-diag');
  return 'Sports Liga Manager problem report\nType: '+(t?t.value:'')+'\n\n'+(d?d.value.trim():'')+(g&&g.checked?'\n\n--- Technical details ---\n'+diagText():'');
}
X.rpCopy=async sysOnly=>{
  const txt=reportText(sysOnly===true);
  try{await navigator.clipboard.writeText(txt);toast('Copied to the clipboard.')}catch(e){prompt('Copy this text:',txt)}
};
X.rpMail=()=>{
  const d=$id('rp-desc');
  if(!d||!d.value.trim())return toast('Describe the problem first.',1);
  if(!CFG.supportEmail)return toast('No support email is set. Use Copy report and send it to your administrator.',1);
  location.href='mailto:'+encodeURIComponent(CFG.supportEmail).replace('%40','@')+'?subject='+enc('Sports Liga Manager problem report')+'&body='+enc(reportText(false));
};

/* ---------- logout confirmation ---------- */
const _out=X.out;
X.out=async()=>{
  closePops();
  const ok=await confirmBox({title:'Log out?',message:'Are you sure you want to log out of Sports Liga Manager?',cancel:'Cancel',ok:'Yes, Log Out',icon:ICON_OUT});
  if(!ok)return;
  await _out();
  V='dashboard';LID=null;
  try{history.replaceState(null,'',location.pathname)}catch(e){}
  scrollTo(0,0);
};

/* ---------- sidebar (kept compact: Dashboard, Sports, Committee, Reports, Settings) ---------- */
const NAVG={m:false,t:false};
const MV=['mAll','mUp','mLive','mDone'],TV=['teams','schedule','scoring','standings','bracket','news','awards'];
const SETV=['settings','profile','password','notifprefs','help','notifications','accounts'];
X.ng=k=>{NAVG[k]=!NAVG[k];render()};
X.nav=v=>{sport='all';X.go(v)};
function buildNav(){
  const nav=$id('nav');if(!nav||!U)return;
  if(MV.includes(V))NAVG.m=true;
  if(TV.includes(V))NAVG.t=true;
  const link=(v,t,sub)=>`<a class="${sub?'sub ':''}${V===v?'on':''}" onclick="X.nav('${v}')">${t}</a>`;
  const ws=(sp,t)=>`<a class="sub ${V==='workspace'&&sport===sp?'on':''}" onclick="X.workspace('${sp}')">${t}</a>`;
  nav.innerHTML=`<div class="brand">🏆 ${esc(CFG.name)}</div><div class="usr">${esc(U.name)}<br><small>${adm()?'admin':'committee'}</small></div>
  <a class="${V==='dashboard'?'on':''}" onclick="X.go('dashboard')">▦ Dashboard</a><div class="nav-label">SPORTS</div>
  <button class="nav-toggle" onclick="X.toggleSports()">Sports <span>${SPORTS_OPEN?'▾':'▸'}</span></button>
  ${SPORTS_OPEN?`${ws('basketball','🏀 Basketball')}${ws('volleyball','🏐 Volleyball')}
  <button class="nav-toggle sub2" onclick="X.ng('m')">📅 Matches <span>${NAVG.m?'▾':'▸'}</span></button>
  ${NAVG.m?link('mAll','All Matches',1)+link('mUp','Upcoming',1)+link('mLive','Ongoing',1)+link('mDone','Completed',1):''}
  <button class="nav-toggle sub2" onclick="X.ng('t')">🧰 League tools <span>${NAVG.t?'▾':'▸'}</span></button>
  ${NAVG.t?link('teams','Teams &amp; Players',1)+link('schedule','Schedule',1)+link('scoring','Live scoring',1)+link('standings','Standings',1)+link('bracket','Brackets',1)+link('news','Announcements',1)+link('awards','Awards',1):''}`:''}
  <a class="${V==='committee'?'on':''}" onclick="X.go('committee')">♧ Committee</a><a class="${V==='reports'?'on':''}" onclick="X.go('reports')">▤ Reports</a>
  <a class="${SETV.includes(V)?'on':''}" onclick="X.go('settings')">⚙ Settings</a><a onclick="X.out()">↪ Log out</a>`;
}

/* ---------- header: bell + profile menu ---------- */
function closePops(){['ex-bpop','ex-apop'].forEach(id=>{const e=$id(id);if(e)e.hidden=true})}
X.closeP=closePops;
function bellPop(){
  const all=notifications(),un=all.filter(n=>!n.read).length;
  return `<div class="ex-pop-h"><b>Notifications${un?' ('+un+')':''}</b><button class="ex-lnk" onclick="X.nReadAll()">Mark all as read</button></div>
  <div class="ex-pop-list">${all.slice(0,6).map(n=>nItem(n,true)).join('')||'<div class="empty">No notifications yet.</div>'}</div>
  <div class="ex-pop-f"><button class="ex-lnk" onclick="X.closeP();X.go('notifications')">View all notifications</button></div>`;
}
function avPop(){
  const un=unreadCount();
  return `<div class="ex-menu-user">${avatarHTML(46)}<div><b>${esc(U.name)}</b><small>${esc(emailOf())}</small><br><span class="ex-chip">${roleName()}</span></div></div>
  <button class="ex-mi" onclick="X.closeP();X.go('profile')">👤 Profile</button>
  <button class="ex-mi" onclick="X.closeP();X.go('notifications')">🔔 Notifications${un?`<span class="cnt">${un}</span>`:''}</button>
  <button class="ex-mi" onclick="X.closeP();X.go('settings')">⚙️ Settings</button>
  <button class="ex-mi" onclick="X.closeP();X.help('faq')">❓ Help &amp; Support</button>
  <button class="ex-mi" onclick="X.closeP();X.toggleDark()">${isDark()?'☀️ Switch to light mode':'🌙 Switch to dark mode'}</button>
  <button class="ex-mi danger" onclick="X.out()">↪ Log out</button>`;
}
X.bell=e=>{if(e)e.stopPropagation();const p=$id('ex-bpop'),open=p.hidden;closePops();if(open){p.innerHTML=bellPop();p.hidden=false}};
X.avm=e=>{if(e)e.stopPropagation();const p=$id('ex-apop'),open=p.hidden;closePops();if(open){p.innerHTML=avPop();p.hidden=false}};
document.addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('.ex-act'))closePops()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePops()});
function decorate(){
  const top=document.querySelector('header.top');if(!top||!U)return;
  let box=$id('ex-act');
  if(!box){
    box=document.createElement('div');box.id='ex-act';box.className='ex-act';
    box.innerHTML=`<button class="ex-ic" id="ex-bell" aria-label="Notifications" onclick="X.bell(event)">🔔<span class="ex-badge" id="ex-bcount" hidden>0</span></button><div class="ex-pop" id="ex-bpop" hidden></div><span id="ex-th-slot"></span><button class="ex-avb" id="ex-avb" aria-label="Account menu" onclick="X.avm(event)"></button><div class="ex-pop" id="ex-apop" hidden></div>`;
    top.appendChild(box);
    const th=$id('th');
    if(th){$id('ex-th-slot').appendChild(th);th.className='ex-ic';th.textContent='🌓';th.title='Toggle dark mode';th.onclick=()=>X.toggleDark()}
  }
  $id('ex-avb').innerHTML=avatarHTML(38);
  updateBadge();
  const bp=$id('ex-bpop'),ap=$id('ex-apop');
  if(!bp.hidden)bp.innerHTML=bellPop();
  if(!ap.hidden)ap.innerHTML=avPop();
}
function updateBadge(){
  const b=$id('ex-bcount');if(!b||!U)return;
  const n=unreadCount();b.textContent=n>99?'99+':String(n);b.hidden=!n;
}
setInterval(()=>{try{if(U)updateBadge()}catch(e){}},60000);

/* ---------- remove the non-working print buttons, then draw ---------- */
function cleanup(){
  document.querySelectorAll('#view button[onclick="print()"]').forEach(b=>b.remove());
  document.querySelectorAll('#view .row').forEach(r=>{if(!r.children.length&&!r.textContent.trim())r.remove()});
}
const _render=render;
render=function(){
  _render();
  if(!U)return;
  try{buildNav();decorate();cleanup()}catch(e){console.error('account.js',e)}
};
try{if(U&&D.leagues&&D.matches)render()}catch(e){console.warn(e)}
})();
