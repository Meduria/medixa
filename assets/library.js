/* One shared navigation shell across every Medixa page. */
(() => {
 const path=location.pathname.split('/').pop()||'index.html';
 const nav=document.createElement('header');
 nav.dataset.medixaGlobalNav='true';
 const links=[['index.html','Library'],['anatomy.html','Explore'],['IMD-q-bank.html','Question banks'],['progress.html','Progress'],['premium.html','Premium']];
 nav.innerHTML='<a class="mx-brand" href="index.html" aria-label="Medixa home"><img class="mx-mark" src="assets/medixa-mark.svg" alt="" width="34" height="34"><span>medixa<span class="mx-brand-dot">.</span></span></a><nav class="mx-links" aria-label="Main navigation">'+links.map(([href,label])=>'<a href="'+href+'"'+(path===href?' aria-current="page"':'')+'>'+label+'</a>').join('')+'<button type="button" class="mx-account" id="mx-account-trigger">Account</button></nav>';
 const old=document.querySelectorAll('header.topbar,header.top,header.site-header,.topbar,.site-header');
 old.forEach(el=>{if(!el.closest('[data-medixa-global-nav]'))el.dataset.mxLegacyHeader='true'});
 document.body.prepend(nav);
 nav.querySelector('#mx-account-trigger').addEventListener('click',()=>{location.href='index.html?auth=signin'});
 const account=nav.querySelector('#mx-account-trigger');
 const supa=window.MEDIXA_SUPABASE_URL&&window.MEDIXA_SUPABASE_ANON_KEY&&window.supabase?window.supabase.createClient(window.MEDIXA_SUPABASE_URL,window.MEDIXA_SUPABASE_ANON_KEY):null;
 if(supa)supa.auth.getSession().then(({data})=>{if(data.session)account.textContent='My account'});
})();
 
/* Shared liquid selection indicator for segmented choices and filter groups. */
(() => {
 const selector='.filters button,.auth-tab,.topic-chip,.len-chip,.chip,.tab-button,[role="tab"],[role="radio"],.segmented-control button';
 const groups=new WeakMap();
 function move(target){
  const parent=target.parentElement;if(!parent)return;
  let indicator=groups.get(parent);
  if(!indicator){
   indicator=document.createElement('span');indicator.className='mx-liquid-indicator';indicator.setAttribute('aria-hidden','true');
   parent.classList.add('mx-liquid-group');parent.insertBefore(indicator,parent.firstChild);groups.set(parent,indicator);
  }
  const pr=parent.getBoundingClientRect(),r=target.getBoundingClientRect();
  indicator.style.width=r.width+'px';indicator.style.height=r.height+'px';
  indicator.style.transform='translate3d('+(r.left-pr.left+parent.scrollLeft)+'px,'+(r.top-pr.top+parent.scrollTop)+'px,0)';
  parent.querySelectorAll(selector).forEach(el=>el.classList.toggle('mx-liquid-selected',el===target));
 }
 document.addEventListener('click',event=>{
  const target=event.target.closest(selector);if(!target||target.disabled)return;
  const siblings=[...target.parentElement.querySelectorAll(selector)];
  if(siblings.length<2)return;
  move(target);
 });
 document.querySelectorAll('.filters button.active,.auth-tab.active,.topic-chip.active,.len-chip.active,.chip.is-active,[role="tab"][aria-selected="true"],[role="radio"][aria-checked="true"]').forEach(el=>move(el));
 addEventListener('resize',()=>document.querySelectorAll('.mx-liquid-group').forEach(group=>{
  const selected=group.querySelector('.mx-liquid-selected');if(selected)move(selected);
 }),{passive:true});
})();
/* Shared Medixa navigation and local learning progress. */
(() => {
 const path=location.pathname.split('/').pop()||'index.html';
 // Navigation is installed by the shared shell above.
 if(false){
  const nav=document.createElement('div');
  nav.dataset.medixaGlobalNav='true';
  nav.innerHTML='<a class="mx-brand" href="index.html" aria-label="Medixa home"><img class="mx-mark" src="assets/medixa-mark.svg" alt="" width="36" height="36"><span>medixa</span></a><nav class="mx-links" aria-label="Main navigation"><a href="index.html">Library</a><a href="progress.html">Progress</a><a href="anatomy.html">Explore</a><a href="premium.html">Premium</a><button type="button" class="mx-account" id="mx-account-trigger">Sign in</button></nav>';
  document.body.prepend(nav);
  nav.querySelector('#mx-account-trigger').addEventListener('click',()=>{location.href='index.html?auth=signin'});
  nav.querySelectorAll('.mx-links a').forEach(a=>{if(a.getAttribute('href')===path)a.setAttribute('aria-current','page')});
 }
})();

