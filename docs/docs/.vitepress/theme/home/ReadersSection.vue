<script setup lang="ts">
import MockField from './MockField.vue'
import SectionHead from './SectionHead.vue'
import UserJson from './snippets/user.json.md'
import UserModel from './snippets/user.md'
import UserSql from './snippets/user.sql.md'
import UserTs from './snippets/user.ts.md'

/** Everybody who reads the model, and what comes out. */
const READERS = [
  ['ts', 'TypeScript', 'user.as.d.ts'],
  ['check', 'Validator', 'User.validator()'],
  ['db', 'Database', 'PostgreSQL'],
  ['json', 'JSON Schema', 'buildJsonSchema(User)'],
  ['form', 'Form', '<AsForm>'],
] as const
</script>

<template>
  <section class="slant">
    <div class="inner">
      <SectionHead
        title="One file, five results."
        line="One model becomes a TypeScript type, a validator, a database table, a JSON Schema and a form. Pick one to see which lines it uses."
        more="/packages/typescript/annotations"
        about="annotations"
      />
      <div class="stage show">
        <div class="model night">
          <p class="file">user.as <span>used by</span></p>
          <UserModel />
        </div>
        <fieldset>
          <legend class="visually-hidden">What comes out of the model</legend>
          <label v-for="[reader, name] in READERS" :key="reader" :class="reader">
            <input
              class="visually-hidden"
              type="radio"
              name="reader"
              autocomplete="off"
              :value="reader"
              :checked="reader === 'db'"
            />{{ name }}
          </label>
        </fieldset>
        <div class="results">
          <div v-for="[reader, name, from] in READERS" :key="reader" :class="['result', reader]">
            <p class="file">
              <b>{{ name }}</b> {{ from }}
            </p>
            <UserTs v-if="reader === 'ts'" />
            <div v-else-if="reader === 'check'" class="errors">
              <code>{ id: 7, email: "mira@", name: "M", plan: "pro" }</code>
              <p><b>email</b> Invalid email format.</p>
              <p><b>name</b> Expected minimum length of 2 characters, got 1 characters</p>
            </div>
            <UserSql v-else-if="reader === 'db'" />
            <UserJson v-else-if="reader === 'json'" />
            <div v-else class="ui ui-form">
              <MockField label="Email" value="mira@okapi.example" />
              <MockField label="Name" value="Mira" />
              <MockField label="Plan" value="pro" />
              <span class="ui-btn">Submit</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ts {
  --reader: var(--ts);
  --reader-line: var(--ts-line);
}
.check {
  --reader: var(--check);
  --reader-line: var(--check-line);
}
.db {
  --reader: var(--db);
  --reader-line: var(--db-line);
}
.json {
  --reader: var(--json);
  --reader-line: var(--json-line);
}
.form {
  --reader: var(--form);
  --reader-line: var(--form-line);
}
.stage {
  display: grid;
  gap: 20px;
}
.stage > * {
  min-width: 0;
}
.file {
  margin: 0;
  padding: 14px 20px 0;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 24px;
}
.model {
  border-radius: 14px;
  background: var(--vp-c-bg);
}
.model .file {
  display: flex;
  justify-content: space-between;
  padding-right: 16px;
  color: var(--vp-c-text-2);
}
.model :deep(pre) {
  padding: 8px 0 14px;
}
.model :deep(pre code) {
  padding: 0;
}
.model :deep(.line) {
  position: relative;
  display: block;
  min-height: 9px;
  padding: 0 78px 0 20px;
  line-height: 21px;
}
/* The lines are blocks: no line breaks between them. */
.model :deep(code) {
  display: flex;
  flex-direction: column;
}
.model :deep(.dots) {
  position: absolute;
  top: 8px;
  right: 16px;
  display: flex;
  gap: 4px;
}
.model :deep(.dot) {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--reader-line);
}
/* The colours of a dot are those of its reader. */
.model :deep(.dot.ts) {
  --reader-line: var(--ts-line);
}
.model :deep(.dot.check) {
  --reader-line: var(--check-line);
}
.model :deep(.dot.db) {
  --reader-line: var(--db-line);
}
.model :deep(.dot.json) {
  --reader-line: var(--json-line);
}
.model :deep(.dot.form) {
  --reader-line: var(--form-line);
}

