import React,{useEffect,useState} from 'react'
import './gift-motion.css'

export function Envelope(){
  return <svg className="giftEnvelope" viewBox="0 0 240 190" aria-hidden="true">
    <defs>
      <path id="loveMark" d="M0 8C-25 -7 -7 -17 0 -8C7 -17 25 -7 0 8" fill="currentColor"/>
      <g id="miniPrint">
        <rect width="56" height="65" rx="2" fill="#fffdf6" stroke="#e4cdae"/>
        <path fill="#f5ccaa" d="M5 5h46v45H5z"/>
        <circle cx="36" cy="19" r="8" fill="#fff5d9"/>
        <path fill="#cb7869" d="M5 38Q18 23 51 44V50H5"/>
        <path fill="#8c3547" d="M5 47Q36 32 51 31V50H5"/>
      </g>
    </defs>
    <ellipse cx="120" cy="173" rx="62" ry="4" fill="#60142d" opacity=".08"/>
    <g className="giftFlap"><path d="M44 78L113 28Q120 23 127 28L196 78Z" fill="#61162e"/></g>
    <rect x="44" y="78" width="152" height="83" rx="6" fill="#57152a"/>
    {[-1,1,0].map(i=><g key={i} transform={`translate(${92+i*32} 88)`}>
      <g className="giftPrint" style={{'--angle':i*16+'deg','--lift':(i?-41:-60)+'px'}}>
        <use href="#miniPrint"/>
        <use href="#loveMark" transform="translate(28 57) scale(.25)" color="#a93d52"/>
      </g>
    </g>)}
    <path d="M44 78L120 126L196 78V155Q196 161 190 161H50Q44 161 44 155Z" fill="#9d3246"/>
    <path d="M46 159L112 113Q120 108 128 113L194 159" fill="#801e37" stroke="#c57c69"/>
    <circle cx="120" cy="121" r="14" fill="#d7ad68" stroke="#ffdf99"/>
    <use href="#loveMark" transform="translate(120 122) scale(.62)" color="#801e37"/>
    {[[39,60],[198,45],[164,25]].map(([x,y],i)=><g key={x} transform={`translate(${x} ${y})`}>
      <use href="#loveMark" className="giftHeart" style={{animationDelay:i*.19+'s'}} color={i===1?'#be8542':'#a33248'}/>
    </g>)}
  </svg>
}

export function LoadingGift(){
  const [message,set]=useState('Gathering your memories…')
  useEffect(()=>{
    const slow=setTimeout(()=>set('Getting your gifts ready…'),5000)
    const longer=setTimeout(()=>set('This is taking a little longer than usual.'),15000)
    return ()=>{clearTimeout(slow);clearTimeout(longer)}
  },[])
  return <main className="giftLoading" role="status"><Envelope/><strong>CHERMO</strong><span>{message}</span></main>
}

