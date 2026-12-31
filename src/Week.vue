<script setup>
import {computed} from 'vue'
import {Check} from 'lucide-vue-next'
import {session} from './state.js'
import {shift} from './utils.js'
const days=computed(()=>Array.from({length:7},(_,i)=>shift(session.today,i-6)))
</script>
<template>
  <div class="week">
    <div v-for="day in days" :key="day" :class="{now:day===session.today,done:session.days.includes(day)}">
      <span>{{day===session.today?'今天':day.slice(5).replace('-','/')}}</span>
      <div><Check v-if="session.days.includes(day)" aria-label="已打卡"/><i v-else></i></div>
    </div>
  </div>
</template>
