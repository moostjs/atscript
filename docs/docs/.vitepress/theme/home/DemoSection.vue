<script setup lang="ts">
import react from '../icons/react.svg'
import typescript from '../icons/typescript.svg'
import vue from '../icons/vue.svg'
import CommandLine from './CommandLine.vue'
import SectionHead from './SectionHead.vue'

const REPO = 'https://github.com/moostjs/'

const JAVA = '/atscript-java-logo.svg'

/** The same application four times: its server and its page, what it needs to run, its repository. */
const DEMOS = [
  ['Node and Vue', 'Node 22.18 or later, no database server', [typescript, vue], 'atscript-vue-demo'],
  [
    'Node and React',
    'Node 22.18 or later, no database server',
    [typescript, react],
    'atscript-react-demo',
  ],
  ['Spring Boot and Vue', 'JDK 17 or later, no database server', [JAVA, vue], 'atscript-java-demo'],
  [
    'Spring Boot and React',
    'JDK 17 or later, no database server',
    [JAVA, react],
    'atscript-java-react-demo',
  ],
] as const

/** A real page of the application for each colour scheme. A small screen gets the middle of it. */
const SHOTS = [
  [
    'light',
    'products-light',
    'The products page of the demo: a table of teas with their code, category, origin and stock, with a search and filters above it',
  ],
  [
    'dark',
    'dashboard-dark',
    'The dashboard of the demo: open orders, shipped orders and a chart of the sales by category',
  ],
] as const

const START = `git clone ${REPO}atscript-vue-demo && cd atscript-vue-demo && npm install && npm run dev`
</script>

<template>
  <section class="slant">
    <div class="inner">
      <SectionHead
        title="Run a whole app yourself."
        line="A tea trader’s back office with tables, forms, roles, sign-in and an order that waits for approval. All four versions share the same product and order models."
      />
      <div class="browser show">
        <p aria-hidden="true"><i></i><i></i><i></i><span>localhost:8080</span></p>
        <picture v-for="[scheme, file, alt] in SHOTS" :key="scheme" :class="scheme">
          <source
            media="(max-width: 639px)"
            :srcset="`/demo/${file}-small.webp`"
            width="560"
            height="490"
          />
          <img :src="`/demo/${file}.webp`" :alt="alt" width="1360" height="490" loading="lazy" />
        </picture>
      </div>
      <ul>
        <li v-for="[name, needs, logos, repo] in DEMOS" :key="repo">
          <span class="logos"><img v-for="logo in logos" :key="logo" :src="logo" alt="" /></span>
          <div>
            <h3>
              <a :href="REPO + repo">{{ name }}</a>
            </h3>
            <p>{{ needs }}</p>
          </div>
        </li>
      </ul>
      <p class="caption">
        Start the version with Node and Vue, open localhost:8080 and sign in as one of three people.
      </p>
      <CommandLine :command="START" />
    </div>
  </section>
</template>

<style scoped>
.landing .slant {
  padding-bottom: 88px;
}
.browser {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg);
  box-shadow: 0 30px 60px -30px color-mix(in srgb, #471aec 60%, transparent);
}
.browser p {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  padding: 9px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.browser i {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--vp-c-text-1) 20%, transparent);
}
.browser span {
  margin-left: 12px;
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 22px;
}
.browser img {
  display: block;
  width: 100%;
  height: auto;
}
/* A lazy picture that is not displayed is not loaded. */
.dark .browser .light,
html:not(.dark) .browser .dark {
  display: none;
}
ul {
  display: grid;
  gap: 16px;
  margin: 28px 0 0;
  padding: 0;
  list-style: none;
}
li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 0;
  padding: 16px 20px;
  border-radius: 14px;
  background: var(--vp-c-bg);
  transition: background-color 0.2s;
}
li:hover {
  background: color-mix(in srgb, var(--vp-c-brand-1) 14%, var(--vp-c-bg));
}
.logos {
  display: flex;
  flex: none;
  gap: 6px;
}
li img {
  box-sizing: border-box;
  width: 48px;
  height: 48px;
  padding: 8px;
  border-radius: 12px;
  background: #fff;
  object-fit: contain;
}
h3 {
  font-size: 19px;
  font-weight: 760;
  line-height: 1.25;
}
/* The whole card is the link. */
h3 a::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 14px;
}
li p {
  margin: 4px 0 0;
  color: var(--vp-c-text-2);
  font-size: 14.5px;
  line-height: 1.4;
}
.caption {
  margin: 28px 0 10px;
  font-size: 15.5px;
}
.command {
  --command-size: clamp(12.5px, 1.05vw, 14.5px);
}
@media (min-width: 768px) {
  ul {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
