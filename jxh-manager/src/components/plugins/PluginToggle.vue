<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    checked: boolean
    disabled?: boolean
    label: string
  }>(),
  { disabled: false },
)

const emit = defineEmits<{ change: [checked: boolean] }>()

function onChange(event: Event): void {
  emit('change', (event.target as HTMLInputElement).checked)
}
</script>

<template>
  <label class="plugin-switch">
    <input
      type="checkbox"
      :checked="props.checked"
      :disabled="props.disabled"
      :aria-label="props.label"
      @change="onChange"
    />
    <span aria-hidden="true" />
    <b>{{ props.checked ? '已启用' : '停用' }}</b>
  </label>
</template>

<style scoped>
.plugin-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.plugin-switch input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  clip-path: inset(50%);
}

.plugin-switch > span {
  position: relative;
  width: 36px;
  height: 20px;
  flex: 0 0 auto;
  background: var(--color-border-strong);
  border-radius: 999px;
  transition: background 160ms ease;
}

.plugin-switch > span::after {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  content: '';
  background: var(--color-surface);
  border-radius: 999px;
  transition: transform 160ms ease;
}

.plugin-switch input:checked + span {
  background: var(--color-brand-action);
}

.plugin-switch input:checked + span::after {
  transform: translateX(16px);
}

.plugin-switch input:focus-visible + span {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.plugin-switch input:disabled + span {
  opacity: 0.55;
}

.plugin-switch b {
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
</style>
