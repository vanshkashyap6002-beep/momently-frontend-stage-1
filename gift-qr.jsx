import React,{useRef,useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'

const frames={
  Heart:'M260 514 C200 462 4 361 4 166 C4 26 153 -40 260 59 C367 -40 516 26 516 166 C516 361 320 462 260 514Z',
  Star:'M260 2 L350 127 516 155 434 309 448 485 260 442 72 485 86 309 4 155 170 127Z',
  Cloud:'M121 457 C-24 457 -31 254 52 214 C7 94 142 24 201 73 C285 -42 466 38 450 184 C570 208 526 457 418 457Z',
  Flower:'M260 65 C374 -60 488 67 445 170 C556 176 535 348 448 354 C495 478 326 539 260 455 C178 554 28 461 72 354 C-35 332 -24 186 75 170 C33 60 158 -53 260 65Z'
}
export default function GiftQR({url,name}){
  const [shape,choose]=useState('Heart')
  const art=useRef(null)
  function download(){
    const link=document.createElement('a')
    link.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art.current))
    link.download='CHERMO-'+shape+'.svg'
    link.click()
  }
  return <details className="giftQR">
    <summary>Make a QR keepsake</summary>
    <div className="qrOptions">{Object.keys(frames).map(key=><button key={key} aria-pressed={shape===key} onClick={()=>choose(key)}>{key}</button>)}</div>
    <svg ref={art} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 606" role="img" aria-label={shape+' gift QR code'}>
      <rect width="520" height="606" rx="32" fill="#fff9f1"/>
      <path d={frames[shape]} fill="#68192e"/>
      <g transform="translate(118 112)"><QRCodeSVG value={url} size={284} marginSize={4} level="Q" fgColor="#29151b"/></g>
      <text x="260" y="558" textAnchor="middle" fontFamily="Georgia,serif" fontSize={name?.length>17?22:29} fill="#68192e">{name?'For '+name:'A little something for you'}</text>
      <text x="260" y="587" textAnchor="middle" fontSize="15" letterSpacing="4" fill="#68192e">CHERMO</text>
    </svg>
    <button className="outline" onClick={download}>Download QR · SVG</button>
    <small>{['localhost','127.0.0.1'].includes(location.hostname)?'Test only. This QR opens a local link.':'Anyone with this code can open the gift. Download a new one if you change the link.'}</small>
  </details>
}
