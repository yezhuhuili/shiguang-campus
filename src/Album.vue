<script setup>
import {computed,ref,onMounted,onUnmounted} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {Plus,X,Trash2,ChevronLeft,ChevronRight,ImagePlus,RefreshCw} from 'lucide-vue-next'
import {session,scenes,addPhoto,removePhoto,loadPhoto,notify} from './state.js'
import {compress} from './utils.js'
const route=useRoute(),router=useRouter()
const filter=ref('全部'),dialog=ref(),mode=ref(''),picked=ref(''),title=ref(''),preview=ref(''),file=ref(),busy=ref(false),error=ref('')
const list=computed(()=>filter.value==='我的照片'?session.photos:filter.value==='校园插画'?scenes:[...session.photos,...scenes])
const current=computed(()=>list.value.find(p=>p.id===picked.value))
const date=ms=>new Date(ms).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})
function show(name){error.value='';mode.value=name;if(!dialog.value.open)dialog.value.showModal()}
function view(id){picked.value=id;show('view')}
function step(n){
  const index=list.value.findIndex(p=>p.id===picked.value)
  picked.value=list.value[(index+n+list.value.length)%list.value.length].id
}
function release(){
  if(preview.value)URL.revokeObjectURL(preview.value)
  preview.value='';file.value=null;title.value='';mode.value=''
}
function close(){if(!busy.value)dialog.value.close()}
async function pick(e){
  const raw=e.target.files[0]
  if(!raw)return
  busy.value=true;error.value=''
  try{
    file.value=await compress(raw)
    if(preview.value)URL.revokeObjectURL(preview.value)
    preview.value=URL.createObjectURL(file.value)
    title.value=raw.name.replace(/\.[^.]+$/,'').slice(0,40)
  }catch(err){error.value=err.message}
  finally{busy.value=false;e.target.value=''}
}
async function commit(){
  if(busy.value)return
  busy.value=true;error.value=''
  try{
    if(mode.value==='add'){
      if(!file.value||!title.value.trim())throw Error('请选择图片并填写标题')
      await addPhoto(title.value.trim(),file.value)
      filter.value='我的照片';notify('已加入我的照片')
    }else{
      await removePhoto(current.value);notify('照片已删除')
    }
    dialog.value.close()
  }catch(e){error.value=e.message}
  finally{busy.value=false}
}
onMounted(()=>{
  if(list.value.some(p=>p.id===route.query.view)){view(route.query.view);router.replace('/album')}
})
onUnmounted(release)
</script>
<template>
  <main class="wrap content">
    <div class="between"><h1 class="page-title">校园相册</h1>
      <button class="btn primary" @click="show('add')"><Plus/>上传照片</button></div>
    <div class="filters">
      <button v-for="tab in ['全部','我的照片','校园插画']" :key="tab" :aria-pressed="filter===tab" @click="filter=tab">{{tab}}</button>
    </div>
    <div class="gallery album">
      <button class="shot" v-for="photo in list" :key="photo.id" @click="view(photo.id)">
        <img v-if="photo.src" :src="photo.src" :alt="photo.title"/><div v-else class="placeholder">{{photo.failed?'加载失败，点击重试':'加载中…'}}</div>
        <span>{{photo.title}}</span><small>{{photo.created?date(photo.created):'校园插画'}}</small>
      </button>
    </div>
    <div v-if="!list.length" class="empty panel"><ImagePlus/><h2>还没有照片</h2><p>上传第一张照片，留住今天的校园日常。</p></div>
    <dialog ref="dialog" :class="mode" @close="release" @cancel.prevent="close" @click.self="close" @keydown.left="mode==='view'&&step(-1)" @keydown.right="mode==='view'&&step(1)">
      <div class="dialog-inner">
        <button class="icon close" aria-label="关闭" @click="close"><X/></button>
        <template v-if="mode==='view' && current">
          <img v-if="current.src" :src="current.src" :alt="current.title" class="large"/>
          <button v-else class="placeholder" @click="loadPhoto(current)"><RefreshCw/>重新加载</button>
          <div class="between caption"><b>{{current.title}}</b>
            <div class="tools">
              <button v-if="current.created" aria-label="删除照片" class="icon danger" @click="show('delete')"><Trash2/></button>
              <button v-if="list.length>1" class="icon" aria-label="上一张" @click="step(-1)"><ChevronLeft/></button>
              <button v-if="list.length>1" class="icon" aria-label="下一张" @click="step(1)"><ChevronRight/></button>
            </div>
          </div>
        </template>
        <form v-else-if="mode" @submit.prevent="commit">
          <template v-if="mode==='add'">
            <h2>上传照片</h2>
            <label class="drop">
              <img v-if="preview" :src="preview" alt="待上传的照片"/>
              <template v-else><ImagePlus/>选择照片<small>JPG、PNG、WebP，最大 12 MB</small></template>
              <input type="file" aria-label="选择照片" :disabled="busy" accept="image/jpeg,image/png,image/webp" @change="pick"/>
            </label>
            <label for="title">照片标题</label>
            <div class="input"><input v-model="title" id="title" placeholder="写下这一刻" maxlength="40"/></div>
            <p class="hint">照片将压缩保存，已使用 {{session.photos.length}} / 30 个位置。</p>
          </template>
          <template v-else>
            <h2>删除这张照片？</h2>
            <p class="muted">删除后将无法恢复「{{current?.title}}」。</p>
          </template>
          <p v-if="error" class="error" role="alert">{{error}}</p>
          <div class="dialog-actions">
            <button type="button" class="btn outline" @click="close">取消</button>
            <button class="btn primary" :disabled="busy" :class="{red:mode==='delete'}">{{busy?'处理中…':mode==='add'?'保存照片':'确认删除'}}</button>
          </div>
        </form>
      </div>
    </dialog>
  </main>
</template>
