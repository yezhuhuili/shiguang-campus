import {createApp} from 'vue'
import {createRouter, createWebHashHistory} from 'vue-router'
import App from './App.vue'
import Auth from './Auth.vue'
import Home from './Home.vue'
import CheckIn from './CheckIn.vue'
import Game from './Game.vue'
import Album from './Album.vue'
import {hydrate, session, expire} from './state.js'
import './style.css'
import './features.css'

const routes = [
  ['/login','登录',Auth], ['/register','注册',Auth], ['/','个人主页',Home],
  ['/checkin','每日打卡',CheckIn], ['/game','记忆翻牌',Game], ['/album','校园相册',Album]
].map(([path,name,component]) => ({path,name,component}))
const router = createRouter({history:createWebHashHistory(),routes:[...routes,{path:'/:any(.*)*',redirect:'/'}],
  scrollBehavior:()=>({top:0})})
router.beforeEach(async to=>{
  await hydrate()
  const authPage = ['/login','/register'].includes(to.path)
  if(!session.user && !authPage) return '/login'
  if(session.user && authPage) return '/'
  document.title = to.name+' · 拾光校园'
})
window.addEventListener('campus-expired',()=>{expire();router.replace('/login')})
createApp(App).use(router).mount('#app')
