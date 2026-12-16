<script setup>
import { computed } from 'vue'
import { CloudCheck, Ellipsis, ChevronRight, ChevronLeft, Maximize2, Minimize2, Download, Image,
  RotateCcw, ChevronDown, TriangleAlert, LoaderCircle, Files, Pin, Notebook, Trash2, Plus } from '@lucide/vue'
import Landscape from './Landscape.vue'
import Writer from './Writer.vue'
import { current as n, conflict, status, loaded, edit, flush, excess, revision } from './notes.js'
import { focus, reading, busy, popup, books, drawer, pin, add, ask, color, date, text, toggle, changeBook, download, trash } from './library.js'
const covers={hills:'Forest',sea:'Blue hour',dusk:'Sunset','':'No cover'}
const words=computed(()=>text(n.value).match(/\S+/g)?.length || 0)
const saveIcon=computed(()=>status.value==='Saved'?CloudCheck:status.value==='Saving…'?LoaderCircle:TriangleAlert)
function finishTitle(){
  const title=n.value.title.trim() || 'Untitled'
  if(!n.value.trashed && title!==n.value.title)n.value.title=title
}
</script>
<template>
  <main v-if="n" :inert="busy || !!conflict || drawer" :aria-busy="busy">
    <header>
      <button class="back" title="Back to notes" @click="reading=false;focus=false"><ChevronLeft/></button>
      <div class="crumb"><Notebook :color="color(n.notebook)"/>{{n.notebook}}<ChevronRight/><span>{{n.title || 'Untitled'}}</span></div>
      <button class="push saved" aria-live="polite" title="Save now" :class="{warning:saveIcon===TriangleAlert}" @click="flush">
        <component :is="saveIcon" :class="{spinning: saveIcon === LoaderCircle}" aria-hidden="true"/>{{status}}
      </button>
      <button v-if="!n.trashed" :title="n.pinned?'Unpin':'Pin'" :class="{accent:n.pinned}" @click="pin">
        <Pin :fill="n.pinned?'currentColor':'none'"/>
      </button>
      <button class="wide" title="Focus mode" :aria-pressed="focus" @click="focus=!focus"><component :is="focus?Minimize2:Maximize2"/></button>
      <div class="wrap" @click.stop>
        <button title="Note options" :aria-expanded="popup==='more'" @click="toggle('more')"><Ellipsis/></button>
        <div class="pop" v-if="popup==='more'">
          <button v-if="!n.trashed" @click="toggle('cover')"><Image/>Change cover</button>
          <button @click="download"><Download/>Export text</button>
          <button class="danger" @click="ask(n.trashed?'Delete forever':'Move to trash')">
            <Trash2/>{{n.trashed?'Delete forever':'Move to trash'}}
          </button>
        </div>
        <div class="pop" v-if="popup==='cover'">
          <button v-for="(label,c) in covers" :key="c" @click="edit({cover:c});popup=''">{{label}}</button>
        </div>
      </div>
    </header>
    <div v-if="excess" class="limit" role="alert">
      <span>Note body exceeds 60,000 characters by {{excess.toLocaleString('en-US')}} including formatting. Shorten it to save.</span>
      <button @click="download">Export text</button><button @click="ask('Discard changes')">Discard changes</button>
    </div>
    <article>
      <div class="paper">
        <div v-if="n.trashed" class="restore">This note is in the trash.<button @click="trash"><RotateCcw/>Restore</button></div>
        <Landscape v-if="n.cover" class="cover" :class="n.cover"/>
        <input class="title" aria-label="Note title" placeholder="Untitled" :value="n.title" maxlength="160" :readonly="n.trashed"
          @input="edit({title:$event.target.value})" @blur="finishTitle" @keydown.enter.exact.prevent="$el.querySelector('.tiptap').focus()">
        <div class="meta">
          <div class="wrap" @click.stop>
            <button class="badge" :disabled="n.trashed" :aria-expanded="popup==='book'" @click="toggle('book')">
              <i :style="{background:color(n.notebook)}"></i>{{n.notebook}}<ChevronDown/>
            </button>
            <div class="pop left" v-if="popup==='book'">
              <button v-for="b in books" :key="b" @click="changeBook(b)">{{b}}</button>
              <button @click="ask('Move to new notebook')"><Plus/>New notebook</button>
            </div>
          </div>
          <span>{{date(n.updated,true)}}</span><span>·</span><span>{{words}} words</span>
        </div>
        <Writer :key="n.id+revision+n.trashed" :note="n" @change="edit"/>
      </div>
    </article>
  </main>
  <main v-else class="empty">
    <button class="back" @click="reading=false">Back to notes</button><Files/>
    {{loaded?'Select a note to start writing':status}}
    <button v-if="loaded" class="primary" @click="add()"><Plus/>New note</button>
  </main>
</template>
