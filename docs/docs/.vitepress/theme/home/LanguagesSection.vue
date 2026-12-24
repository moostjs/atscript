<script setup lang="ts">
import typescript from '../icons/typescript.svg'
import SectionHead from './SectionHead.vue'

/** A model, with what `asc` and `atscript-java` make of each field. */
const FIELDS = [
  ['customer: string', 'customer: string', 'String customer'],
  ['total: decimal', 'total: decimal', 'BigDecimal total'],
  ['paid: boolean', 'paid: boolean', 'boolean paid'],
  ["status: 'open' | 'shipped'", 'status: "open" | "shipped"', 'Order.Status status'],
  ['tags: string[]', 'tags: string[]', 'List<String> tags'],
  ['shipTo: Address', 'shipTo: Address', 'Address shipTo'],
  ['note?: string', 'note?: string', '@Nullable String note'],
] as const
</script>

<template>
  <section class="slant">
    <div class="inner">
      <SectionHead
        title="Types for TypeScript and Java."
        line="Write the model once. The build turns it into TypeScript types and Java records, so a Java server and a TypeScript client share one definition."
      >
        <a href="/packages/typescript/what">Atscript for TypeScript</a>
        <a href="https://java.atscript.dev/">Atscript for Java</a>
      </SectionHead>
      <table class="show">
        <thead>
          <tr>
            <th scope="col"><img :src="typescript" alt="" />TypeScript</th>
            <th scope="col"><img src="/logo.svg" alt="" />order.as</th>
            <th scope="col"><img src="/atscript-java-logo.svg" alt="" />Java</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="[model, ts, java] in FIELDS" :key="model">
            <td>{{ ts }}</td>
            <th scope="row">{{ model }}</th>
            <td>{{ java }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
table {
  display: table;
  width: 100%;
  border-spacing: 0 6px;
  border-collapse: separate;
  table-layout: fixed;
}
tr,
th,
td {
  border: 0;
  background: none;
}
thead th {
  padding: 0 24px 10px;
  color: var(--vp-c-text-1);
  font-family: var(--font-display);
  font-stretch: 110%;
  font-size: 20px;
  font-weight: 760;
  text-align: center;
}
thead img {
  display: inline-block;
  width: 34px;
  height: 34px;
  margin-right: 12px;
  vertical-align: middle;
}
tbody :is(th, td) {
  padding: 10px 24px;
  font-family: var(--vp-font-family-mono);
  font-size: 15px;
  font-weight: 500;
  line-height: 24px;
  overflow-wrap: anywhere;
}
/* To both sides from the model in the middle. */
tbody td:first-child {
  border-radius: 8px 0 0 8px;
  background: color-mix(in srgb, #3178c6 20%, var(--vp-c-bg));
  text-align: right;
}
tbody th {
  position: relative;
  background: #471aec;
  color: #fff;
  font-weight: 650;
  text-align: center;
}
tbody th::before,
tbody th::after {
  content: '';
  position: absolute;
  top: calc(50% - 9px);
  right: 100%;
  border: 9px solid transparent;
  border-right-color: #471aec;
}
tbody th::after {
  right: auto;
  left: 100%;
  border-right-color: transparent;
  border-left-color: #471aec;
}
tbody td:last-child {
  border-radius: 0 8px 8px 0;
  background: color-mix(in srgb, #f5a623 30%, var(--vp-c-bg));
}
.dark tbody td:last-child {
  background: color-mix(in srgb, #f5a623 24%, var(--vp-c-bg));
}
@media (max-width: 767px) {
  /* The model above, its two types below. */
  thead tr,
  tbody tr {
    display: grid;
    grid-template-columns: 1fr 1fr;
    margin-bottom: 10px;
  }
  thead th {
    padding: 0 4px 8px;
    font-size: 16px;
  }
  thead img {
    width: 26px;
    height: 26px;
    margin-right: 8px;
  }
  thead th:nth-child(2),
  tbody th {
    grid-row: 1;
    grid-column: 1 / 3;
  }
  tbody :is(th, td) {
    padding: 7px 12px;
    font-size: 12.5px;
    line-height: 20px;
  }
  tbody th {
    border-radius: 8px 8px 0 0;
  }
  tbody th::before,
  tbody th::after {
    display: none;
  }
  tbody td:first-child {
    border-radius: 0 0 0 8px;
    text-align: left;
  }
  tbody td:last-child {
    border-radius: 0 0 8px;
  }
}
</style>
