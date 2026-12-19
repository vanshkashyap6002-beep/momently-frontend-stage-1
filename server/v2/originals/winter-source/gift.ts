export const gift=JSON.parse(document.getElementById('gift')!.textContent!)
export const scene=gift.preview?.scene
export const position=Math.max(0,Math.min(gift.photos.length-1,Number(gift.preview?.index)||0))
export const initialPage=scene==='Letter'?3:scene==='Wish'?5:scene==='Photos'?[0,1,1,2,2,3,4,5,6,7][position]:-1
