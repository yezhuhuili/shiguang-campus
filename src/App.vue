<script setup>
import {ref,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {House, CalendarCheck, Gamepad2, Images, LogOut, ChevronDown, Info} from 'lucide-vue-next'
import Brand from './Brand.vue'
import {session,notice,logout,scenes} from './state.js'
const nav=[['/','主页',House],['/checkin','打卡',CalendarCheck],['/game','小游戏',Gamepad2],['/album','相册',Images]]
const menu=ref(false),router=useRouter(),route=useRoute()
watch(()=>route.path,()=>menu.value=false)
async function leave(signup=false){menu.value=false;await logout();router.replace(signup?'/register':'/login')}
</script>
<template>
  <header v-if="session.user" @keydown.esc="menu=false">
    <div class="wrap top">
      <RouterLink to="/"><Brand /></RouterLink>
      <nav>
        <RouterLink v-for="[path,label,icon] in nav" :key="path" :to="path"><component :is="icon"/>{{ label }}</RouterLink>
      </nav>
      <div class="profile">
        <button class="user" @click="menu=!menu" :aria-expanded="menu"><img :src="scenes[1].src" alt=""/><span>{{session.user.name}}</span><ChevronDown/></button>
        <button v-if="menu" class="veil" aria-label="关闭账号菜单" @click="menu=false"></button>
        <div v-if="menu" class="popover panel">
          <b>{{session.user.name}}</b><p>{{session.guest?'访客体验':'学号 '+session.user.student_id}}</p>
          <button @click="leave()"><LogOut/>{{session.guest?'退出体验':'退出登录'}}</button>
        </div>
      </div>
    </div>
  </header>
  <div v-if="session.guest" class="guest-note"><Info/>访客记录仅本次有效 <button @click="leave(true)">注册账号</button></div>
  <RouterView/>
  <Transition><div v-if="notice" class="toast" role="status">{{notice}}</div></Transition>
</template>
