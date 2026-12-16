<script setup>
import { PanelLeft, Plus, Files, Pin, Trash2, Notebook, Sun, Moon, X, Keyboard } from '@lucide/vue'
import { loaded,conflict } from './notes.js'
import { scope,views,books,color,count,select,dark,drawer,collapsed,theme,add,ask,busy } from './library.js'
const icons=[Files,Pin,Trash2]
</script>
<template>
  <div v-if="drawer" class="shade" @click="drawer=false"></div>
  <aside aria-label="Notebooks and filters" :inert="!!conflict">
    <div class="brand">
      <img src="/mark.svg" alt="">Folio
      <button title="Collapse sidebar" class="push desktop" @click="collapsed=true"><PanelLeft/></button>
      <button class="small push" title="Close menu" @click="drawer=false"><X/></button>
    </div>
    <button class="primary new" :disabled="!loaded||busy" @click="add()"><Plus/>New note<small class="push">Ctrl ↵</small></button>
    <button v-for="(s,i) in views" :key="s" class="nav" :class="{on:scope===s}" :aria-pressed="scope===s" @click="select(s)">
      <component :is="icons[i]"/>{{s}}<small class="push">{{count(s)}}</small>
    </button>
    <div class="section">Notebooks
      <button class="push" title="New notebook" :disabled="!loaded" @click="ask('New notebook')"><Plus/></button>
    </div>
    <div class="booklist">
      <button v-for="b in books" :key="b" class="nav" :class="{on:scope===b}" :aria-pressed="scope===b" @click="select(b)">
        <Notebook :color="color(b)"/><span>{{b}}</span><small class="push">{{count(b)}}</small>
      </button>
    </div>
    <div class="foot">
      <button class="nav" @click="theme"><component :is="dark?Sun:Moon"/>{{dark?'Light':'Dark'}} mode</button>
      <button class="nav" @click="ask('Keyboard shortcuts')"><Keyboard/>Shortcuts</button>
    </div>
  </aside>
</template>
