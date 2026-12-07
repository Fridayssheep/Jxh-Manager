<script setup lang="ts">
import type { PluginStatus } from '@/api/types'

withDefaults(
  defineProps<{
    status: PluginStatus
  }>(),
  { status: 'unknown' },
)

const labels: Record<PluginStatus, string> = {
  online: '在线',
  offline: '离线',
  unknown: '未知',
}
</script>

<template>
  <span
    class="plugin-status"
    :class="`plugin-status--${status}`"
    :aria-label="`插件状态：${labels[status]}`"
  >
    <span class="plugin-status__dot" aria-hidden="true" />
    {{ labels[status] }}
  </span>
</template>

<style scoped>
.plugin-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 7px;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  background: var(--color-surface-muted);
  border-radius: 999px;
}

.plugin-status__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentcolor;
}

.plugin-status--online {
  color: var(--color-success);
  background: var(--color-success-surface);
}

.plugin-status--offline {
  color: var(--color-danger);
  background: var(--color-danger-surface);
}

.plugin-status--unknown {
  color: var(--color-warning);
  background: var(--color-warning-surface);
}
</style>