/* Lightweight, privacy-friendly progress tracking. Stored on this device only. */
(() => {
 const path=location.pathname.split('/').pop()||'index.html';
 if(['index.html','progress.html','premium.html','payment-return.html'].includes(path))return;
 const key='medixa_learning_progress_v1';
 const empty=()=>({courses:{},quizzes:{},sessions:[],tasks:[]});
 const read=()=>{try{return JSON.parse(localStorage.getItem(key))||empty()}catch(e){return empty()}};
 const save=d=>{try{localStorage.setItem(key,JSON.stringify(d))}catch(e){}};
 const title=(document.querySelector('h1')?.textContent||document.title||path).trim();
 const data=read();data.courses=data.courses||{};
 const course=data.courses[path]||{title,href:path,progress:0,visits:0,completed:false};
 course.title=title;course.href=path;course.visits=(course.visits||0)+1;course.lastSeen=new Date().toISOString();data.courses[path]=course;save(data);
 let lastProgress=-1,scrollFrame=false;
 function updateProgress(){
  scrollFrame=false;
  const max=document.documentElement.scrollHeight-innerHeight;
  const pct=max>0?Math.min(100,Math.round(scrollY/max*100)):100;
  if(pct>lastProgress){lastProgress=pct;const d=read(),c=d.courses[path];if(!c)return;c.progress=Math.max(c.progress||0,pct);if(c.progress>=95)c.completed=true;save(d)}
 }
 addEventListener('scroll',()=>{if(!scrollFrame){scrollFrame=true;requestAnimationFrame(updateProgress)}},{passive:true});
 addEventListener('load',updateProgress,{once:true});updateProgress();
 const quizSelector='.option,.opt,.qz-o,.chip.is-active';
 document.addEventListener('click',event=>{
  const choice=event.target.closest(quizSelector);if(!choice)return;
  setTimeout(()=>{const d=read();d.quizzes=d.quizzes||{};const q=d.quizzes[path]||{title,answered:0,correct:0};q.answered=(q.answered||0)+1;if(choice.classList.contains('correct')||choice.classList.contains('ok'))q.correct=(q.correct||0)+1;d.quizzes[path]=q;save(d)},80);
 });
})();

/* Appearance preference is shared across every Medixa page. */
(() => {
 const root=document.documentElement;
 const key='medixa_theme_preference';
 let theme;
 try{theme=localStorage.getItem(key)}catch(_){}
 if(theme!=='dark'&&theme!=='light')theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
 root.dataset.theme=theme;
 const page=location.pathname.split('/').pop()||'index.html';
 if(page==='index.html')document.body.dataset.medixaPage='home';
 const host=document.querySelector('[data-medixa-global-nav] .mx-links')||
  document.querySelector('.topbar nav')||
  document.querySelector('header nav')||document.querySelector('header')||document.body;
 let button=document.getElementById('medixa-theme-toggle');
 if(!button){
  button=document.createElement('button');
  button.id='medixa-theme-toggle';button.type='button';
  button.setAttribute('role','switch');
  button.setAttribute('aria-label','Color mode');
  button.innerHTML='<span class="mx-theme-label">Bright</span><span class="mx-theme-track" aria-hidden="true"><span class="mx-theme-knob"></span></span><span class="mx-theme-label">Dark</span>';
  button.addEventListener('click',()=>{
   const next=root.dataset.theme==='dark'?'light':'dark';
   root.dataset.theme=next;
   try{localStorage.setItem(key,next)}catch(_){}
   paint();
  });
  host.append(button);
 }
 function paint(){
  const dark=root.dataset.theme==='dark';
  button.setAttribute('aria-checked',String(dark));
  button.setAttribute('aria-pressed',String(dark));
  button.title=dark?'Switch to bright mode':'Switch to dark mode';
  button.dataset.mode=dark?'dark':'bright';
  const knob=button.querySelector('.mx-theme-knob');
  if(knob)knob.style.transform=dark?'translateX(18px)':'translateX(0)';
  const bright=button.querySelector('.mx-theme-label:first-child');
  const darkLabel=button.querySelector('.mx-theme-label:last-child');
  if(bright)bright.style.opacity=dark?'.55':'1';
  if(darkLabel)darkLabel.style.opacity=dark?'1':'.55';
 }
 paint();
})();

/* Keyboard skip link and current-page feedback. */
(() => {
 const path=location.pathname.split('/').pop()||'index.html';
 const skip=document.createElement('a');
 skip.className='mx-skip-link';skip.href=path==='index.html'?'#catalog':'#main-content';skip.textContent='Skip to main content';
 document.body.insertBefore(skip,document.body.firstElementChild);
 const target=document.querySelector('main')||document.querySelector('article')||document.querySelector('.catalog');
 if(target&&!target.id)target.id='main-content';
 document.querySelectorAll('header nav a,.header-nav a,[data-medixa-global-nav] .mx-links a').forEach(a=>{
  const href=a.getAttribute('href')||'';const dest=href.split('#')[0].split('/').pop();
  if(dest&&dest===path){a.setAttribute('aria-current','page');a.classList.add('mx-current')}
 });
})();

/* Site-wide membership gate. Public marketing/auth pages remain accessible. */
(() => {
 const page=location.pathname.split('/').pop()||'index.html';
 if(['index.html','premium.html','payment-return.html'].includes(page))return;
 const url=window.MEDIXA_SUPABASE_URL||'',key=window.MEDIXA_SUPABASE_ANON_KEY||'';
 const block=message=>{document.documentElement.innerHTML='<head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Medixa Premium access</title></head><body style="font:15px Inter,Arial,sans-serif;background:#F5F7FA;color:#172334;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center"><main style="max-width:440px;background:white;border:1px solid #DCE4EE;padding:32px"><h1 style="font:500 32px Georgia,serif">Medixa Premium</h1><p>'+message+'</p><a href="premium.html" style="display:inline-block;background:#2563eb;color:white;padding:13px 20px;text-decoration:none">View membership</a><p><a href="index.html?auth=signin">Sign in or create account</a></p></main></body>'};
 if(!url||!key||!window.supabase){block('Membership access is not configured yet.');return}
 const client=window.supabase.createClient(url,key);
 client.auth.getSession().then(async({data:{session}})=>{
  if(!session){block('Sign in to use Medixa. New accounts receive a three-day Premium trial.');return}
  try{const r=await fetch('/api/access',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'}),d=await r.json();if(!r.ok||!d.access){block('Your trial has ended or your subscription is not active. Medixa Premium is EGP 49 per month.');return}document.documentElement.dataset.medixaAccess=d.status}
  catch(_){block('We could not verify your membership. Please try again.')}
 });
})();
