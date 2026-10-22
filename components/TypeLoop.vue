<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{
  words: string[]
  speed?: number // ms per typed character
  hold?: number // ms a finished word stays before it is erased
}>(), { speed: 90, hold: 1800 })

const text = ref(props.words[0])
let timer: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  let word = 0
  let length = 0
  let erasing = false
  text.value = ''
  const tick = () => {
    const current = props.words[word]
    length += erasing ? -1 : 1
    text.value = current.slice(0, length)
    let wait = erasing ? props.speed / 2 : props.speed
    if (!erasing && length === current.length) {
      erasing = true
      wait = props.hold
    }
    else if (erasing && length === 0) {
      erasing = false
      word = (word + 1) % props.words.length
      wait = 450
    }
    timer = setTimeout(tick, wait)
  }
  timer = setTimeout(tick, 700)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <span class="type-loop">{{ text }}<span class="caret" aria-hidden="true" /></span>
</template>
