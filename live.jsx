import React,{useMemo,useRef,useEffect} from 'react'
import {renderGift} from './server/v2/gift.mjs'
import {Eye} from 'lucide-react'

// Leave the real Locker document mounted while editing. Only replace its
// contents on screen changes, never restart the animation for each keystroke.
export default function Live({shell,gift,scene,setScene,index,code,preview,disabled}){
  const frame=useRef(null)
  const html=useMemo(()=>{
    const source=renderGift(shell,{...gift,music:null})
    const intro='<style>footer,#start,#doorStart,#manual,#microphone,#micstatus,#candlearea{display:none!important}body{pointer-events:none}header{margin:0 auto!important;padding:10px!important}.greeting{margin:0 auto!important;padding-top:12px!important}#hello{font-size:clamp(24px,6vw,42px)!important}#scene{margin-top:8px!important}#memorydialog{max-height:90vh;overflow:auto}#close,.album-nav{display:none!important}#memorydialog::backdrop{background:#35221977;backdrop-filter:blur(5px)}.modal-photo{max-height:47vh}#final{padding:8px!important}</style>'
    let script=''
    if(scene==='Cake')script="document.querySelectorAll('main > :not(#final)').forEach(el=>el.hidden=true);stage('final');renderCake();$('final').hidden=false"
    if(scene==='Letter'||scene==='Wish'||scene==='Photos'){
      // A modal (and the original close button) would steal editor focus.
      script="stage('memories');photoIndex="+index+";dialog.open=true;nav.hidden=true;"
      if(scene==='Photos')script+='renderPhoto()'
      else script+="document.getElementById('modaltitle').textContent='"+(scene==='Wish'?'My birthday wish':'For you')+"';body.innerHTML='<p class=modal-copy></p>'"
    }
    const fit='<style>html,body{overflow:hidden;scrollbar-width:none}#memorydialog[open]{position:fixed;inset:0;margin:auto;max-height:94vh;overflow:auto;padding:18px;scrollbar-width:none;z-index:20;box-shadow:0 0 0 100vmax #35221975}body:has(dialog[open]) main{filter:blur(5px)}.modal-photo{max-height:48vh;margin-top:6px}.modal-copy,.caption{margin:8px 0;line-height:1.5}@media(max-height:480px){.cake{height:49vh!important;margin:0 auto!important}.cake svg{max-height:48vh}#final h1{font-size:24px;margin:0}#cakegreeting{margin:0}}</style>'
    return source.replace('</head>',intro+fit+'</head>').replace('</body>','<script>'+script+'</script></body>')
  },[shell,scene,index,gift.photos,gift.cake])
  function update(){
    const doc=frame.current?.contentDocument
    if(!doc)return
    const set=(sel,value)=>{const el=doc.querySelector(sel);if(el&&el.textContent!==value){
      el.textContent=value
      const panel=el.closest('dialog')
      if(panel)panel.scrollTop=panel.scrollHeight
    }}
    set('#hello','Happy Birthday, '+(gift.name.trim()||'you')+'.')
    set('.modal-copy',scene==='Wish'?gift.closing:gift.message)
    set('.caption',gift.captions[index])
    set('#cakeName',gift.name)
    set('#cakegreeting','Happy birthday, '+gift.name+'!')
  }
  useEffect(update,[gift,scene,index])
  return <aside className="monitor">
    <div className="liveTitle"><span>● Live preview</span><b>Code {code||'DDMM'}</b></div>
    <div className="device"><iframe tabIndex={-1} ref={frame} title="Live Locker" srcDoc={html} onLoad={update}/></div>
    <div className="scenes">{['Locker','Letter','Photos','Wish','Cake'].map(k=><button key={k} aria-pressed={scene===k} onClick={()=>setScene(k)}>{k}</button>)}</div>
    <button disabled={disabled} className="outline widePreview" onClick={preview}><Eye/> Preview My Gift</button>
  </aside>
}
