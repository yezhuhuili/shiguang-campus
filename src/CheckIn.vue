<script setup>
import {ref,computed} from 'vue'
import {ChevronLeft,ChevronRight,Check,CalendarDays} from 'lucide-vue-next'
import {session,consecutive} from './state.js'
import {weekday,shift} from './utils.js'
import CheckButton from './CheckButton.vue'
import Week from './Week.vue'
import campus from './campus/assets/campus.webp'
const month=ref(session.today.slice(0,7))
const start=computed(()=>month.value+'-01')
const last=computed(()=>shift(shift(start.value,32).slice(0,7)+'-01',-1))
const days=computed(()=>Array.from({length:Number(last.value.slice(-2))},(_,i)=>shift(start.value,i)))
const count=computed(()=>days.value.filter(d=>session.days.includes(d)).length)
function move(n){month.value=shift(start.value,n<0?-1:32).slice(0,7)}
</script>
<template>
  <main class="wrap content">
    <h1 class="page-title">每日打卡</h1>
    <div class="check-layout">
      <section class="panel stats">
        <img :src="campus" alt="校园钟楼"/>
        <h2>连续打卡 {{consecutive}} 天</h2>
        <p class="muted">累计打卡 {{session.days.length}} 天 · 每天 00:00 更新（北京时间）</p>
        <CheckButton/>
        <h3>最近七天</h3><Week/>
      </section>
      <section class="panel calendar">
        <div class="between"><h2><CalendarDays/>{{month.replace('-','年')}}月</h2>
          <div class="tools">
            <button class="icon" aria-label="上个月" @click="move(-1)"><ChevronLeft/></button>
            <button class="link" @click="month=session.today.slice(0,7)">本月</button>
            <button class="icon" aria-label="下个月" :disabled="month>=session.today.slice(0,7)" @click="move(1)"><ChevronRight/></button>
          </div>
        </div>
        <div class="grid-days">
          <span v-for="w in '一二三四五六日'" :key="w">{{w}}</span>
          <i v-for="n in weekday(start)" :key="n"></i>
          <div v-for="day in days" :key="day" :class="{marked:session.days.includes(day),today:day===session.today,future:day>session.today}">
            {{Number(day.slice(-2))}}<Check v-if="session.days.includes(day)" aria-label="已打卡"/>
          </div>
        </div>
        <div class="calendar-bottom"><span><Check/>已打卡</span>本月已打卡 {{count}} 天</div>
      </section>
    </div>
  </main>
</template>
