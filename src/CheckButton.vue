<script setup>
import {CalendarCheck,Check} from 'lucide-vue-next'
import {checked,busy,checkIn} from './state.js'
</script>
<template><button class="btn primary" :disabled="busy||checked" @click="checkIn"><Check v-if="checked"/><CalendarCheck v-else/>{{checked?'今日已打卡':busy?'打卡中…':'今日打卡'}}</button></template>
