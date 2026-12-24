<script setup lang="ts">
import StartLinks from './StartLinks.vue'
</script>

<template>
  <section class="hero">
    <div class="paper" aria-hidden="true"></div>
    <div class="inner">
      <div class="text">
        <p class="name">Atscript</p>
        <h1>Define your data once.</h1>
        <p class="line">
          <span>Types, validation, database, API and UI</span>
          <span>{{ ' ' }}from one <code>.as</code> file.</span>
        </p>
        <StartLinks />
      </div>
      <!-- Around the logo, everybody who reads a model. -->
      <div class="logo" aria-hidden="true">
        <img src="/logo.svg" alt="" />
        <div class="orbit">
          <i v-for="reader in ['ts', 'check', 'db', 'json', 'form']" :key="reader"></i>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.landing .hero {
  margin-top: calc((var(--vp-nav-height) + var(--vp-layout-top-height, 0px)) * -1);
  padding-top: calc(var(--vp-nav-height) + var(--vp-layout-top-height, 0px) + 28px);
  padding-bottom: 52px;
}
.paper {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--vp-c-brand-soft) 1px, transparent 1px),
    linear-gradient(90deg, var(--vp-c-brand-soft) 1px, transparent 1px);
  background-size: 64px 64px;
  opacity: 0.45;
  mask-image: linear-gradient(#000, transparent 85%);
  pointer-events: none;
}
.inner {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 24px;
  text-align: center;
}
.name {
  margin: 0 0 14px;
  color: var(--vp-c-brand-1);
  font-family: var(--font-display);
  font-stretch: 112%;
  font-size: 22px;
  font-weight: 760;
  letter-spacing: -0.01em;
}
h1 {
  font-size: clamp(34px, 9.6vw, 52px);
  font-weight: 820;
  line-height: 1.05;
  letter-spacing: -0.03em;
}
.line {
  margin: 16px 0 0;
  color: var(--vp-c-text-2);
  font-size: 20px;
  line-height: 1.5;
  text-wrap: balance;
}
.line code {
  color: var(--vp-c-brand-1);
  font-family: var(--vp-font-family-mono);
  font-size: 0.92em;
  font-weight: 600;
}
.start-links {
  justify-content: center;
  margin-top: 28px;
}
.logo {
  --size: 118px;

  position: relative;
  display: grid;
  place-items: center;
  order: -1;
  width: calc(var(--size) * 2);
  height: calc(var(--size) * 1.8);
}
.logo img {
  width: var(--size);
  filter: drop-shadow(0 0 40px color-mix(in srgb, var(--vp-c-brand-1) 40%, transparent))
    drop-shadow(0 0 100px color-mix(in srgb, var(--vp-c-brand-1) 30%, transparent));
}
.orbit {
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(var(--size) * 1.72);
  aspect-ratio: 1;
  border: 2px solid color-mix(in srgb, var(--vp-c-brand-1) 22%, transparent);
  border-radius: 50%;
  translate: -50% -50%;
  animation: turn 90s linear infinite;
}
.orbit i {
  position: absolute;
  top: calc(50% - var(--size) * 0.055);
  left: calc(50% - var(--size) * 0.055);
  width: calc(var(--size) * 0.11);
  aspect-ratio: 1;
  border-radius: 50%;
  rotate: calc(72deg * var(--i) - 60deg);
  translate: calc(cos(72deg * var(--i) - 60deg) * var(--size) * 0.86)
    calc(sin(72deg * var(--i) - 60deg) * var(--size) * 0.86);
}
.orbit i:nth-child(1) {
  --i: 0;
  background: var(--ts-line);
}
.orbit i:nth-child(2) {
  --i: 1;
  background: var(--check-line);
}
.orbit i:nth-child(3) {
  --i: 2;
  background: var(--db-line);
}
.orbit i:nth-child(4) {
  --i: 3;
  background: #ffb224;
}
.orbit i:nth-child(5) {
  --i: 4;
  background: var(--form-line);
}
@keyframes turn {
  to {
    rotate: 1turn;
  }
}
@media (prefers-reduced-motion: reduce) {
  .orbit {
    animation: none;
  }
}
@media (min-width: 560px) {
  .line span {
    display: block;
  }
}
@media (min-width: 860px) {
  .landing .hero {
    padding-top: calc(var(--vp-nav-height) + var(--vp-layout-top-height, 0px) + 56px);
    padding-bottom: 84px;
  }
  .inner {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    justify-items: start;
    gap: 40px;
    text-align: left;
  }
  .start-links {
    justify-content: flex-start;
  }
  .logo {
    --size: clamp(190px, 17vw, 236px);

    order: 0;
  }
}
</style>
