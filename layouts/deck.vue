<script setup lang="ts">
type Star = { shape: 'sparkle' | 'star' | 'burst', x: number, y: number, size: number, spin?: number, reverse?: boolean }

defineProps<{
  tone?: 'blue' | 'lime' | 'pink'
  eyebrow?: string
  footLeft?: string
  footRight?: string
  stars?: Star[] // slide-canvas px; drawn behind the content
}>()

// Alternating outer/inner radii around a 100×100 box.
const points = (tips: number, outer: number, inner: number) => Array.from({ length: tips * 2 }, (_, i) => {
  const r = i % 2 ? inner : outer
  const a = Math.PI * i / tips - Math.PI / 2
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`
}).join(' ')
const polygons = { star: points(5, 48, 21), burst: points(12, 48, 35) }
</script>

<template>
  <div class="slidev-layout deck" :class="`tone-${tone ?? 'blue'}`">
    <div class="ambient" aria-hidden="true">
      <svg
        v-for="(s, i) in stars" :key="i" class="deco" viewBox="0 0 100 100"
        :style="{ left: `${s.x}px`, top: `${s.y}px`, width: `${s.size}px`, height: `${s.size}px`, '--spin': `${s.spin ?? 26}s`, '--dir': s.reverse ? 'reverse' : 'normal' }"
      >
        <path v-if="s.shape === 'sparkle'" d="M50 2C54 34 66 46 98 50C66 54 54 66 50 98C46 66 34 54 2 50C34 46 46 34 50 2Z" />
        <polygon v-else :points="polygons[s.shape]" />
      </svg>
    </div>
    <div class="deck-body">
      <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
      <slot />
    </div>
    <footer class="deck-foot">
      <span>{{ footLeft }}</span>
      <span>{{ footRight }}</span>
      <span class="page">{{ String($page).padStart(2, '0') }}</span>
    </footer>
  </div>
</template>
