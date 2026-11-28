<script setup lang="ts">
import { computed } from 'vue'; import { cn } from '../../lib/utils';
const props=withDefaults(defineProps<{variant?:'default'|'outline'|'ghost'|'destructive';size?:'default'|'sm'|'lg';disabled?:boolean}>(),{variant:'default',size:'default',disabled:false});
const classes=computed(()=>cn('inline-flex items-center justify-center rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:pointer-events-none disabled:opacity-50',{'bg-indigo-600 text-white hover:bg-indigo-700':props.variant==='default','border border-slate-300 bg-white text-slate-800 hover:bg-slate-50':props.variant==='outline','text-slate-700 hover:bg-slate-100':props.variant==='ghost','bg-red-600 text-white hover:bg-red-700':props.variant==='destructive','h-9 px-3 text-sm':props.size==='sm','h-11 px-6':props.size==='lg','h-10 px-4':props.size==='default'}));
</script>
<template><button :class="classes" :disabled="disabled"><slot /></button></template>
