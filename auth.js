// Paste your Supabase Project URL and publishable/anon key below.
// NEVER put a service_role/secret key in browser code.
window.SLM_CONFIG = window.SLM_CONFIG || {
  supabaseUrl: 'https://waypkreewooipufczkvj.supabase.co',
  supabaseKey: 'sb_publishable_0CwlLlyLNuhFrmST6ndCJg_o4GMoOk9'
};
const Auth = {
  demo: !SLM_CONFIG.supabaseUrl || !SLM_CONFIG.supabaseKey,
  client: null,
  _d: {
    admin:{pw:'admin123',role:'admin',name:'Admin'},
    scorer:{pw:'score123',role:'scorekeeper',name:'Scorekeeper'}
  },
  async init(){
    if(this.demo) return null;
    if(this.client) return this.client;
    if(!window.supabase?.createClient) throw new Error('Supabase library did not load. Check your internet connection.');
    this.client=window.supabase.createClient(SLM_CONFIG.supabaseUrl,SLM_CONFIG.supabaseKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
    DB.attach(this.client);
    return this.client;
  },
  async profileFor(user){
    const {data,error}=await this.client.from('profiles')
      .select('id,email,display_name,role,workspace_id')
      .eq('id',user.id).single();
    if(error) {
      console.error('Supabase profile error:', error);
      throw new Error(
        `Profile lookup failed: ${error.message} (Code: ${error.code})`
      );
    }
    // Database roles "committee" and "user" are treated as the app's committee/scorekeeper role.
    const appRole=(['committee','user'].includes(data.role)?'scorekeeper':data.role);
    const profile={id:user.id,user_id:user.id,email:user.email,username:user.email,
      name:user.user_metadata?.display_name||data.display_name||user.email,role:appRole,workspace_id:data.workspace_id};
    localStorage.setItem('slm_profile_cache_'+user.id,JSON.stringify(profile));
    localStorage.setItem('slm_last_profile',JSON.stringify(profile));
    return profile;
  },
  async login(email,password,requestedRole){
    if(!this.demo && !this.client) await this.init();
    if(this.demo){
      const u=(email||'').trim().toLowerCase();
      const x=this._d[u];
      if(!u||!password) throw new Error('Enter your demo username and password.');
      if(!x||x.pw!==password) throw new Error('Incorrect demo username or password.');
      if(requestedRole && x.role!==requestedRole) throw new Error('Choose the correct account role.');
      return {id:u,user_id:u,email:u,username:u,name:x.name,role:x.role,workspace_id:null};
    }
    if(!navigator.onLine) throw new Error('You are offline. Signing in needs internet. Once signed in, the app keeps working offline on this device until you log out.');
    const {data,error}=await this.client.auth.signInWithPassword({email:email.trim(),password});
    if(error){
      if((error.message||'').toLowerCase().includes('email not confirmed')){
        throw new Error('Please verify your email first. Check your inbox and spam folder.');
      }
      throw error;
    }
    try {
      const profile=await this.profileFor(data.user);
      if(requestedRole && profile.role!==requestedRole) throw new Error('This account does not have the selected role.');
      return profile;
    } catch(e) {
      await this.client.auth.signOut();
      throw e;
    }
  },
  async restore(){
    if(this.demo) return null;
    const last=()=>{try{return JSON.parse(localStorage.getItem('slm_last_profile')||'null')}catch(e){return null}};
    try{
      await this.init();
      const {data,error}=await this.client.auth.getSession();
      if(error) throw error;
      if(!data.session) return navigator.onLine?null:last();
      try{return await this.profileFor(data.session.user);}
      catch(e){
        if(!navigator.onLine){
          const cached=localStorage.getItem('slm_profile_cache_'+data.session.user.id);
          if(cached) return JSON.parse(cached);
        }
        throw e;
      }
    }catch(e){
      if(!navigator.onLine){const p=last();if(p)return p}
      throw e;
    }
  },
  async logout(){
    try{localStorage.removeItem('slm_last_profile')}catch(e){}
    if(!this.demo && this.client){
      const {data}=await this.client.auth.getUser();
      if(data?.user) localStorage.removeItem('slm_profile_cache_'+data.user.id);
      await this.client.auth.signOut();
    }
  }
};