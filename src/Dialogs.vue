<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { current, conflict, excess } from './notes.js'
import { modal, busy, books, views, error, download, add, recover, changeBook, purge, trash } from './library.js'
const dialog=ref(), name=ref('')
const heading=computed(()=>conflict.value?'Review unsaved changes':modal.value)
const duplicate=computed(()=>[...books.value,...views].some(b=>b.toLowerCase()===name.value.toLowerCase()))
const actions={'Delete forever':purge,'Discard changes':()=>recover(false),'Move to trash':trash}
watch(heading,async value=>{
  name.value=''
  await nextTick()
  if(value && !dialog.value.open)dialog.value.showModal()
  if(!value)dialog.value.close()
})
</script>
<template>
  <dialog ref="dialog" aria-labelledby="heading" @cancel.prevent="!conflict && !busy && (modal='')">
    <h2 id="heading">{{heading}}</h2>
    <div v-if="conflict" class="overlay">
      <p>Draft: <b>{{current.title || 'Untitled'}}</b></p>
      <p>{{conflict.deleted?'The original was deleted.':'Another version was saved as “'+conflict.title+'”.'}}</p>
      <p v-if="excess">The draft exceeds the 60,000 character limit including formatting. Export it before discarding.</p>
      <div class="actions">
        <button @click="download">Export text</button>
        <button :disabled="busy" @click="recover(false)">Discard draft</button>
        <button v-if="!excess" class="primary" :disabled="busy" @click="recover(true)">Save a copy</button>
      </div>
    </div>
    <form v-else-if="modal.includes('notebook')" @submit.prevent="modal==='New notebook'?add(name):changeBook(name)">
      <p v-if="modal==='New notebook'">Create a notebook with its first note.</p>
      <input v-model.trim="name" maxlength="32" placeholder="Notebook name" aria-label="Notebook name" required autofocus>
      <p v-if="duplicate">That name is already in use.</p>
      <div class="actions">
        <button type="button" @click="modal=''">Cancel</button>
        <button class="primary" :disabled="busy || !name || duplicate">Create</button>
      </div>
    </form>
    <template v-else-if="modal==='Keyboard shortcuts'">
      <p>Ctrl / ⌘ + Enter　 New note</p><p>Ctrl / ⌘ + K　　　 Search</p><p>Ctrl / ⌘ + S　　　 Save now</p>
      <button class="primary" @click="modal=''">Done</button>
    </template>
    <template v-else-if="modal">
      <p>“{{current?.title}}”<br>{{modal==='Move to trash'?'You can restore this note from Trash.':'This cannot be undone.'}}</p>
      <div class="actions">
        <button @click="modal=''">Cancel</button>
        <button class="red" :disabled="busy" @click="actions[modal]()">{{modal}}</button>
      </div>
    </template>
    <p v-if="error" role="alert">{{error}}</p>
  </dialog>
</template>
