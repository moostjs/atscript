<script setup lang="ts">
import { results } from '../validatorBenchData'
import SectionHead from './SectionHead.vue'

/** The engines that can be compared by name; the page behind the link has all of them. */
const ENGINES = [
  ['typebox-compiled', 'TypeBox, compiled'],
  ['atscript-compiled', 'Atscript, compiled'],
  ['ajv', 'Ajv, compiled'],
  ['zod-compiled', 'Zod, compiled'],
  ['atscript', 'Atscript'],
  ['zod', 'Zod'],
  ['class-validator', 'class-validator'],
] as const
const cell = results.passthrough['valid-order']
const most = Math.max(...ENGINES.map(([engine]) => cell[engine]))
const bars = ENGINES.map(([engine, name]) => ({
  engine,
  name,
  width: `${(cell[engine] / most) * 100}%`,
  text:
    cell[engine] >= 1e6
      ? `${(cell[engine] / 1e6).toFixed(2)}M`
      : `${Math.round(cell[engine] / 1e3)}k`,
}))
</script>

<template>
  <section>
    <div class="inner">
      <SectionHead
        title="Reject bad data with clear errors."
        line="Every model comes with a validator. It says which field is wrong and why, and TypeScript knows the type of the data that passes."
        more="/packages/typescript/validation-comparison"
        about="validation and how the speed was measured"
      />
      <div class="sides show">
        <div class="gate">
          <pre class="bad"><code>{ id: 7, plan: "pro",
  email: <mark>"mira@"</mark>,
  name: <mark>"M"</mark> }</code></pre>
          <pre class="good"><code>{ id: 7, plan: "pro",
  email: "mira@okapi.example",
  name: "Mira" }</code></pre>
          <b class="wall">User.validator()</b>
          <div class="out bad">
            <p><b>email</b> Invalid email format.</p>
            <p><b>name</b> Expected minimum length of 2 characters, got 1 characters</p>
          </div>
          <div class="out good">
            <p>Passed. TypeScript now knows:</p>
            <code>data is User</code>
          </div>
        </div>
        <figure>
          <figcaption>Valid orders checked per second (more is better)</figcaption>
          <dl>
            <div
              v-for="bar in bars"
              :key="bar.engine"
              :class="{ own: bar.engine.startsWith('atscript') }"
            >
              <dt>{{ bar.name }}</dt>
              <dd><i :style="{ width: bar.width }"></i>{{ bar.text }}</dd>
            </div>
          </dl>
          <p>
            Compiled: the checks are generated as code for each model. In Atscript you turn this on
            with one option. Measured on one laptop.
          </p>
        </figure>
      </div>
    </div>
  </section>
</template>

<style scoped>
.sides {
  display: grid;
  gap: 40px;
}
.sides > * {
  min-width: 0;
}
/* Data comes from the left. */
.gate {
  display: grid;
  gap: 14px;
}
.landing .gate pre {
  padding: 14px 0;
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}
.landing .gate pre code {
  font-size: 13px;
}
mark {
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--check);
  color: #fff;
}
.wall {
  display: grid;
  place-items: center;
  padding: 10px;
  border-radius: 10px;
  background: #471aec;
  color: #fff;
  font-family: var(--vp-font-family-mono);
  font-size: 15px;
}
.out {
  padding: 14px 18px;
  border-radius: 12px;
  background: var(--check);
  color: #fff;
  font-size: 14px;
  line-height: 1.45;
}
.out p {
  margin: 0;
}
.out p + p {
  margin-top: 8px;
}
.out b {
  font-family: var(--vp-font-family-mono);
}
.out.good {
  display: grid;
  gap: 6px;
  background: var(--db);
}
.out code {
  font-family: var(--vp-font-family-mono);
  font-size: 16px;
  font-weight: 700;
}
@media (min-width: 640px) {
  .gate {
    grid-template-columns: minmax(0, 1fr) 46px minmax(0, 1fr);
    grid-auto-rows: minmax(122px, 1fr);
    gap: 16px 0;
  }
  .gate pre {
    align-content: center;
    border-radius: 12px 0 0 12px !important;
  }
  .wall {
    grid-row: 1 / 3;
    grid-column: 2;
    box-sizing: border-box;
    width: 46px;
    margin: -10px 0;
    padding: 0;
    line-height: 1;
    writing-mode: vertical-rl;
  }
  .out {
    align-content: center;
    grid-column: 3;
    border-radius: 0 12px 12px 0;
  }
  .out.bad,
  pre.bad {
    grid-row: 1;
  }
  .out.good,
  pre.good {
    grid-row: 2;
  }
}
@media (min-width: 1080px) {
  .sides {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    align-items: center;
    gap: 56px;
  }
}

figure {
  margin: 0;
}
figcaption {
  font-family: var(--font-display);
  font-stretch: 108%;
  font-size: 17px;
  font-weight: 720;
}
figure p {
  margin: 14px 0 0;
  color: var(--vp-c-text-2);
  font-size: 14px;
}
dl {
  display: grid;
  gap: 9px;
  margin: 16px 0 0;
}
dl > div {
  display: grid;
  grid-template-columns: 10.4em minmax(0, 1fr);
  align-items: center;
  font-size: 14px;
  line-height: 24px;
}
dd {
  display: flex;
  align-items: center;
  margin: 0;
  padding-right: 4.2em;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
dd i {
  flex: none;
  height: 24px;
  min-width: 2px;
  margin-right: 10px;
  border-radius: 0 6px 6px 0;
  background: color-mix(in srgb, var(--vp-c-text-1) 22%, transparent);
}
.own dt {
  font-weight: 750;
}
.own dd {
  color: var(--vp-c-brand-1);
}
.own i {
  background: var(--vp-c-brand-1);
}
</style>
