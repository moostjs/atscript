<script setup lang="ts">
import SectionHead from './SectionHead.vue'

/** The strongest of each kind, and the page that leads to the rest. */
type Link = [text: string, href: string]
const GROUPS: Array<[title: string, all: string, links: Link[]]> = [
  [
    'Language',
    '/packages/typescript/interfaces-types',
    [
      ['Unions, intersections, arrays', '/packages/typescript/interfaces-types'],
      ['Types like string.email', '/packages/typescript/primitives'],
      ['Import one model into another', '/packages/typescript/imports-exports'],
      ['Annotate a type from another file', '/packages/typescript/ad-hoc-annotations'],
      ['Define your own basic types', '/packages/typescript/custom-primitives'],
      ['Translate labels and messages', '/packages/typescript/i18n'],
    ],
  ],
  [
    'At run time',
    '/packages/typescript/validation-reference',
    [
      ['Validate partial updates', '/packages/typescript/validation'],
      [
        'Error codes for your own messages',
        '/packages/typescript/validation-reference#error-codes',
      ],
      ['Faster, compiled validators', '/packages/typescript/compiled-validators'],
      ['Read labels and rules in code', '/packages/typescript/metadata-export'],
      ['Strict schemas for LLM tools', '/packages/typescript/json-schema#strict-llm-tool-schemas'],
      ['Send a type to the client as JSON', '/packages/typescript/serialization'],
    ],
  ],
  [
    'Tools',
    '/packages/typescript/installation',
    [
      ['Vite, Rollup, Webpack, esbuild', '/packages/typescript/build-setup'],
      ['VS Code extension', '/packages/vscode/'],
      ['Command line', '/packages/typescript/cli'],
      ['Use models in your tests', '/packages/typescript/testing-fixtures'],
      ['Request validation in Moost', '/packages/moost-validator/'],
      ['Configuration', '/packages/typescript/configuration'],
    ],
  ],
  [
    'Plugins',
    '/plugin-development/',
    [
      ['Annotations with their own checks', '/plugin-development/annotation-system'],
      ['New basic types', '/plugin-development/primitives-type-tags'],
      ['Generate code in another language', '/plugin-development/code-generation'],
      ['Hooks into the build', '/plugin-development/plugin-hooks'],
      ['Tests for plugins', '/plugin-development/testing-plugins'],
      ['How it works inside', '/plugin-development/architecture'],
    ],
  ],
]
</script>

<template>
  <section class="slant">
    <div class="inner">
      <SectionHead title="What else you get." />
      <div class="groups show">
        <div v-for="[title, all, links] in GROUPS" :key="title">
          <h3>{{ title }}</h3>
          <ul>
            <li v-for="[text, href] in links" :key="text">
              <a :href="href">{{ text }}</a>
            </li>
          </ul>
          <p class="links">
            <a :href="all"
              >See all<span class="visually-hidden"> of {{ title }}</span></a
            >
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 32px 40px;
}
h3 {
  padding-bottom: 10px;
  border-bottom: 3px solid var(--vp-c-brand-1);
  font-size: 20px;
  font-weight: 760;
}
ul {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}
li {
  margin: 0;
}
li a {
  display: block;
  padding: 4px 0;
  font-size: 15.5px;
  line-height: 1.45;
}
li a:hover {
  color: var(--vp-c-brand-1);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.links {
  margin: 10px 0 0;
  font-size: 15px;
}
@media (min-width: 960px) {
  .groups {
    grid-template-columns: repeat(4, 1fr);
  }
}
@media (max-width: 639px) {
  .groups {
    column-gap: 20px;
  }
  li a {
    font-size: 14px;
  }
}
</style>
