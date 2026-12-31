<script setup>
import {ref,computed, onUnmounted} from 'vue'
import {Leaf,Flower2,CloudSun,Cherry,Bike,BookOpen,Coffee,Cat,RotateCcw,Timer,Trophy,Copy} from 'lucide-vue-next'
import {session,saveScore} from './state.js'
import {clock,deck} from './utils.js'
const faces=[Leaf,Flower2,CloudSun,Cherry,Bike,BookOpen,Coffee,Cat]
const labels=['叶子','花朵','晴天','樱桃','单车','书本','咖啡','小猫']
const size=ref(6),cards=ref([]),open=ref([]),matched=ref([]),moves=ref(0),seconds=ref(0)
const best=computed(()=>session.scores.find(s=>s.pairs===size.value))
const won=computed(()=>matched.value.length===size.value)
const error=ref(''),saving=ref(false)
let start, timer,flip
function stop(){clearInterval(timer);clearTimeout(flip)}
function reset(pairs){
  stop()
  start=0;size.value=pairs;cards.value=deck(pairs)
  open.value=[];matched.value=[];moves.value=0;seconds.value=0;error.value=''
}
function shown(i){return open.value.includes(i)||matched.value.includes(cards.value[i])}
function tick(){seconds.value=Math.min(86400,Math.max(1,Math.ceil((Date.now()-start)/1000)))}
async function save(){
  error.value='';saving.value=true
  try{await saveScore({pairs:size.value,moves:moves.value,seconds:seconds.value})}
  catch(e){error.value='成绩未保存，'+e.message}
  finally{saving.value=false}
}
function turn(i){
  if(shown(i)||open.value.length===2||won.value)return
  if(!start){start=Date.now();timer=setInterval(tick,250)}
  open.value.push(i)
  if(open.value.length===1)return
  moves.value++
  if(cards.value[open.value[0]]===cards.value[i]){
    matched.value.push(cards.value[i])
    open.value=[]
    if(won.value){tick();stop();save()}
  }else flip=setTimeout(()=>open.value=[],810)
}
reset(6)
onUnmounted(stop)
</script>
<template>
  <main class="wrap content game-page">
    <div class="between"><h1 class="page-title">记忆翻牌</h1><div class="segmented">
      <button v-for="n in [6,8]" :key="n" :disabled="saving" :aria-pressed="size===n" @click="size!==n&&reset(n)">{{n===6?'简单':'挑战'}} · {{n}} 对</button>
    </div></div>
    <section class="panel game-layout">
      <div class="board">
        <button v-for="(face,i) in cards" :key="i" :class="['tile','tone'+face,{shown:shown(i),paired:matched.includes(face)}]" :aria-label="shown(i)?labels[face]:'翻开第 '+(i+1)+' 张'" :disabled="shown(i)" @click="turn(i)">
          <span class="back"><Leaf/></span>
          <span class="front"><component :is="faces[face]"/></span>
        </button>
      </div>
      <aside>
        <h2>{{won?'全部配对成功！':'找出相同的图案'}}</h2>
        <p class="muted">{{won?'你用 '+moves+' 步完成了这次挑战。':'每次翻两张，配对成功的卡片会保留。翻开第一张开始计时。'}}</p>
        <div class="score"><Copy/>已配对 <b>{{matched.length}} / {{size}}</b></div>
        <div class="score"><RotateCcw/>翻牌步数 <b>{{moves}}</b></div>
        <div class="score"><Timer/>用时 <b>{{clock(seconds)}}</b></div>
        <div class="score trophy"><Trophy/>最佳 <b>{{best?best.moves+' 步 · '+clock(best.seconds):'暂无记录'}}</b></div>
        <p v-if="error" class="error" role="alert">{{error}} <button @click="save">重试</button></p>
        <button class="btn primary" :disabled="saving" @click="reset(size)"><RotateCcw/>{{won?'再玩一局':'重新开始'}}</button>
      </aside>
    </section>
  </main>
</template>
