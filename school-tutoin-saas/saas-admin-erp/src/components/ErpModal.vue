<script setup lang="ts">
import { X } from 'lucide-vue-next';

defineProps<{
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidth?: string;
}>();

const emit = defineEmits<{ (e: 'close'): void }>();
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      @click.self="emit('close')"
    >
      <div
        :class="[
          'erp-surface flex max-h-[90vh] w-full flex-col overflow-hidden rounded-3xl border shadow-2xl',
          maxWidth || 'max-w-2xl',
        ]"
      >
        <div class="flex items-start justify-between gap-4 border-b px-6 py-4" style="border-color: var(--erp-border)">
          <div>
            <h3 class="text-lg font-extrabold">{{ title }}</h3>
            <p v-if="subtitle" class="mt-0.5 text-xs opacity-70">{{ subtitle }}</p>
          </div>
          <button
            type="button"
            class="rounded-xl p-1.5 opacity-70 hover:bg-slate-500/10 hover:opacity-100"
            @click="emit('close')"
          >
            <X class="h-5 w-5" />
          </button>
        </div>
        <div class="overflow-y-auto px-6 py-5">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
