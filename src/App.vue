<script setup>
import { onMounted, nextTick } from 'vue'
import { X } from '@lucide/vue'
import { loaded, conflict, flush, remaining } from './notes.js'
import { dark, collapsed, focus, reading, drawer, popup, modal, busy, error, start, add, resume } from './library.js'
import { storageWarning } from './storage.js'
import Navigation from './Navigation.vue'
import NoteList from './NoteList.vue'
import Editor from './Editor.vue'
import Dialogs from './Dialogs.vue'

onMounted(start)
matchMedia('(min-width:1021px)').addEventListener('change',()=>drawer.value=false)
matchMedia('(max-width:760px)').addEventListener('change',()=>focus.value=false)
window.addEventListener('online',flush)
document.addEventListener('visibilitychange',()=>{ if(document.hidden)flush() })
window.addEventListener('keydown',e=>{
  if(modal.value || conflict.value || busy.value)return
  const key=e.key.toLowerCase()
  if(key==='escape'){
    popup.value=''
    drawer.value=focus.value=false
  }
  if(!(e.ctrlKey || e.metaKey) || !['k','s','enter'].includes(key))return
  e.preventDefault()
  if(key==='k'){
    focus.value=reading.value=drawer.value=false
    nextTick(()=>document.querySelector('.search input')?.focus())
  }else if(key==='s')flush()
  else if(loaded.value)add()
})
</script>
<template>
  <div class="app" :class="{dark,collapsed,focus,reading,drawer}" @click="popup=''">
    <Navigation/>
    <NoteList/>
    <Editor/>
    <Dialogs/>
    <button v-if="error && !modal && !conflict" class="toast" role="alert" @click="error=''">{{error}}<X/></button>
    <button v-else-if="storageWarning" class="toast" @click="storageWarning=''">{{storageWarning}}<X/></button>
    <button v-else-if="remaining && !conflict && !busy" class="toast" @click="resume">Recover next draft ({{remaining}})</button>
  </div>
</template>
