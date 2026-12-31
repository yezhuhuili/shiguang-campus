<script setup>
import {computed} from 'vue'
import {Sun, CalendarDays, Gamepad2, Images, Play, Leaf, Flower2, Sparkles} from 'lucide-vue-next'
import {session,consecutive,scenes} from './state.js'
import {weekday} from './utils.js'
import Week from './Week.vue'
import CheckButton from './CheckButton.vue'
import campus from './campus/assets/campus.webp'
const h=(new Date().getUTCHours()+8)%24
const hi=h<6?'夜深了':h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好'
const date=computed(()=>{
  const [y,m,d]=session.today.split('-')
  return y+'年'+Number(m)+'月'+Number(d)+'日　星期'+'一二三四五六日'[weekday(session.today)]
})
const latest=computed(()=>[...session.photos.filter(p=>p.src), ...scenes].slice(0,4))
</script>
<template>
  <main class="wrap content">
    <section class="hero" :style="{backgroundImage:'url('+campus+')'}">
      <div class="hero-inner">
        <div class="date"><Sun/>{{date}}</div>
        <h1>{{hi}}，<span>{{session.user.name}}</span></h1>
        <p>又是值得记录的一天。</p>
        <CheckButton/>
      </div>
    </section>
    <div class="home-row">
      <section class="panel">
        <div class="between"><h2><CalendarDays/>打卡日历</h2><RouterLink class="link" to="/checkin">查看记录</RouterLink></div>
        <p class="muted">连续 <b>{{consecutive}}</b> 天　累计 <b>{{session.days.length}}</b> 天</p>
        <Week/>
      </section>
      <section class="panel teaser">
        <div class="stack" aria-hidden="true"><div><Leaf/></div><div><Flower2/></div><Sparkles/></div>
        <h2><Gamepad2/>记忆翻牌</h2>
        <p class="muted">翻开卡片，配对图案。</p>
        <RouterLink to="/game" class="btn outline"><Play/>开始游戏</RouterLink>
      </section>
    </div>
    <section class="recent">
      <div class="between"><h2><Images/>校园相册</h2><RouterLink class="link" to="/album">查看全部</RouterLink></div>
      <div class="gallery">
        <RouterLink v-for="photo in latest" :key="photo.id" :to="'/album?view='+photo.id" class="shot">
          <img :src="photo.src" :alt="photo.title"/><span>{{photo.title}}</span>
        </RouterLink>
      </div>
    </section>
  </main>
</template>
