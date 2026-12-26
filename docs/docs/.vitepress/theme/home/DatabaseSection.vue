<script setup lang="ts">
import mongodb from '../icons/mongodb.svg'
import mssql from '../icons/mssql.svg'
import mysql from '../icons/mysql.svg'
import postgres from '../icons/postgres.svg'
import sqlite from '../icons/sqlite.svg'
import SectionHead from './SectionHead.vue'
import BookController from './snippets/controller.md'

const DATABASES = [
  ['PostgreSQL', postgres, '#336791'],
  ['MySQL', mysql, '#00758f'],
  ['SQL Server', mssql, '#a4262c'],
  ['SQLite', sqlite, '#0f80cc'],
  ['MongoDB', mongodb, '#0b8a3e'],
] as const
</script>

<template>
  <section class="slant night">
    <div class="inner">
      <SectionHead
        title="Database and REST API from the model."
        line="With Atscript DB you add a field, run one command, and the table gets the column. One small class serves the table over HTTP."
        more="https://db.atscript.dev/"
        about="Atscript DB"
      />
      <div class="tables show" aria-hidden="true">
        <div class="table">
          <b>Author</b>
          <span>id: number.int</span>
          <span>name: string</span>
        </div>
        <i class="rel"><em>@db.rel.FK</em></i>
        <div class="table">
          <b>Book</b>
          <span>title: string</span>
          <span>price: decimal</span>
          <span class="added">pages: number.int</span>
          <span>authorId: Author.id</span>
        </div>
        <i class="rel"><em>@db.rel.FK</em></i>
        <div class="table">
          <b>Review</b>
          <span>stars: number.int</span>
          <span>bookId: Book.id</span>
        </div>
      </div>
      <div class="ways">
        <figure>
          <figcaption>$ asc db sync</figcaption>
          <pre><code><b class="ok">✓</b> authors — in sync
<b class="alter">~ books — altered</b>
    <b class="ok">+ pages — added</b>
<b class="ok">✓</b> reviews — in sync</code></pre>
        </figure>
        <figure>
          <figcaption>books.controller.ts</figcaption>
          <BookController />
        </figure>
        <figure>
          <figcaption>GET /api/books/one/2?$with=author</figcaption>
          <pre><code>{ "id": 2,
  "title": "The Summer Book",
  "price": "9.90", "pages": 184,
  "author": { "name": "Tove Jansson", … } … }</code></pre>
        </figure>
      </div>
      <ul>
        <li v-for="[name, logo, colour] in DATABASES" :key="name">
          <i
            ><i
              :style="{
                background: colour,
                mask: `url(${JSON.stringify(logo)}) center / contain no-repeat`,
              }"
            ></i></i
          >{{ name }}
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.landing .night {
  padding-block: 92px 88px;
}
.landing .night::before {
  background: #23184d;
}
.tables {
  display: grid;
  align-items: center;
  justify-items: center;
}
.table {
  display: grid;
  width: 100%;
  max-width: 330px;
  overflow: hidden;
  border-radius: 12px;
  background: #fff;
  color: #1c1638;
}
.table b {
  padding: 9px 18px;
  background: var(--db);
  color: #fff;
  font-family: var(--font-display);
  font-stretch: 108%;
  font-size: 17px;
}
.table span {
  padding: 6px 18px;
  border-top: 1px solid #e4e0f0;
  font-family: var(--vp-font-family-mono);
  font-size: 13.5px;
}
.table .added {
  background: #34d69d;
  font-weight: 700;
}
/* The relations, from table to table. */
.rel {
  position: relative;
  height: 44px;
  border-left: 3px solid var(--db-line);
  font-style: normal;
}
.rel em {
  position: absolute;
  top: 11px;
  left: 12px;
  color: var(--db-line);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  font-style: normal;
  font-weight: 600;
}
.ways {
  display: grid;
  gap: 20px;
  margin-top: 32px;
}
figure {
  min-width: 0;
  margin: 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
}
figcaption {
  padding: 10px 18px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--vp-c-divider);
  color: var(--db-line);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  font-weight: 600;
}
.landing figure :deep(pre) {
  padding: 12px 0 14px;
}
.landing figure :deep(pre code) {
  font-size: 13px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ok {
  color: var(--db-line);
}
.alter {
  color: var(--json-line);
}
ul {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 44px;
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-family: var(--font-display);
  font-stretch: 108%;
  font-size: 17px;
  font-weight: 700;
}
li > i {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #fff;
}
li i i {
  width: 28px;
  height: 28px;
}
@media (min-width: 860px) {
  .tables {
    grid-template-columns:
      minmax(0, 1fr) minmax(90px, 130px) minmax(0, 1fr) minmax(90px, 130px)
      minmax(0, 1fr);
  }
  .rel {
    width: 100%;
    height: 0;
    border-top: 3px solid var(--db-line);
    border-left: 0;
  }
  .rel em {
    top: -30px;
    right: 0;
    left: 0;
    text-align: center;
  }
}
@media (min-width: 1080px) {
  .ways {
    grid-template-columns: minmax(0, 7fr) minmax(0, 10fr) minmax(0, 11fr);
  }
}
</style>