/* The readers */
fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0;
  padding: 0;
  border: 0;
}
label {
  position: relative;
  padding: 9px 18px;
  border: 2px solid var(--reader-line);
  border-radius: 999px;
  background: var(--vp-c-bg);
  color: var(--reader-line);
  font-family: var(--font-display);
  font-stretch: 108%;
  font-size: 15px;
  font-weight: 720;
  line-height: 22px;
  text-align: center;
  cursor: pointer;
}
label:hover {
  background: color-mix(in srgb, var(--reader-line) 14%, var(--vp-c-bg));
}
label:has(:checked) {
  border-color: var(--reader);
  background: var(--reader);
  color: #fff;
}
label:has(:focus-visible) {
  outline: 2px solid var(--vp-c-text-1);
  outline-offset: 2px;
}

/* What comes out */
.result {
  display: none;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 100%;
  padding: 0 10px 10px;
  border-radius: 14px;
  background: var(--reader);
  color: #fff;
}
.result .file {
  padding: 10px 10px 10px;
}
.result .file b {
  margin-right: 8px;
  font-family: var(--font-display);
  font-size: 15px;
}
/* A sheet on the colour of the reader, down to its edge. */
.landing .result > :deep([class*='language-']),
.result > div {
  flex: 1;
  border-radius: 8px;
  background: var(--vp-c-bg);
}
.landing .result :deep(pre code) {
  white-space: pre-wrap;
}
@media (min-width: 640px) {
  .result :deep(pre code),
  .errors code {
    font-size: 14.5px;
  }
}
.errors {
  padding: 18px;
  color: var(--vp-c-text-1);
}
.errors code {
  font-family: var(--vp-font-family-mono);
}
.errors p {
  margin: 14px 0 0;
  padding: 10px 14px;
  border-left: 4px solid var(--check-line);
  background: color-mix(in srgb, var(--check-line) 12%, transparent);
  font-size: 15px;
  line-height: 1.5;
}
.errors b {
  display: block;
  color: color-mix(in srgb, var(--check-line) 82%, var(--vp-c-text-1));
  font-family: var(--vp-font-family-mono);
  font-size: 13.5px;
}

/* The choice: the state of the radio buttons, so it works without JavaScript. */
.stage:has([value='ts']:checked) .result.ts,
.stage:has([value='check']:checked) .result.check,
.stage:has([value='db']:checked) .result.db,
.stage:has([value='json']:checked) .result.json,
.stage:has([value='form']:checked) .result.form {
  display: flex;
}
.stage:has([value='ts']:checked) .model {
  --lit: var(--ts-line);
}
.stage:has([value='check']:checked) .model {
  --lit: var(--check-line);
}
.stage:has([value='db']:checked) .model {
  --lit: var(--db-line);
}
.stage:has([value='json']:checked) .model {
  --lit: var(--json-line);
}
.stage:has([value='form']:checked) .model {
  --lit: var(--form-line);
}
.stage:has([value='ts']:checked) .model :deep([data-for~='ts']),
.stage:has([value='check']:checked) .model :deep([data-for~='check']),
.stage:has([value='db']:checked) .model :deep([data-for~='db']),
.stage:has([value='json']:checked) .model :deep([data-for~='json']),
.stage:has([value='form']:checked) .model :deep([data-for~='form']) {
  background: color-mix(in srgb, var(--lit) 20%, transparent);
  box-shadow: inset 4px 0 var(--lit);
}

@media (min-width: 640px) {
  .results {
    min-height: 330px;
  }
}
@media (min-width: 1000px) {
  .stage {
    grid-template-columns: minmax(0, 430px) 164px minmax(0, 1fr);
    gap: 0 36px;
  }
  fieldset {
    flex-flow: column nowrap;
    align-self: center;
    gap: 18px;
  }
  /* From the model through the reader to what comes out. */
  label::before,
  label::after {
    content: '';
    position: absolute;
    top: calc(50% - 1.5px);
    width: 38px;
    border-top: 3px solid var(--reader-line);
    opacity: 0;
  }
  label::before {
    right: 100%;
  }
  label::after {
    left: 100%;
  }
  label:has(:checked)::before,
  label:has(:checked)::after {
    opacity: 1;
  }
}
</style>
