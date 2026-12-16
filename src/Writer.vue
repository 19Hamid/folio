<script setup>
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Undo2,
  Redo2,
  Heading2,
  Code,
} from '@lucide/vue'
const props = defineProps(['note'])
const emit = defineEmits(['change'])
const editor = useEditor({
  extensions: [
    StarterKit.configure({ link: false, heading: { levels: [2] } }),
    TaskList,
    TaskItem,
    Placeholder.configure({ placeholder: 'Start writing…' }),
  ],
  content: props.note.content,
  editable: !props.note.trashed,
  editorProps: {
    attributes: { 'aria-label': 'Note content', role: 'textbox', 'aria-multiline':'true' },
  },
  onUpdate: ({ editor }) => emit('change', { content: editor.getHTML() }),
})
const tools = [
  ['Heading', Heading2, 'toggleHeading', 'heading', { level: 2 }],
  ['Bold', Bold, 'toggleBold', 'bold'],
  ['Italic', Italic, 'toggleItalic', 'italic'],
  ['Underline', Underline, 'toggleUnderline', 'underline'],
  ['Strike', Strikethrough, 'toggleStrike', 'strike'],
  ['Bullet list', List, 'toggleBulletList', 'bulletList'],
  ['Numbered list', ListOrdered, 'toggleOrderedList', 'orderedList'],
  ['Checklist', ListChecks, 'toggleTaskList', 'taskList'],
  ['Quote', Quote, 'toggleBlockquote', 'blockquote'],
  ['Code', Code, 'toggleCode', 'code'],
  ['Undo', Undo2, 'undo'],
  ['Redo', Redo2, 'redo'],
]
</script>
<template>
  <div class="tools" v-if="editor && !note.trashed">
    <template
      v-for="([label, icon, action, name, args], i) in tools"
      :key="label"
    >
      <i v-if="[1, 5, 8, 10].includes(i)"></i>
      <button
        :title="label" :aria-pressed="name ? editor.isActive(name) : undefined"
        :class="{ on: name && editor.isActive(name), push: i === 10 }"
        @mousedown.prevent
        @click="editor.chain().focus()[action](args).run()"
      >
        <component :is="icon" />
      </button>
    </template>
  </div>
  <EditorContent :editor="editor" />
</template>
