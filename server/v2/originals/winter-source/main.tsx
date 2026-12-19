import {createRoot} from 'react-dom/client'
import {Album} from './Album'
import {winterAlbum as source} from './album-data'
import {gift} from './gift'
const {name,date,message,closing,photos,captions,music}=gift
const album={...source,people:name,
 letter:{greeting:'Dear '+name+',',body:message,signature:'With love'},
 newYearMessage:closing,
 photographs:source.photographs.map((photo,k)=>{
   const src=photos[k]||''
   const caption=captions[k] || 'Memory '+(k+1)
   return {...photo,src,alt:caption,caption:caption.length>32?'Memory '+(k+1):caption,date,memory:captions[k]||'A little piece of us.',detail:photo.detail}
 })}
createRoot(document.getElementById('root')!).render(<Album album={album}/>)
if(music){
 const sound=new Audio(music)
 sound.loop=true
 const toggle=document.createElement('button')
 toggle.className='music-toggle'
 toggle.textContent='Play music'
 toggle.onclick=()=>{if(sound.paused)sound.play().catch(()=>{toggle.textContent='Audio unavailable'});else sound.pause()}
 sound.onplaying=()=>toggle.textContent='Pause music'
 sound.onpause=()=>toggle.textContent='Play music'
 document.body.append(toggle)
}

