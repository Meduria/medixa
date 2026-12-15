/* Shared Medixa library navigation: consistent wayfinding without altering page content. */
(() => {
 if(document.querySelector('[data-medixa-global-nav]')) return;
 const nav=document.createElement('div');
 nav.dataset.medixaGlobalNav='true';
 nav.innerHTML='<a class="mx-brand" href="index.html" aria-label="Medixa home"><span class="mx-mark">m.</span><span>medixa</span></a><nav class="mx-links" aria-label="Main navigation"><a href="index.html">Library</a><a href="anatomy.html">Explore</a><a href="premium.html">Premium</a><button type="button" class="mx-account" id="mx-account-trigger">Sign in</button></nav>';
 const style=document.createElement('style');
 style.textContent='[data-medixa-global-nav]{position:sticky;top:0;z-index:900;display:flex;align-items:center;justify-content:space-between;gap:18px;padding:10px clamp(16px,4vw,48px);background:#4b1425;color:#fff;border-bottom:3px solid #e9bb58;box-shadow:0 4px 16px #30101d18;font:600 13px Inter,system-ui,sans-serif}[data-medixa-global-nav] .mx-brand{display:flex;align-items:center;gap:9px;color:#fff;text-decoration:none;font-size:19px;letter-spacing:-.04em}[data-medixa-global-nav] .mx-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:11px;background:#fff;color:#762238;font-weight:900}[data-medixa-global-nav] .mx-links{display:flex;align-items:center;gap:7px}[data-medixa-global-nav] .mx-links a{padding:9px 13px;border-radius:999px;color:#fff;text-decoration:none}[data-medixa-global-nav] .mx-links a:hover{background:#ffffff20}[data-medixa-global-nav] .mx-account{border:0;border-radius:999px;padding:10px 16px;background:#e9bb58;color:#4b1425;font:700 12px Inter,system-ui,sans-serif;cursor:pointer}@media(max-width:600px){[data-medixa-global-nav]{align-items:flex-start;flex-direction:column;padding:10px 16px}[data-medixa-global-nav] .mx-links{width:100%;overflow-x:auto}[data-medixa-global-nav] .mx-links a{white-space:nowrap}}';
 document.head.appendChild(style);
 document.body.prepend(nav);
 const trigger=nav.querySelector('#mx-account-trigger');
 trigger.addEventListener('click',()=>{
   const homeTrigger=document.getElementById('open-account');
   if(homeTrigger){homeTrigger.click();return;}
   window.location.href='index.html?auth=signin';
 });
 const current=location.pathname.split('/').pop()||'index.html';
 nav.querySelectorAll('.mx-links a').forEach(a=>{if(a.getAttribute('href')===current)a.setAttribute('aria-current','page')});
})();
