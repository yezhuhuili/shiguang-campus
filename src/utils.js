export const localDay = () => new Date(Date.now()+8*3600000).toISOString().slice(0,10)
export const shift = (day,n) => new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
export const weekday = day => (new Date(day).getUTCDay()+6)%7
export function streak(days,today) {
  const set = new Set(days)
  let date=set.has(today)?today:shift(today,-1), n=0
  while(set.has(date)){n++;date=shift(date,-1)}
  return n
}
export const clock = s => [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
export function deck(n) {
  const cards = Array.from({length:n*2},(_,i)=>i%n)
  for(let i=cards.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[cards[i],cards[j]]=[cards[j],cards[i]]
  }
  return cards
}
export const isBetter = (score,old) => !old || score.moves<old.moves ||
  (score.moves===old.moves && score.seconds<old.seconds)

export async function compress(file) {
  if (!['image/jpeg','image/webp','image/png'].includes(file.type)) throw Error('请选择 JPG、PNG 或 WebP 图片')
  if (file.size>12*1024*1024) throw Error('原图大小不能超过 12 MB')
  const bitmap=await createImageBitmap(file).catch(()=>{throw Error('图片无法读取，请更换文件')})
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  for(const q of [.88,.72,.52]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q))
    if(blob && blob.size<=1500000) return blob
  }
  throw Error('压缩后仍超过 1.5 MB，请选择较小的图片')
}
