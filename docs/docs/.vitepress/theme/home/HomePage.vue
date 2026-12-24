<script setup lang="ts">
import CoverageSection from './CoverageSection.vue'
import DatabaseSection from './DatabaseSection.vue'
import DemoSection from './DemoSection.vue'
import EditorSection from './EditorSection.vue'
import FamilySection from './FamilySection.vue'
import HeroSection from './HeroSection.vue'
import LanguagesSection from './LanguagesSection.vue'
import MergeSection from './MergeSection.vue'
import ReadersSection from './ReadersSection.vue'
import SkillSection from './SkillSection.vue'
import StartSection from './StartSection.vue'
import UiSection from './UiSection.vue'
import ValidationSection from './ValidationSection.vue'
import './home.css'
import './mock.css'
</script>

<template>
  <div class="landing">
    <HeroSection />
    <ReadersSection />
    <MergeSection />
    <LanguagesSection />
    <ValidationSection />
    <DatabaseSection />
    <UiSection />
    <DemoSection />
    <EditorSection />
    <CoverageSection />
    <SkillSection />
    <FamilySection />
    <StartSection />
  </div>
</template>
