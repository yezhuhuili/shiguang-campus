<script setup>
import {computed, ref, watch} from 'vue'
import {useRouter,useRoute} from 'vue-router'
import {Eye,EyeOff,LockKeyhole,UserRound,IdCard,Compass,CircleAlert} from 'lucide-vue-next'
import {guest,login,notify,scenes} from './state.js'
import {api} from './api.js'
import campus from './campus/assets/campus.webp'
import Brand from './Brand.vue'

const router=useRouter(),route=useRoute()
const signup=computed(()=>route.path==='/register')
const id=ref(''),name=ref(''),password=ref(''),again=ref(''),show=ref(false),loading=ref(false),error=ref('')
const pictures=[{src:campus,title:'钟楼下的晴天'},scenes[2],scenes[3],scenes[0]]
const slide=ref(0)
watch(signup,()=>{error.value='';password.value='';again.value='';show.value=false})
async function submit(){
  if(loading.value)return
  if(!/^\d{6,16}$/.test(id.value))return error.value='学号应为 6 至 16 位数字'
  if(signup.value && !name.value)return error.value='请输入姓名或昵称'
  if(!password.value.trim() || password.value.length<8)return error.value='密码至少需要 8 位，不能全为空格'
  if(signup.value && password.value!==again.value)return error.value='两次输入的密码不一致'
  loading.value=true;error.value=''
  try{
    const form={student_id:id.value,password:password.value}
    if(signup.value){
      await api.register({...form,name:name.value})
      await router.replace('/login')
      notify('注册成功，请使用刚才的密码登录')
    }else{
      await login(form)
      await router.replace('/')
    }
  }catch(e){error.value=e.message}
  finally{loading.value=false}
}
function experience(){guest();router.replace('/')}
</script>

<template>
  <main class="auth">
    <section class="cover" aria-label="校园风景">
      <img :src="pictures[slide].src" :alt="pictures[slide].title" :class="{tower:slide===0}" />
      <div class="cover-copy">
        <p>把校园时光，慢慢收藏。</p>
        <div class="slide-dots">
          <button v-for="(item,i) in pictures" :key="i" :aria-label="item.title" :aria-pressed="slide===i" @click="slide=i"></button>
        </div>
      </div>
    </section>
    <section class="auth-pane">
      <div class="auth-card">
        <Brand/>
        <h1>{{ signup?'创建账号':'欢迎回来' }}</h1>
        <p class="muted">{{ signup?'注册后，开启你的校园手记。':'登录账号，继续记录你的校园生活。' }}</p>
        <form @submit.prevent="submit" novalidate @input="error=''">
          <label for="student">学号</label>
          <div class="input"><IdCard/><input id="student" v-model.trim="id" inputmode="numeric" maxlength="16" autocomplete="username" placeholder="请输入学号"/></div>
          <template v-if="signup">
            <label for="name">姓名或昵称</label>
            <div class="input"><UserRound/><input id="name" v-model.trim="name" maxlength="20" autocomplete="nickname" placeholder="你希望我们怎么称呼你"/></div>
          </template>
          <label for="password">密码</label>
          <div class="input"><LockKeyhole/><input id="password" v-model="password" :type="show?'text':'password'" :autocomplete="signup?'new-password':'current-password'" maxlength="72" :placeholder="signup?'请输入 8 至 72 位密码':'请输入密码'"/>
            <button type="button" class="icon" :aria-label="show?'隐藏密码':'显示密码'" @click="show=!show"><EyeOff v-if="show"/><Eye v-else/></button>
          </div>
          <template v-if="signup">
            <label for="again">确认密码</label>
            <div class="input"><LockKeyhole/><input id="again" v-model="again" :type="show?'text':'password'" autocomplete="new-password" maxlength="72" placeholder="请再次输入密码"/></div>
          </template>
          <p v-if="error" class="error" role="alert"><CircleAlert/>{{ error }}</p>
          <button class="btn primary submit" :disabled="loading">{{loading?'请稍候…':signup?'注册':'登录'}}</button>
          <button v-if="!signup" type="button" class="btn outline" :disabled="loading" @click="experience"><Compass/>访客体验</button>
        </form>
        <p class="switch">{{signup?'已经有账号？':'还没有账号？'}} <RouterLink :to="signup?'/login':'/register'">{{signup?'返回登录':'立即注册'}}</RouterLink></p>
      </div>
    </section>
  </main>
</template>
