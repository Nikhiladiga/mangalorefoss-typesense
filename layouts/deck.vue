<script setup lang="ts">
defineProps<{
  tone?: 'blue' | 'lime' | 'pink'
  eyebrow?: string
  footLeft?: string
  footRight?: string
}>()
</script>

<template>
  <div class="slidev-layout deck" :class="`tone-${tone ?? 'blue'}`">
    <div class="ambient" aria-hidden="true">
      <span class="orb orb-a" />
      <span class="orb orb-b" />
      <span class="orb orb-c" />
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
