/* Shared Medixa library navigation and local learning progress. */
(() => {
 if(document.querySelector('[data-medixa-global-nav]')) return;
 const nav=document.createElement('div');
 nav.dataset.medixaGlobalNav='true';
 nav.innerHTML='<a class="mx-brand" href="index.html" aria-label="Medixa home"><span class="mx-mark">m.</span><span>medixa</span></a><nav class="mx-links" aria-label="Main navigation"><a href="index.html">Library</a><a href="progress.html">Progress</a><a href="anatomy.html">Explore</a><a href="premium.html">Premium</a><button type="button" class="mx-account" id="mx-account-trigger">Sign in</button></nav>';
 const style=document.createElement('style');
 style.textContent='[data-medixa-global-nav]{position:sticky;top:0;z-index:900;display:flex;align-items:center;justify-content:space-between;gap:18px;padding:10px clamp(16px,4vw,48px);background:#173B63;color:#fff;border-bottom:3px solid #60A5FA;box-shadow:0 4px 16px #30101d18;font:600 13px Inter,system-ui,sans-serif}[data-medixa-global-nav] .mx-brand{display:flex;align-items:center;gap:9px;color:#fff;text-decoration:none;font-size:19px;letter-spacing:-.04em}[data-medixa-global-nav] .mx-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:11px;background:#fff;color:#2563EB;font-weight:900}[data-medixa-global-nav] .mx-links{display:flex;align-items:center;gap:7px}[data-medixa-global-nav] .mx-links a{padding:9px 13px;border-radius:999px;color:#fff;text-decoration:none}[data-medixa-global-nav] .mx-links a:hover,[data-medixa-global-nav] .mx-links a[aria-current=page]{background:#ffffff20}[data-medixa-global-nav] .mx-account{border:0;border-radius:999px;padding:10px 16px;background:#60A5FA;color:#173B63;font:700 12px Inter,system-ui,sans-serif;cursor:pointer}@media(max-width:600px){[data-medixa-global-nav]{align-items:flex-start;flex-direction:column;padding:10px 16px}[data-medixa-global-nav] .mx-links{width:100%;overflow-x:auto}[data-medixa-global-nav] .mx-links a{white-space:nowrap}}';
 document.head.appendChild(style);document.body.prepend(nav);
 const trigger=nav.querySelector('#mx-account-trigger');
 trigger.addEventListener('click',()=>{const homeTrigger=document.getElementById('open-account');if(homeTrigger){homeTrigger.click();return;}window.location.href='index.html?auth=signin';});
 const current=location.pathname.split('/').pop()||'index.html';
 nav.querySelectorAll('.mx-links a').forEach(a=>{if(a.getAttribute('href')===current)a.setAttribute('aria-current','page')});
})();

/* Lightweight, privacy-friendly progress tracking. Stored on this device only. */
(() => {
 const path=location.pathname.split('/').pop()||'index.html';
 if(['index.html','progress.html','premium.html','payment-return.html'].includes(path))return;
 const key='medixa_learning_progress_v1';
 const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{courses:{},quizzes:{},sessions:[],tasks:[]}}catch(e){return{courses:{},quizzes:{},sessions:[],tasks:[]}}};
 const save=d=>localStorage.setItem(key,JSON.stringify(d));
 const title=(document.querySelector('h1')?.textContent||document.title||path).trim();
 const href=path;
 const data=read();data.courses=data.courses||{};
 const course=data.courses[path]||{title,href,progress:0,visits:0,completed:false};
 course.title=title;course.href=href;course.visits=(course.visits||0)+1;course.lastSeen=new Date().toISOString();data.courses[path]=course;save(data);
 let lastProgress=-1;
 function updateProgress(){const max=document.documentElement.scrollHeight-innerHeight;const pct=max>0?Math.min(100,Math.round(scrollY/max*100)):100;if(pct>lastProgress){lastProgress=pct;const d=read(),c=d.courses[path];c.progress=Math.max(c.progress||0,pct);if(c.progress>=95)c.completed=true;save(d)}}
 addEventListener('scroll',updateProgress,{passive:true});addEventListener('load',updateProgress,{once:true});updateProgress();
 const quizSelector='.option,.opt,.qz-o,.chip.is-active';
 document.addEventListener('click',event=>{const choice=event.target.closest(quizSelector);if(!choice)return;setTimeout(()=>{const d=read();d.quizzes=d.quizzes||{};const q=d.quizzes[path]||{title:title,answered:0,correct:0};q.answered=(q.answered||0)+1;if(choice.classList.contains('correct')||choice.classList.contains('ok'))q.correct=(q.correct||0)+1;d.quizzes[path]=q;save(d)},80)});
})();
