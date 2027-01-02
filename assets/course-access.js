/* Require an authenticated Medixa account before showing course or question-bank content. */
(() => {
  'use strict';
  const root=document.documentElement;
  root.classList.add('mx-access-pending');
  const destination=location.pathname+location.search+location.hash;
  const signIn=()=>location.replace('index.html?auth=signin&next='+encodeURIComponent(destination));
  const url=window.MEDIXA_SUPABASE_URL, key=window.MEDIXA_SUPABASE_ANON_KEY;
  if(!url||!key||!window.supabase){signIn();return;}
  const client=window.supabase.createClient(url,key);
  client.auth.getSession().then(({data,error})=>{
    if(error||!data?.session){signIn();return;}
    root.classList.remove('mx-access-pending');
    document.dispatchEvent(new CustomEvent('medixa:authenticated',{detail:{user:data.session.user}}));
  }).catch(signIn);
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'||!session)signIn();
  });
})();
