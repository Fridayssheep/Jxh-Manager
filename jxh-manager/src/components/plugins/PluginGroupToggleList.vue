<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Puzzle } from '@lucide/vue'

import { AdminApiError } from '@/api/client'
import { pluginsApi } from '@/api/plugins'
import type { GroupPlugin } from '@/api/types'
import OperationNotice from '@/components/feedback/OperationNotice.vue'
import ResourceState from '@/components/feedback/ResourceState.vue'
import PluginStatusBadge from '@/components/plugins/PluginStatusBadge.vue'
import PluginToggle from '@/components/plugins/PluginToggle.vue'
import { pluginIcon } from '@/app/plugin-icons'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{ groupId: string }>()
const auth = useAuthStore()
const items = ref<GroupPlugin[]>([])
const loading = ref(false)
const error = ref<unknown>(null)
const busyIds = ref(new Set<string>())
const notice = ref<string | null>(null)
const noticeTone = ref<'success' | 'warning' | 'danger'>('success')

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await pluginsApi.listGroupPlugins(props.groupId)
    items.value = result.items
  } catch (reason) {
    error.value = reason
  } finally {
    loading.value = false
  }
}

async function toggle(item: GroupPlugin, enabled: boolean): Promise<void> {
  if (!auth.hasPermission('settings:write') || busyIds.value.has(item.id)) return
  const previous = { enabled: item.enabled, revision: item.revision }
  item.enabled = enabled
  busyIds.value = new Set(busyIds.value).add(item.id)
  notice.value = null
  try {
    const updated = await pluginsApi.setGroup(item.id, props.groupId, enabled, item.revision)
    item.enabled = updated.enabled
    item.revision = updated.revision
    item.source = updated.source
    notice.value = '插件开关已更新'
    noticeTone.value = 'success'
  } catch (reason) {
    item.enabled = previous.enabled
    item.revision = previous.revision
    if (reason instanceof AdminApiError && reason.status === 409) {
      notice.value = '插件设置已被其他管理员修改，已重新加载'
      noticeTone.value = 'warning'
      await load()
    } else {
      notice.value = reason instanceof AdminApiError ? reason.message : '插件开关保存失败'
      noticeTone.value = 'danger'
    }
  } finally {
    const busy = new Set(busyIds.value)
    busy.delete(item.id)
    busyIds.value = busy
  }
}

onMounted(() => void load())
</script>

<template>
  <div class="group-plugin-list">
    <OperationNotice v-if="notice" :message="notice" :tone="noticeTone" @close="notice = null" />
    <ResourceState v-if="loading" state="loading" title="正在读取插件" />
    <ResourceState
      v-else-if="error"
      state="error"
      title="插件读取失败"
      description="请稍后重试。"
      @retry="load"
    />
    <ResourceState
      v-else-if="!items.length"
      state="empty"
      title="尚未安装插件"
      :description="undefined"
    />
    <div v-else class="group-plugin-rows">
      <article v-for="item in items" :key="item.id" class="group-plugin-row">
        <div class="group-plugin-icon" aria-hidden="true">
          <component :is="pluginIcon(item.icon) || Puzzle" :size="18" :stroke-width="1.8" />
        </div>
        <div class="group-plugin-copy">
          <div class="group-plugin-title">
            <strong>{{ item.name }}</strong>
            <PluginStatusBadge :status="item.status" />
          </div>
          <span>{{ item.description || `版本 ${item.manifest_version}` }}</span>
        </div>
        <PluginToggle
          :checked="item.enabled"
          :disabled="!auth.hasPermission('settings:write') || busyIds.has(item.id)"
          :label="`${item.name}：${item.enabled ? '已启用' : '未启用'}插件`"
          @change="toggle(item, $event)"
        />
      </article>
    </div>
  </div>
</template>

<style scoped>
.group-plugin-list {
  display: grid;
  gap: 12px;
}

.group-plugin-rows {
  border-top: 1px solid var(--color-border);
}

.group-plugin-row {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  min-height: 68px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-border);
}

.group-plugin-icon {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  color: var(--color-brand-ink);
  background: var(--color-brand-surface);
  border-radius: var(--radius-control);
}

.group-plugin-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.group-plugin-copy > span {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-plugin-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 640px) {
  .group-plugin-row {
    grid-template-columns: 36px minmax(0, 1fr);
  }

  .group-plugin-row > :last-child {
    grid-column: 2;
    justify-self: end;
  }
}
</style>
