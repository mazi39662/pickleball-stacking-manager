<script setup lang="ts">
interface Props {
  padded?: boolean
}

withDefaults(defineProps<Props>(), {
  padded: true,
})
</script>

<template>
  <div
    class="bg-white rounded-2xl border border-slate-200/80 shadow-sm"
    :class="padded ? 'p-4 sm:p-5' : ''"
  >
    <slot />
  </div>
</template>
