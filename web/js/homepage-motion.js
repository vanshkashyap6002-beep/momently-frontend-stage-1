(() => {
const video = document.querySelector('.film video');
const steps = [...document.querySelectorAll('[data-cue]')];
const caption = document.querySelector('#film-caption');
const originalCaption = caption.textContent;
let started = false;
function syncFilm() {
  let active = -1;
  steps.forEach((step, i) => { if (video.currentTime >= Number(step.dataset.cue)) active = i; });
  steps.forEach((step, i) => {
    step.classList.toggle('complete', started && (video.ended || i < active));
    step.classList.toggle('current', started && !video.ended && i === active);
  });
  caption.textContent = started && active >= 0 && !video.ended
    ? 'Step ' + (active + 1) + ' · ' + steps[active].querySelector('h3').textContent
    : originalCaption;
}
video.addEventListener('playing', () => { started = true; syncFilm(); });
for (const event of ['timeupdate','seeked','ended']) video.addEventListener(event, syncFilm);
video.addEventListener('error', () => { started = false; syncFilm(); });

if (window.gsap && 'IntersectionObserver' in window) {
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const seal = document.querySelector('.seal');
    const petals = Array.from({length:12}, () => {
      const petal = document.createElement('i');
      petal.className = 'spark';
      seal.append(petal);
      return petal;
    });

    const why = document.querySelector('#why');
    const cards = [...why.querySelectorAll('.rule')];
    const launch = why.querySelector('.why-launch');
    const heading = why.querySelector('h2');
    const tl = gsap.timeline({paused:true});
    tl.set([heading,...cards], {opacity:0}, 0)
      .fromTo(launch, {autoAlpha:0,scale:.48}, {autoAlpha:1,scale:1,duration:.58,ease:'back.out(1.65)'}, 0)
      .to(launch, {scale:1.13,duration:.15}, .92)
      .fromTo('.pulse',{opacity:.85,scale:.5},{opacity:0,scale:4.8,duration:.64},1.07)
      .fromTo(petals,{opacity:.95,scale:1},{x:i=>Math.cos(i*Math.PI/6)*110,y:i=>Math.sin(i*Math.PI/6)*80,rotation:i=>i*31,scale:.15,opacity:0,duration:.56},1.07)
      .to(launch.querySelectorAll('img,.why-launch > span'), {opacity:0,scale:1.25,duration:.23},1.08)
      .fromTo(heading,{opacity:0,y:8},{opacity:1,y:0,duration:.32},1.35);
    cards.forEach((card,i) => {
      const origin = () => launch.getBoundingClientRect();
      const box = () => card.getBoundingClientRect();
      tl.fromTo(card,{
        opacity:0,scale:.55,
        x:()=>origin().left+origin().width/2-box().left-box().width/2,
        y:()=>origin().top+origin().height/2-box().top-box().height/2,
        rotation:i%2 ? -4 : 4
      },{opacity:1,scale:1,x:0,y:0,rotation:0,duration:.7,ease:'back.out(1.2)',immediateRender:false},1.32+i*.16);
    });
    // Observe the heading so the burst begins inside the viewport even on a tall mobile section.
    const whyObserver = new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        whyObserver.disconnect();
        tl.play(0);
      }
    },{rootMargin:'0px 0px -32% 0px'});
    gsap.set([heading,...cards],{opacity:0});
    whyObserver.observe(heading);
    // Observe individual pieces so a tall mobile section builds as each card arrives.
    const pieces = new Map();
    const motions = {
      text: { y: 18 },
      print: { y: 32, rotation: -3, scale: .92 },
      card: { y: 24, scale: .965 },
      action: { y: 10 },
      row: { x: -12 }
    };
    function register(selector, motion) {
      document.querySelectorAll(selector).forEach(node => pieces.set(node, motion));
    }
    register('.pg > section.w .grid > div:first-child > :is(p,h1)', 'text');
    register('.pg > section.w .grid > div:first-child > a', 'action');
    register('.review-prints figure', 'print');
    register('.studio-invite, .occasion-links a, .occasion-guide a, .price-card, .pricing-card, .footer-col', 'card');
    register('.section-head, .occasion-guide .section-title, .occasion-note', 'text');
    register('#s .w > div > *, #t .w > div:first-child > *, #how-it-works .eye, #how-it-works h2, #pricing .w > div:first-child > *', 'text');
    register('#s .btn, #t .btn2', 'action');
    register('#featured-templates-grid, #how-it-works .film', 'card');
    register('.pg > section:not([id]) .w > h2, .pg > section:has(details) :is(.eye,h2,.stk)', 'text');
    register('.pg > section:not([id]) .grid > a', 'print');
    register('.gift-flow .st, .pg details, .footer-grid > *, .footer-bottom', 'row');

    const running = new Map();
    const observer = new IntersectionObserver(entries => {
      let delay = 0;
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        // Opacity is restored independently of transforms, preserving tilted prints.
        const tween = gsap.from(target, {
          ...motions[pieces.get(target)], opacity: 0, duration: .62,
          delay: Math.min(delay, .32), ease: 'power3.out',
          onComplete() { running.delete(target); tween.revert(); }
        });
        running.set(target,tween);
        delay += .075;
      }
    }, {rootMargin:'0px 0px -2% 0px'});
    for (const node of pieces.keys()) observer.observe(node);
    function revealFocused(event) {
      for (const [node,tween] of running) {
        if (node.contains(event.target)) tween.progress(1);
      }
    }
    document.addEventListener('focusin',revealFocused);
    return () => {
      whyObserver.disconnect(); tl.revert(); observer.disconnect();
      document.removeEventListener('focusin',revealFocused);
      for (const tween of running.values()) tween.revert();
      petals.forEach(p=>p.remove());
    };
  });
}
})();
