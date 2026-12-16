(() => {
  const find = selector => document.querySelector(selector)
  const hero = find('.review-hero')
  const prints = find('.review-prints')
  const season = document.documentElement
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Asia/Kolkata', month:'2-digit', day:'2-digit'
  })
  function scheduledTheme(now) {
    const [day,month] = clock.format(now).split('/').map(Number)
    if (month === 12 && day >= 15) return 'dec'
    if (month === 1 && day <= 5) return 'jan'
    return 'regular'
  }
  const initial = scheduledTheme(new Date())
  // Midnight in India is 18:30 UTC on the preceding calendar day.
  const dayMs = 86400000
  const indiaOffset = 330 * 60000
  let midnight
  function syncDate() {
    clearTimeout(midnight)
    const now = new Date()
    if (scheduledTheme(now) !== initial) {
      location.reload()
      return
    }
    midnight = setTimeout(syncDate, dayMs - (now.getTime() + indiaOffset) % dayMs)
  }
  syncDate()
  window.addEventListener('pageshow',syncDate)
  document.addEventListener('visibilitychange',syncDate)
  if (initial === 'regular' || find('#holiday')) return
  find('#season-style').disabled=false
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const hat = '<i class="festive-hat" aria-hidden="true"></i>'
  const sprig = '<i class="sprig" aria-hidden="true"></i>'
  find('.brand-lockup').insertAdjacentHTML('beforeend',hat)
  document.body.insertAdjacentHTML('beforeend','<canvas aria-hidden="true" id="flurries"></canvas>')
  hero.insertAdjacentHTML('afterbegin',sprig)
  const copy = hero.querySelector('.grid>div')
  copy.innerHTML = `
    <p class="eye season-date"></p><h1 class="h"></h1>
    <p class="mut season-intro"></p>
    <a class="btn seasonal-cta" href="#holiday">${hat}<span></span> &nbsp;→</a>
    <a class="free-print" href="/memory-studio/">Make a free Polaroid</a>`
  const photos = ['Together','Christmas Eve','Old friends']
  prints.innerHTML = photos.map((name,i)=>`<figure><div class="film-photo photo-${i}" role="img" aria-label="${name}"></div><figcaption>${name}</figcaption></figure>`).join('')
  prints.insertAdjacentHTML('afterend', '<div class="garland" aria-hidden="true"></div>')
  const wire = find('.garland')
  for(let i=0;i<16;i++){
    const bulb = document.createElement('i')
    const t=(i+.5)/16
    bulb.style.left=t*100+'%'
    bulb.style.top=(Math.sqrt(1-(2*t-1)**2)*100)+'%'
    bulb.style.animationDelay=-i*1.37+'s'
    wire.append(bulb)
  }
  const studio = find('.studio-invite h2')
  studio.insertAdjacentHTML('beforeend',hat)
  studio.insertAdjacentHTML('afterbegin','<span class="edition"></span>')
  const collection = document.createElement('section')
  collection.id='holiday'
  collection.innerHTML=`<div class="w">
    <div class="fest-title"><p class="eye"></p><h2></h2><p></p></div>
    <div class="forest">
      <div class="tree-picker">
        <button type="button" class="fir" aria-label="Shake the tree for three random templates" disabled><span class="branches"></span></button>
        <div class="tree-tools"><button type="button" class="shake" disabled>Shake the tree</button>
        <button type="button" class="bells" aria-label="Jingle sound" aria-pressed="true">Sound on</button></div>
      </div>
      <div class="holiday-cards" aria-label="Seasonal templates" aria-live="polite" aria-atomic="true"></div>
    </div>
  </div>`
  find('#t').before(collection)
  const rack = find('.holiday-cards')
  const tree = find('.fir')
  let catalogue=[], previous=new Set()
  function hangTemplates(templates,shuffle=false) {
    const unique = new Map(templates.filter(t=>t.slug && t.name && t.isEnabled!==false).map(t=>[t.slug,t]))
    catalogue=Array.from(unique.values())
    tree.disabled=find('.shake').disabled=catalogue.length<3
    const ranked = Array.from(unique.values(), t=>{
      const words = [t.slug,t.name,t.occasion,t.theme].join(' ')
      const priority = /christmas|xmas|the gift you almost forgot/i.test(words) ? 0 : /winter|snow/i.test(words) ? 1 : 2
      return {t,priority,random:Math.random()}
    })
    if(shuffle){
      ranked.sort((a,b)=>Number(previous.has(a.t.slug))-Number(previous.has(b.t.slug)) || a.random-b.random)
    }else ranked.sort((a,b)=>a.priority-b.priority || a.random-b.random)
    const selected = ranked.slice(0,3)
    const winter = ranked.find(item=>item.priority===1)
    if (!shuffle && winter && !selected.includes(winter)) selected[2]=winter
    previous=new Set(selected.map(({t})=>t.slug))
    rack.replaceChildren()
    for(const {t} of selected){
      const card=document.createElement('a')
      card.className='holiday-card'
      card.href='/templates?preview='+encodeURIComponent(t.slug)
      card.innerHTML='<img loading="lazy" alt=""><span class="holiday-text"><small>Preview ↗</small><strong></strong></span>'
      card.querySelector('strong').textContent=t.name
      const image=card.querySelector('img')
      if(shuffle) image.loading='eager'
      const local=t.slug==='the-locker'?'/assets/homepage-design/the-locker.webp':'/assets/template-previews/'+encodeURIComponent(t.slug)+'.webp'
      image.onerror=()=>{
        if(image.getAttribute('src')!==local) image.src=local
        else image.replaceWith(Object.assign(document.createElement('span'),{className:'film-photo photo-1'}))
      }
      image.src=/^https:\/\//i.test(t.previewImageUrl) && !t.previewImageUrl.includes('picsum.photos') ? t.previewImageUrl : local
      card.addEventListener('click',event=>{
        if (motion.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        if (rack.dataset.opening) return
        rack.dataset.opening='true'
        const swing=card.animate([{rotate:'0deg'},{rotate:'6deg'},{rotate:'-4deg'},{rotate:'2deg'},{rotate:'0deg'}],
          {duration:560,easing:'ease-in-out'})
        swing.finished.then(()=>{delete rack.dataset.opening;location.assign(card.href)})
      })
      rack.append(card)
    }
  }
  // Keep the same three fallback links as the homepage if the catalogue is offline.
  const fallback=Array.from(document.querySelectorAll('[data-fallback-slug]'),node=>({
    slug:node.dataset.fallbackSlug,name:node.querySelector('h3').textContent,previewImageUrl:node.querySelector('img')?.src
  }))
  hangTemplates(fallback)
  find('#featured-templates-grid').addEventListener('chermo:catalogue',event=>{
    if(event.detail.length && !busy && !rack.dataset.opening) hangTemplates(event.detail)
  })
  find('.footer').insertAdjacentHTML('afterbegin','<div class="gold-star" aria-hidden="true">'+sprig+'✦</div>')
  const spots=[[49,17],[40,28],[57,32],[33,41],[49,44],[65,47],[25,56],[41,60],[61,59],[76,63],[20,72],[35,76],[54,73],[70,78],[85,76]]
  spots.forEach(([x,y],i)=>{
    const bauble=document.createElement('i')
    bauble.className='bauble'
    bauble.style.cssText=`left:${x}%;top:${y}%;--delay:${2.3+i*.13}s`
    bauble.innerHTML='<span>✦</span>'
    tree.append(bauble)
  })
  tree.insertAdjacentHTML('beforeend','<i class="tiny film-photo photo-0"></i><i class="tiny second film-photo photo-2"></i><i class="tiny third film-photo photo-1"></i>')
  const bells=find('.bells')
  let audio, busy=false
  bells.onclick=()=>{
    const enabled=bells.getAttribute('aria-pressed')!=='true'
    bells.setAttribute('aria-pressed',String(enabled))
    bells.textContent=enabled?'Sound on':'Sound off'
    if(!enabled && audio) audio.suspend().catch(()=>{})
  }
  async function jingle(){
    if(bells.getAttribute('aria-pressed')!=='true') return
    try{
      audio ||= new (window.AudioContext || window.webkitAudioContext)()
      await audio.resume()
      const start=audio.currentTime
      ;[784,988,1175,1568].forEach((note,i)=>{
        const time=start+i*.17
        for(const [ratio,level] of [[1,.063],[2.01,.024],[3.86,.009],[5.4,.004]]){
          const tone=audio.createOscillator(), gain=audio.createGain()
          tone.frequency.value=note*ratio
          gain.gain.setValueAtTime(0,time)
          gain.gain.linearRampToValueAtTime(level,time+.008)
          gain.gain.exponentialRampToValueAtTime(.00001,time+1.2/Math.sqrt(ratio))
          tone.connect(gain).connect(audio.destination)
          tone.start(time)
          tone.stop(time+1.25)
        }
      })
    }catch{bells.textContent='Sound unavailable';bells.disabled=true}
  }
  async function shake(){
    if(busy || rack.dataset.opening || catalogue.length<3) return
    busy=true
    jingle()
    try{
      const animate=!motion.matches
      const origins=Array.from(tree.querySelectorAll('.tiny'),n=>n.getBoundingClientRect())
      if(animate){
        tree.animate([0,-4,4,-3,2,-1,0].map(angle=>({rotate:angle+'deg'})),{duration:650,easing:'ease-in-out'})
        await rack.animate([{opacity:1},{opacity:0}],{duration:175}).finished
      }
      rack.classList.add('drawn')
      hangTemplates(catalogue,true)
      if(innerWidth<=1000 && rack.getBoundingClientRect().bottom>innerHeight){
        rack.scrollIntoView({block:'end',behavior:animate?'smooth':'instant'})
      }
      if(!animate) return
      rack.classList.add('dropping')
      const flights=Array.from(rack.children,(card,i)=>{
        const from=origins[i], to=card.getBoundingClientRect()
        const x=from.left+from.width/2-to.left-to.width/2
        const y=from.top+from.height/2-to.top-to.height/2
        return card.animate([
          {transform:'translate('+x+'px,'+y+'px) scale(.16) rotate(-18deg)',opacity:0},
          {transform:'translate('+x*.62+'px,'+(Math.min(y,0)-65)+'px) scale(.55) rotate(12deg)',opacity:1,offset:.35},
          {transform:'translateY(9px) scale(.99) rotate(-3deg)',offset:.78},
          {transform:'translateY(-5px) rotate(2deg)',offset:.9},
          {transform:'none'}
        ],{duration:850,delay:i*155,easing:'ease-in-out',fill:'backwards'}).finished
      })
      await Promise.allSettled(flights)
    }finally{
      rack.classList.remove('dropping')
      busy=false
    }
  }
  tree.onclick=find('.shake').onclick=shake
  const observer = new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      collection.classList.add('growing')
      observer.disconnect()
    }
  })
  observer.observe(tree)
  const occasions=find('.occasion-links')
  occasions.id='occasions'
  const scenes={
    '/anniversary-memory-page':['rose','A man gently kisses his partner on the forehead.'],
    '/proposal-page':['pine','A folded gold paper ring with an ivory origami diamond.'],
    '/birthday-memory-page':['honey','A cherry layer cake with three glowing candles.'],
    '/best-friend-memory-page':['sage','Four friends holding hands as they watch the sunset.']
  }
  for(const link of occasions.querySelectorAll('a')){
    const scene=scenes[link.pathname]
    if(!scene) continue
    link.dataset.scene=scene[0]
    const art=document.createElement('div')
    art.className='occasion-art'
    art.setAttribute('role','img')
    art.setAttribute('aria-label',scene[1])
    link.querySelector('img').replaceWith(art)
  }
  const gild = new IntersectionObserver(entries=>{
    let order=0
    for(const entry of entries){
      if(!entry.isIntersecting) continue
      const card=entry.target.closest('.occasion-links a')
      const node=card ? card.querySelector('span') : entry.target
      gild.unobserve(entry.target)
      if(motion.matches || node.matches(':focus-visible')) continue
      const delay=card ? order++*165 : (node.closest('#why .rule') ? 550 : 0)+entries.indexOf(entry)%4*65
      if(card && !card.matches(':focus-within')){
        card.animate([
          {opacity:0,translate:'0 22px',backgroundColor:'#f6dfac'},
          {opacity:1,translate:'0 -3px',offset:.72},
          {opacity:1,translate:'0 0',backgroundColor:getComputedStyle(card).backgroundColor}
        ],{duration:680,delay,easing:'ease-out',fill:'backwards'})
      }
      const gold=getComputedStyle(node).getPropertyValue('--entry-gold').trim() || '#956515'
      // Animate only the lettering, leaving the homepage's transform animations intact.
      node.animate([{color:gold,offset:0},{color:gold,offset:.38},{color:getComputedStyle(node).color}],
        {duration:1250,delay,fill:'backwards'})
      if(!node.matches('.btn,.btn2,.nav-links a,.wordmark,em')){
        node.classList.add('inking')
        const ink=node.animate([{maskPosition:'100% 0'},{maskPosition:'0% 0'}],
          {duration:530,delay,fill:'backwards',easing:'ease-out'})
        ink.onfinish=ink.oncancel=()=>node.classList.remove('inking')
      }
    }
  })
  const lettering='.nav-links a,.wordmark,.btn,.btn2,section :is(h1,h2,h3,em,p,summary,figcaption,.eyebrow,.edition,.studio-invite-link,.free-print,.film-link,.occasion-links span,.holiday-text strong,.holiday-text small,.template-badge,.template-price),.footer :is(a,h5,p)'
  function decorate(root){
    root.querySelectorAll(lettering).forEach(node=>{
      if(node.matches('.btn:not(.btn-ghost),.btn2') && !node.querySelector('.festive-hat')){
        node.insertAdjacentHTML('afterbegin',hat)
      }
      node.classList.add('season-type')
      gild.observe(node.closest('.occasion-links a') || node)
    })
  }
  decorate(document)
  for(const grid of [rack,find('#featured-templates-grid')]){
    new MutationObserver(()=>decorate(grid)).observe(grid,{childList:true})
  }
  const paper=document.createElement('canvas')
  paper.width=paper.height=128
  const grain=paper.getContext('2d')
  for(let i=0;i<6000;i++){
    grain.fillStyle='rgba(96,52,17,'+Math.random()*.07+')'
    grain.fillRect(Math.random()*128,Math.random()*128,1,1)
  }
  season.style.setProperty('--fibre','url('+paper.toDataURL()+')')
  const canvas=find('#flurries')
  const ctx=canvas.getContext('2d')
  const flakes=Array.from({length:46},(_,i)=>({x:Math.random(),y:Math.random(),r:[1,1.75,3][i%3]}))
  let frame, elapsed=0, last=0
  function snow(time){
    elapsed+=Math.min(50,time-last)
    last=time
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle=season.dataset.season==='jan'?'#c5a265':'#fff'
    flakes.forEach(({x,y,r})=>{
      ctx.globalAlpha=r===3?.48:.88
      ctx.shadowBlur=r===3?5:0
      ctx.shadowColor=ctx.fillStyle
      ctx.beginPath()
      ctx.arc(x*canvas.width+Math.sin(elapsed/3100+y*25)*18,(y*canvas.height+elapsed*.009*r)%canvas.height,r,0,Math.PI*2)
      ctx.fill()
    })
    if(!document.hidden&&!motion.matches) frame=requestAnimationFrame(snow)
  }
  function reset(){
    cancelAnimationFrame(frame)
    canvas.width=window.innerWidth
    canvas.height=window.innerHeight
    snow(performance.now())
  }
  function setSeason(jan){
    season.dataset.season=jan?'jan':'dec'
    const title=find('.fest-title')
    copy.querySelector('.eye').textContent=jan?'New Year · 1–5 Jan':'Christmas Edition · 15–31 Dec'
    copy.querySelector('h1').innerHTML=jan?'A New Year. <em>A Thousand Memories to Make.</em>':'Make This Christmas <em>One to Remember.</em>'
    copy.querySelector('.mut').textContent=jan?'Start the year by giving your favourite moments a place of their own.':'Turn your favourite photographs into little keepsakes filled with memories.'
    find('.seasonal-cta span').textContent=jan?'Explore New Year Templates':'Explore Christmas Templates'
    title.firstElementChild.textContent=jan?'New Year Edition':'Christmas Edition'
    title.querySelector('h2').textContent=jan?'A Thousand Memories to Make.':'Christmas Memories, Made Yours.'
    title.lastElementChild.textContent=jan?'Keep the warmth of the season and carry it into the year ahead.':'Give your favourite moments a little Christmas magic.'
    if (!jan) {
      const guide = document.createElement('a')
      guide.href = '/blog/personalised-christmas-gift-ideas-india/'
      guide.textContent = 'Explore Christmas gift ideas'
      guide.style.textDecoration = 'underline'
      title.lastElementChild.append(' ', guide)
    }
    find('.edition').textContent=jan?'✦ New Year Collection':'❄ Christmas Collection'
    reset()
  }
  setSeason(initial==='jan')
  window.addEventListener('resize',reset)
  motion.addEventListener('change',reset)
  document.addEventListener('visibilitychange',reset)
})()
