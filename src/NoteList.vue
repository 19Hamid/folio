<script setup>
import { ref } from 'vue'
import { Sparkles, PanelLeft, Search, ArrowDownWideNarrow, Menu, FileText, Check, Plus, Pin } from '@lucide/vue'
import { active, status, loaded, conflict } from './notes.js'
import { collapsed, drawer, scope, sort, popup, query, smart, searchStatus, visible, exact,
  text, date, color, toggle, add, openNote, start } from './library.js'
const search=ref()
</script>
<template>
  <section aria-label="Notes" :inert="!!conflict || drawer">
    <header>
      <button v-if="collapsed" class="desktop" title="Show sidebar" @click="collapsed=false"><PanelLeft/></button>
      <button class="small" title="Menu" @click="drawer=true"><Menu/></button>
      <h1>{{scope}}</h1>
      <div class="wrap push" @click.stop>
        <button title="Sort notes" :aria-expanded="popup==='sort'" @click="toggle('sort')"><ArrowDownWideNarrow/></button>
        <div v-if="popup==='sort'" class="pop">
          <button v-for="s in ['Last edited','Oldest first','Title']" :key="s" @click="sort=s;popup=''">
            {{s}}<Check v-if="sort===s" class="push"/>
          </button>
        </div>
      </div>
      <button class="small" title="New note" :disabled="!loaded" @click="add()"><Plus/></button>
    </header>
    <div class="search">
      <Search/><input ref="search" v-model="query" type="search" placeholder="Search notes…" aria-label="Search notes">
      <button title="Search by meaning" :aria-pressed="smart" :class="{on:smart}" @click="smart=!smart;search.focus()"><Sparkles/></button>
    </div>
    <div v-if="smart" class="smart" role="status">{{searchStatus || 'Search by meaning · 34 MB on first use'}}</div>
    <div class="list">
      <button v-for="x in visible" :key="x.id" class="card" :class="{selected:active===x.id}" :aria-pressed="active===x.id" @click="openNote(x.id)">
        <b><Pin v-if="x.pinned" class="pin"/>{{x.title || 'Untitled'}}</b>
        <span>{{text(x).slice(0,180) || 'No additional text'}}</span>
        <span class="info"><i :style="{background:color(x.notebook)}"></i>{{x.notebook}}
          <time class="push">{{exact.has(x.id)?date(x.updated):'Related'}}</time>
        </span>
      </button>
      <div class="empty" v-if="!visible.length && !searchStatus.startsWith('Searching')">
        <FileText/>{{loaded ? (query?'No matching notes':'No notes here') : status}}
        <button v-if="!loaded && status.includes('Could')" @click="start">Retry</button>
        <button v-if="query" @click="query=''">Clear search</button>
      </div>
    </div>
  </section>
</template>
