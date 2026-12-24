<script setup lang="ts">
import { onMounted, ref } from 'vue'

/** A command for the terminal, with a button that copies it. The slot shows it with marked parts. */
const props = defineProps<{ command: string }>()

const copied = ref(false)
/** It copies with JavaScript only. */
const ready = ref(false)
onMounted(() => (ready.value = true))
let timer: ReturnType<typeof setTimeout> | undefined

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.command)
  } catch {
    return // The browser forbids it: the command can still be selected.
  }
  copied.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (copied.value = false), 1600)
}
</script>

<template>
  <div class="command night">
    <code
      ><i aria-hidden="true">$</i> <slot>{{ command }}</slot></code
    >
    <button v-show="ready" type="button" :aria-label="`Copy: ${command}`" @click="copy">
      {{ copied ? 'Copied' : 'Copy' }}
    </button>
    <p class="visually-hidden" role="status">{{ copied ? 'Copied' : '' }}</p>
  </div>
</template>

<style scoped>
.command {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 18px 18px 26px;
  border-radius: 14px;
  background: var(--vp-c-bg);
}
.landing .command code {
  font-family: var(--vp-font-family-mono);
  font-size: var(--command-size, clamp(13px, 1.5vw, 18px));
  overflow-wrap: anywhere;
}
i {
  color: var(--vp-c-text-2);
  font-style: normal;
}
.command :slotted(b) {
  color: var(--vp-c-brand-1);
}
button {
  flex: none;
  min-width: 82px;
  padding: 9px 14px;
  border-radius: 8px;
  background: var(--vp-c-brand-1);
  color: var(--vp-c-bg);
  font-size: 14px;
  font-weight: 700;
}
button:hover {
  background: #fff;
}
@media (max-width: 479px) {
  .command {
    padding: 14px 12px 14px 16px;
  }
}
</style>
