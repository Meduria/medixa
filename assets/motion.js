/* Lightweight page motion. No synthetic overlays or delayed navigation. */
(() => {
  if(window.__medixaMotionInstalled)return;
  window.__medixaMotionInstalled=true;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#"]');
    if(!link||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    let id;
    try{id=decodeURIComponent(link.getAttribute('href').slice(1))}catch(e){return}
    if(!id)return;
    const target=document.getElementById(id);
    if(!target)return;
    event.preventDefault();
    target.scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'start'});
    if(history.replaceState)history.replaceState(null,'','#'+encodeURIComponent(id));
  });
})();
