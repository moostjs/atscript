<script setup lang="ts">
import SectionHead from './SectionHead.vue'

/** The same field in three files. The other lines are only drawn: `bars` has their widths. */
const FILES = [
  {
    reader: 'db',
    name: 'schema.ts',
    bars: [62, 38],
    code: 'email: varchar("email").notNull().unique(),',
    after: [46, 30],
  },
  {
    reader: 'check',
    name: 'validation.ts',
    bars: [54],
    code: 'email: z.string().email(),',
    after: [40, 24],
  },
  {
    reader: 'form',
    name: 'fields.ts',
    bars: [48],
    code: 'email: { label: "Email", required: true },',
    after: [56, 20],
  },
] as const
</script>

<template>
  <section>
    <div class="inner">
      <SectionHead
        title="Stop describing a field three times."
        line="Its database column, validation rule and form label stand together in one .as file, so there are no copies to keep in step."
        more="/packages/typescript/why-atscript"
        about="why Atscript"
      />
      <div class="merge show">
        <div class="before">
          <figure v-for="file in FILES" :key="file.name" :class="file.reader">
            <figcaption>{{ file.name }}</figcaption>
            <i v-for="width in file.bars" :key="width" :style="{ width: `${width}%` }"></i>
            <code>{{ file.code }}</code>
            <i v-for="width in file.after" :key="width" :style="{ width: `${width}%` }"></i>
          </figure>
        </div>
        <svg viewBox="0 0 120 80" aria-hidden="true">
          <path d="M4 40H104M76 10l30 30-30 30" />
        </svg>
        <figure class="after">
          <figcaption>user.as</figcaption>
          <i style="width: 46%"></i>
          <code>
            <span class="db">@db.index.unique</span>
            <span class="form">@meta.label 'Email'</span>
            <span class="check">email: string.email</span>
          </code>
          <i style="width: 58%"></i>
          <i style="width: 34%"></i>
        </figure>
      </div>
    </div>
  </section>
</template>

<style scoped>
.merge {
  display: grid;
  align-items: center;
  justify-items: center;
  gap: 24px;
}
.before {
  display: grid;
  justify-self: stretch;
  gap: 12px;
}
figure {
  box-sizing: border-box;
  margin: 0;
  padding: 14px 18px 18px;
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}
figcaption {
  margin-bottom: 10px;
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
}
i {
  display: block;
  height: 7px;
  margin: 8px 0;
  border-radius: 4px;
  background: color-mix(in srgb, var(--vp-c-text-1) 14%, transparent);
}
code {
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.before code {
  display: block;
  padding: 5px 10px;
  border-left: 4px solid var(--own);
  background: color-mix(in srgb, var(--own) 12%, var(--vp-c-bg));
}
.db {
  --own: var(--db-line);
}
.check {
  --own: var(--check-line);
}
.form {
  --own: var(--form-line);
}
svg {
  width: 84px;
  rotate: 90deg;
}
path {
  fill: none;
  stroke: var(--vp-c-brand-1);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 9;
}
.after {
  justify-self: stretch;
  padding: 26px 30px 32px;
  border-radius: 18px;
  background: #471aec;
  box-shadow: 0 30px 60px -30px #471aec;
  color: #fff;
}
.after figcaption {
  margin-bottom: 18px;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
}
.after i {
  height: 10px;
  margin: 14px 0;
  background: rgba(255, 255, 255, 0.24);
}
.after code {
  display: grid;
  gap: 8px;
  margin: 20px 0;
  font-size: clamp(15px, 1.5vw, 19px);
  font-weight: 600;
}
.after span {
  padding: 7px 16px;
  border-left: 6px solid;
  border-radius: 4px;
  background: #fff;
}
.after .db {
  border-color: #34d69d;
  color: #0b7a52;
}
.after .check {
  border-color: #ff6a8d;
  color: #b81541;
}
.after .form {
  border-color: #b39bff;
  color: #5b2bd6;
}
@media (min-width: 900px) {
  .merge {
    grid-template-columns: minmax(0, 6fr) 100px minmax(0, 6fr);
    gap: 36px;
  }
  svg {
    width: 100px;
    rotate: none;
  }
  /* Sheets, as they lie about. */
  .before figure:nth-child(1) {
    margin-right: 56px;
    rotate: -1.2deg;
  }
  .before figure:nth-child(2) {
    margin-left: 56px;
    rotate: 1deg;
  }
  .before figure:nth-child(3) {
    margin-right: 28px;
    margin-left: 12px;
    rotate: -0.6deg;
  }
}
</style>
