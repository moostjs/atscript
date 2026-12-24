<script setup lang="ts">
import react from '../icons/react.svg'
import vue from '../icons/vue.svg'
import MockField from './MockField.vue'
import SectionHead from './SectionHead.vue'

const BOOKS = [
  ['The Summer Book', '9.90', '184'],
  ['The Dispossessed', '12.50', '387'],
  ['Moominland', '8.40', '156'],
  ['The Left Hand of Darkness', '11.00', '304'],
] as const
</script>

<template>
  <section>
    <div class="inner split">
      <SectionHead
        title="Forms and tables included."
        line="Atscript UI shows a form or a data table for your model, in Vue and in React. You don’t write the fields and columns by hand."
      >
        <a href="https://ui.atscript.dev/">See Atscript UI</a>
      </SectionHead>
      <div class="scene" aria-hidden="true">
        <div class="ui list">
          <table class="ui-table">
            <thead>
              <tr>
                <th>Title</th>
                <th class="num">Price</th>
                <th class="num">Pages</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="[title, price, pages] in BOOKS" :key="title">
                <td>{{ title }}</td>
                <td class="num">{{ price }}</td>
                <td class="num">{{ pages }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="ui ui-form">
          <b class="ui-title">Book</b>
          <MockField label="Title" value="The Summer Book" />
          <MockField label="Price" value="9.90" />
          <span class="ui-btn">Submit</span>
        </div>
        <img class="vue" :src="vue" alt="" />
        <img class="react" :src="react" alt="" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.scene {
  position: relative;
  display: grid;
  padding: 36px 24px;
  border-radius: 18px;
  background: linear-gradient(120deg, #6d3be8, #471aec);
}
.ui {
  overflow: hidden;
  box-shadow: 0 24px 48px -20px rgba(10, 0, 60, 0.7);
}
.list {
  justify-self: start;
  width: min(100%, 430px);
}
.ui-form {
  justify-self: end;
  width: min(86%, 270px);
  margin-top: -56px;
}
img {
  position: absolute;
  bottom: 28px;
  left: 28px;
  box-sizing: border-box;
  width: 68px;
  height: 68px;
  padding: 14px;
  border-radius: 16px;
  background: #fff;
}
.react {
  left: 110px;
}
@media (max-width: 519px) {
  img {
    bottom: 20px;
    left: 20px;
    width: 46px;
    height: 46px;
    padding: 9px;
    border-radius: 12px;
  }
  .react {
    left: 74px;
  }
  .ui-form {
    width: 62%;
    margin-top: 16px;
  }
  .ui-table :is(th, td):last-child {
    display: none;
  }
  .ui-table td:first-child {
    white-space: normal;
  }
}
</style>
