// A blank, no-referrer document keeps the tag off editor, auth and gift pages.
let frame
let metaDemoLoading = false
function trackMetaDemo() {
  // Only the rendered public sample triggers this; never load Meta on an editor, checkout or gift link.
  try {
    if(location.hostname!=='www.chermo.in'||!['/studio','/studio.html'].includes(location.pathname)||
       localStorage.getItem('chermo-meta-measurement-v1')!=='granted')return
    if(window.chermoMeta){window.chermoMeta.demoStarted();return}
    if(metaDemoLoading)return
    metaDemoLoading=true
    const script=document.createElement('script')
    script.src='/js/meta-pixel.js'
    script.onload=()=>window.chermoMeta?.demoStarted()
    script.onerror=()=>{metaDemoLoading=false}
    document.head.appendChild(script)
  }catch{/* Optional; never interrupt the sample. */}
}
export function trackGift(event,details={}) {
  if(event==='gift_demo')trackMetaDemo()
  try {
    if(location.hostname!=='www.chermo.in'||localStorage.getItem('chermo-analytics-consent')!=='granted'||
       localStorage.getItem('chermo-funnel-consent-v1')!=='granted')return
    if(!frame){
      const el=document.createElement('iframe')
      el.hidden=true
      el.referrerPolicy='no-referrer'
      el.src='/js/measure.html'
      frame=new Promise(resolve=>el.onload=()=>resolve(el.contentWindow))
      document.body.appendChild(el)
    }
    frame.then(target=>target.postMessage({event,...details},location.origin)).catch(()=>{})
  } catch { /* Analytics must never block gift creation. */ }
}

// Each draft has one purchase. Only a published, paid live order qualifies.
export async function trackPurchase(id,amount,real,live,link) {
  if(!real||live||!link||!id||!Number.isSafeInteger(amount)||amount<=0)return
  try {
    if(location.hostname!=='www.chermo.in'||localStorage.getItem('chermo-funnel-consent-v1')!=='granted')return
    const bytes=new TextEncoder().encode('chermo:purchase:'+id)
    const hash=await crypto.subtle.digest('SHA-256',bytes)
    const transaction=Array.from(new Uint8Array(hash).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('')
    trackGift('purchase',{transaction,amount})
  } catch { /* Optional measurement. */ }
}
