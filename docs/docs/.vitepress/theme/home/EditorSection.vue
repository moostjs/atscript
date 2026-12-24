<script setup lang="ts">
import vscode from '../icons/vscode.svg'
import SectionHead from './SectionHead.vue'
import BadgeSpec from './snippets/spec.md'
</script>

<template>
  <section class="slant">
    <div class="inner">
      <SectionHead
        title="Define your own annotations."
        line="Annotations are the @ lines that say more about a field. Add your own, and the editor completes and checks them like the built-in ones."
        more="/packages/typescript/custom-annotations"
        about="annotations of your own"
      />
      <div class="editor night show">
        <p class="bar"><img :src="vscode" alt="" />VS Code</p>
        <div class="pane">
          <p>atscript.config.js</p>
          <BadgeSpec />
        </div>
        <div class="pane">
          <p>product.as</p>
          <pre><code>export interface Product {
  <b>@shop.badge</b> '<span class="caret"></span>'
<span class="popup" aria-hidden="true"><span>New</span><span>Sale</span><span>Top</span></span>  code: string

  price: number.<u>positve</u>
<span class="problem">Unknown member "positve"</span>}</code></pre>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.editor {
  display: grid;
  overflow: hidden;
  border-radius: 14px;
  background: var(--vp-c-bg);
  box-shadow: 0 30px 60px -34px #1b1240;
}
.editor p {
  margin: 0;
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  background: #2a1f57;
  font-size: 14px;
  font-weight: 650;
}
.bar img {
  width: 20px;
  height: 20px;
}
.pane {
  min-width: 0;
  border-top: 1px solid var(--vp-c-divider);
}
.pane > p {
  padding: 12px 18px 0;
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
}
.pane pre {
  overflow: visible;
}
.pane:last-child code {
  font-size: 15px;
  line-height: 1.75;
}
b {
  color: #63d3e8;
}
.caret {
  display: inline-block;
  width: 2px;
  height: 1.2em;
  background: #fff;
  vertical-align: -0.2em;
}
.popup {
  display: grid;
  width: 11em;
  margin: 2px 0 10px 8.6em;
  overflow: hidden;
  border: 1px solid #6a58a8;
  border-radius: 6px;
  background: #33276a;
}
.popup span {
  padding: 1px 12px;
}
.popup span:first-child {
  background: #6d3be8;
  font-weight: 650;
}
u {
  text-decoration: underline wavy #ff6a8d 2px;
  text-underline-offset: 5px;
}
.problem {
  display: block;
  width: fit-content;
  margin: 6px 0 4px 2ch;
  padding: 2px 14px;
  border-radius: 6px;
  background: var(--check);
  font-size: 0.9em;
  font-weight: 650;
}
@media (max-width: 639px) {
  .popup {
    max-width: calc(100% - 3em);
    margin-left: 3em;
  }
}
@media (min-width: 900px) {
  .editor {
    grid-template-columns: 1fr 1fr;
  }
  .bar {
    grid-column: 1 / 3;
  }
  .pane:last-child {
    border-left: 1px solid var(--vp-c-divider);
  }
}
</style>
