import {reactive, computed, ref} from 'vue'
import {api,key} from './api.js'
import {localDay, shift, streak, isBetter} from './utils.js'
import cat from './campus/assets/cat.webp'
import library from './campus/assets/library.webp'
import lake from './campus/assets/lake.webp'
import court from './campus/assets/court.webp'

export const scenes=[
  {id:'court',src:court,title:'樱花树下的球场'},
  {id:'cat',src:cat,title:'午睡的橘子'},
  {id:'lake',src:lake,title:'湖畔晚霞'},
  {id:'library',src:library,title:'图书馆的午后'}
]
const empty=()=>({user:null,guest:false,days:[],today:localDay(),scores:[],photos:[]})
export const session=reactive(empty())
export const checked=computed(()=>session.days.includes(session.today))
export const consecutive=computed(()=>streak(session.days,session.today))
export const notice=ref('')
export const busy=ref(false)
let timer
export function notify(text){
  clearTimeout(timer)
  notice.value=text
  timer=setTimeout(()=>notice.value='',3200)
}

function reset(){
  sessionStorage.removeItem(key)
  for(const photo of session.photos) if(photo.src) URL.revokeObjectURL(photo.src)
  Object.assign(session,empty())
}
export function expire(){reset();notify('登录已过期，请重新登录')}
export function guest(){
  reset()
  session.user={name:'小满',student_id:'访客体验'}
  session.guest=true
  session.days=[-12,-10,-8,-6,-5,-3,-2,-1].map(i=>shift(session.today,i))
}
export async function login(info){
  const result=await api.login(info)
  sessionStorage.setItem(key,result.access_token)
  try {await loadHome()} catch(e){reset();throw e}
}
async function loadHome(){
  const token=sessionStorage.getItem(key)
  const data=await api.home()
  if(token!==sessionStorage.getItem(key))return
  Object.assign(session,data)
  for(const photo of session.photos) loadPhoto(photo)
}
export async function loadPhoto(photo){
  photo.failed=false
  try{
    const blob=await api.photo(photo.id)
    if(session.photos.includes(photo)) photo.src=URL.createObjectURL(blob)
  }catch{photo.failed=true}
}
let started=false
export async function hydrate(){
  if(started)return
  started=true
  if(sessionStorage.getItem(key))try{await loadHome()}catch(e){reset();notify(e.message)}
}
export async function logout(){
  try{if(!session.guest) await api.logout()}
  catch{notify('已从本机退出，服务器会话将在到期后失效')}
  finally{reset()}
}
export async function checkIn(){
  if(busy.value||checked.value)return
  busy.value=true
  const owner=session.user
  try{
    const {day,added}=session.guest ? {day:localDay(),added:true} : await api.check()
    if(owner!==session.user)return
    session.today=day
    if(!session.days.includes(day))session.days.push(day)
    notify(added?'打卡成功，已连续打卡 '+consecutive.value+' 天':'今天已经打过卡啦')
  }catch(e){notify(e.message)}
  finally{busy.value=false}
}
export async function saveScore(result){
  const old=session.scores.find(s=>s.pairs===result.pairs)
  const owner=session.user
  const best=session.guest ? isBetter(result,old)? result:old : await api.score(result)
  if(owner!==session.user)return
  session.scores=[...session.scores.filter(s=>s.pairs!==result.pairs),best]
}
export async function addPhoto(title,blob){
  const owner=session.user
  if(session.photos.length>=30)throw Error('最多保留 30 张个人照片')
  const photo=session.guest ? {id:crypto.randomUUID(),title,created:Date.now()} : await api.upload(title,blob)
  if(owner===session.user)session.photos.unshift({...photo,src:URL.createObjectURL(blob)})
}
export async function removePhoto(photo){
  if(!session.guest)await api.remove(photo.id)
  session.photos=session.photos.filter(p=>p.id!==photo.id)
  if(photo.src)URL.revokeObjectURL(photo.src)
}
setInterval(()=>{if(session.user)session.today=localDay()},15000)
