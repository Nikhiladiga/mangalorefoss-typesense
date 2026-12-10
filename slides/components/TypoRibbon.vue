<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

// Queries flow along one wave. Crossing the scan line swaps each typo for its fix.
const props = withDefaults(defineProps<{
  pairs: [string, string][] // [typed, corrected]
  label?: string
  speed?: number // px per second along the wave
}>(), { label: 'typo tolerance', speed: 60 })

// Monospace + equal padding keeps both streams the same width, so each word changes in place at the line.
const gap = '   ·   '
const cells = props.pairs.map(([typed, fixed]) => [typed, fixed].map(s => s.padEnd(Math.max(typed.length, fixed.length))))
const typedUnit = cells.map(c => c[0]).join(gap) + gap
const fixedUnit = cells.map(c => c[1]).join(gap) + gap

const wave = ref<SVGPathElement>()
const probe = ref<SVGTextElement>()
const typed = ref(typedUnit)
const fixed = ref(fixedUnit)
const offset = ref(0)
let frame = 0

onMounted(async () => {
  await document.fonts.ready
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let unit = 0
  let start = 0
  const tick = (now: number) => {
    // Slidev mounts upcoming slides hidden, where text measures 0: wait until this slide shows.
    if (!unit) {
      unit = probe.value!.getComputedTextLength()
      if (unit) {
        // Cover the wave plus one unit, so shifting by one unit loops seamlessly.
        const reps = Math.ceil(wave.value!.getTotalLength() / unit) + 1
        typed.value = typedUnit.repeat(reps)
        fixed.value = fixedUnit.repeat(reps)
        offset.value = -unit / 2
        start = now
        if (still)
          return
      }
    }
    else {
      offset.value = (((now - start) / 1000 * props.speed) % unit) - unit
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <svg class="stream" viewBox="0 0 960 300" role="img" :aria-label="pairs.map(p => `${p[0]} becomes ${p[1]}`).join(', ')">
    <defs>
      <path id="typo-wave" ref="wave" d="M -60 190 C 120 60 300 60 480 150 S 840 240 1020 110" />
      <clipPath id="typo-before"><rect x="-100" y="0" width="580" height="300" /></clipPath>
      <clipPath id="typo-after"><rect x="480" y="0" width="580" height="300" /></clipPath>
    </defs>
    <text ref="probe" class="probe">{{ typedUnit }}</text>
    <use href="#typo-wave" class="guide" />
    <text class="typed" clip-path="url(#typo-before)"><textPath href="#typo-wave" :startOffset="offset">{{ typed }}</textPath></text>
    <text class="fixed" clip-path="url(#typo-after)"><textPath href="#typo-wave" :startOffset="offset">{{ fixed }}</textPath></text>
    <line x1="480" y1="44" x2="480" y2="260" class="line" />
    <foreignObject x="380" y="4" width="200" height="38">
      <div class="chip">{{ label }}</div>
    </foreignObject>
  </svg>
</template>

<style scoped>
.stream { display: block; width: calc(100% + 112px); margin: 0 -56px; overflow: visible; }
.probe { visibility: hidden; }
.probe, .typed, .fixed { font: 600 22px var(--mono); white-space: pre; }
.guide { fill: none; stroke: var(--hard); stroke-opacity: 0.5; stroke-width: 2; stroke-dasharray: 2 8; }
.typed { fill: var(--paper); opacity: 0.55; }
.fixed { fill: var(--lime); }
.line { stroke: var(--hard); stroke-width: 3; }
.chip { width: max-content; margin: 0 auto; padding: 7px 12px; border: 2px solid var(--hard); border-radius: 999px; box-shadow: var(--shadow-sm); background: var(--lime); color: var(--pink); font: 600 11px/1 var(--mono); letter-spacing: 0.14em; text-transform: uppercase; }
</style>
