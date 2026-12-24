<script setup lang="ts">
/** A field of a form as Atscript UI shows it, for the drawings of the home page. */
defineProps<{ label: string; value: string }>()
</script>

<template>
  <div class="ui-field">
    <span>{{ label }}<i>*</i></span>
    <span>{{ value }}</span>
  </div>
</template>
