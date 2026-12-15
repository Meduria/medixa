/* Lightweight delegated interaction effects. No dependencies and no delayed navigation. */
(() => {
  if (window.__medixaMotionInstalled) return;
  window.__medixaMotionInstalled = true;
  const selector = 'button,[role="button"],input[type="button"],input[type="submit"]';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('pointerdown', event => {
    if (reduced.matches || event.button !== 0) return;
    const target = event.target.closest(selector);
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
    const rect = target.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'mx-ripple';
    ripple.style.left = (event.clientX - rect.left) + 'px';
    ripple.style.top = (event.clientY - rect.top) + 'px';
    const diameter = Math.max(rect.width, rect.height) * 2.4;
    ripple.style.width = ripple.style.height = diameter + 'px';
    target.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
  }, { passive: true });

  // Same-page links glide to their target; normal navigation is never artificially delayed.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const id = decodeURIComponent(link.getAttribute('href').slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', '#' + encodeURIComponent(id));
  });
})();
