<script setup lang="ts">
import CommandLine from './CommandLine.vue'
import SectionHead from './SectionHead.vue'
</script>

<template>
  <section>
    <div class="inner split">
      <SectionHead
        title="Teach your AI assistant Atscript."
        line="One command gives Claude Code, Cursor, Windsurf or Codex the instructions for writing Atscript models."
      >
        <a href="https://skills.sh">What are agent skills?</a>
        <a href="/llms.txt" target="_self">The docs as llms.txt</a>
      </SectionHead>
      <div>
        <CommandLine command="npx skills add moostjs/atscript"
          >npx skills add <b>moostjs/atscript</b></CommandLine
        >
        <ul>
          <li v-for="agent in ['Claude Code', 'Cursor', 'Windsurf', 'Codex']" :key="agent">
            {{ agent }}
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 28px;
  margin: 16px 0 0;
  padding: 0 0 0 26px;
  list-style: none;
}
li {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 15px;
  font-weight: 600;
}
@media (max-width: 479px) {
  ul {
    padding-left: 16px;
  }
}
</style>
