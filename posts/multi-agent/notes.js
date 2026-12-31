const sections = [...document.querySelectorAll('article section')];
const links = [...document.querySelectorAll('nav a')];
const progress = document.querySelector('#progress');
function onScroll() {
  const height = document.documentElement.scrollHeight - innerHeight;
  const fraction = height ? Math.min(1, Math.max(0, scrollY / height)) : 0;
  progress.style.transform = 'scaleX(' + fraction + ')';
  const current = fraction > .999 ? sections[sections.length-1] : sections.filter(s => s.getBoundingClientRect().top <= 126).pop();
  for (const link of links) {
    const isHere = current && link.hash === '#' + current.id;
    link.classList.toggle('active', Boolean(isHere));
    if (isHere) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',onScroll,{passive:true});
window.addEventListener('resize',onScroll);
onScroll();

// Keep the supplied still readable on offline connections.
const clip = document.querySelector('#letta-video');
const preview = document.querySelector('#clip-preview');
window.addEventListener('message', event => {
  if (event.source !== clip.contentWindow || event.origin !== location.origin) return;
  const message = event.data;
  if (message?.type !== 'letta-clip' || !Number.isFinite(message.height) ||
      message.height < 200 || message.height > 1600) return;
  const old = clip.parentElement.getBoundingClientRect();
  clip.height = Math.ceil(message.height) + 4;
  clip.classList.add('ready');
  preview.hidden = true;
  if (old.bottom < 0) window.scrollBy(0,clip.parentElement.offsetHeight-old.height);
  onScroll();
});
if (location.protocol !== 'file:') {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    clip.src = 'letta-video.html';
  }, {rootMargin:'1100px 0px'});
  observer.observe(clip.parentElement);
}
