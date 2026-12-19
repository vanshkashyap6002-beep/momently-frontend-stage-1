import {personalize} from './server/v2/originals/personal.mjs'
// Browser only. The server keeps its synchronous publication renderer.
const loaders={
  'the-little-box':async()=>{const {default:html}=await import('./server/v2/originals/box.bundle.mjs');return (g,p)=>personalize(html,g,p)},
  'the-unfolding':async()=>{const {default:html}=await import('./server/v2/originals/unfold.bundle.mjs');return (g,p)=>personalize(html,g,p)},
  'summer-album':async()=>{const {default:html}=await import('./server/v2/originals/summer.bundle.mjs');return (g,p)=>personalize(html,g,p)},
  'autumn-album-golden-hours':async()=>{const {default:html}=await import('./server/v2/originals/autumn.bundle.mjs');return (g,p)=>personalize(html,g,p)},
  'the-bloom':async()=> (await import('./server/v2/originals/keepsakes.mjs')).renderBloom,
  'the-receipt-of-us':async()=> (await import('./server/v2/originals/keepsakes.mjs')).renderReceipt,
  'winter-album':async()=> (await import('./server/v2/originals/winter.mjs')).renderWinter,
  'the-gift-you-almost-forgot':async()=> (await import('./server/v2/originals/christmas.mjs')).renderChristmas,
  'house-of-us-3d':async()=> (await import('./server/v2/originals/house.mjs')).renderHouse
}
const loaded=new Map()
export async function prepare(template){
  if(template==='the-locker'){
    const res=await fetch('/locker-shell.txt',{signal:AbortSignal.timeout(45000)})
    if(!res.ok)throw Error('The Locker couldn’t load. Please try again.')
    return res.text()
  }
  loaded.set(template,await loaders[template]())
  return ''
}
export function edition(_,gift,preview){
  return loaded.get(gift.template)(gift,preview)
}
