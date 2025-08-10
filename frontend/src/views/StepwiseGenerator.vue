<template>
  <div class="stepwise-generator-page">
    <StepwiseTenderGenerator />
  </div>
</template>

<script setup lang="ts">
import StepwiseTenderGenerator from '@/components/StepwiseTenderGenerator.vue'
</script>

<style scoped>
.stepwise-generator-page {
  height: 100vh;
  width: 100%;
  padding: 0;
  margin: 0;
  position: relative;
  overflow: hidden;
  background: #ffffff;
}
</style>