<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { RefreshCw, Search } from '@lucide/vue'

import { AdminApiError } from '@/api/client'
import { pluginsApi } from '@/api/plugins'
import type { Plugin, PluginGroup } from '@/api/types'
import OperationNotice from '@/components/feedback/OperationNotice.vue'
import ResourceState from '@/components/feedback/ResourceState.vue'
import AppSelect, { type AppSelectOption } from '@/components/form/AppSelect.vue'
import PluginToggle from '@/components/plugins/PluginToggle.vue'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{
  plugin: Plugin
}>()

const auth = useAuthStore()
const items = ref<PluginGroup[]>([])
const loading = ref(false)
const loadingMore = ref(false)
const error = ref<unknown>(null)
const loadMoreError = ref<unknown>(null)
const nextCursor = ref<string | null>(null)
const hasMore = ref(false)
const busyIds = ref(new Set<string>())
const notice = ref<string | null>(null)
const noticeTone = ref<'success' | 'warning' | 'danger'>('success')
let requestSeq = 0

const filters = reactive<{
  query: string
  enabled: '' | 'true' | 'false'
  source: '' | 'group' | 'global' | 'default'
}>({
  query: '',
  enabled: '',
  source: '',
})

const enabledOptions: readonly AppSelectOption[] = [
  { value: '', label: '全部状态' },
  { value: 'true', label: '已启用' },
  { value: 'false', label: '未启用' },
]
const sourceOptions: readonly AppSelectOption[] = [
  { value: '', label: '全部来源' },
  { value: 'group', label: '群级设置' },
  { value: 'global', label: '全局设置' },
  { value: 'default', label: '插件默认' },
]

const sourceLabels = { group: '群级', global: '全局', default: '默认' } as const

function query(cursor: string | null) {
  return {
    query: filters.query.trim(),
    enabled: filters.enabled === '' ? null : filters.enabled === 'true',
    source: filters.source,
    cursor,
    limit: 50,
  }
}

async function load(reset = true): Promise<void> {
  const seq = ++requestSeq
  if (reset) {
    loading.value = true
    loadingMore.value = false
    error.value = null
    loadMoreError.value = null
  } else {
    loadingMore.value = true
    loadMoreError.value = null
  }
  try {
    const result = await pluginsApi.listGroups(
      props.plugin.id,
      query(reset ? null : nextCursor.value),
    )
    if (seq !== requestSeq) return
    items.value = reset ? result.items : [...items.value, ...result.items]
    nextCursor.value = result.next_cursor
    hasMore.value = result.has_more
  } catch (reason) {
    if (seq !== requestSeq) return
    if (reset) error.value = reason
    else loadMoreError.value = reason
  } finally {
    if (seq === requestSeq) {
      if (reset) loading.value = false
      else loadingMore.value = false
    }
  }
}

async function toggle(item: PluginGroup, enabled: boolean): Promise<void> {
  if (!auth.hasPermission('settings:write') || busyIds.value.has(item.group_id)) return
  const previous = { enabled: item.enabled, revision: item.revision }
  item.enabled = enabled
  busyIds.value = new Set(busyIds.value).add(item.group_id)
  notice.value = null
  try {
    const updated = await pluginsApi.setGroup(
      props.plugin.id,
      item.group_id,
      enabled,
      item.revision,
    )
    item.enabled = updated.enabled
    item.revision = updated.revision
    item.source = updated.source
    notice.value = '群级插件开关已更新'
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
    busy.delete(item.group_id)
    busyIds.value = busy
  }
}

function applyFilters(): void {
  void load()
}

onMounted(() => void load())
</script>

<template>
  <section class="plugin-groups">
    <div class="plugin-groups__toolbar">
      <label class="plugin-search">
        <Search :size="16" aria-hidden="true" />
        <input
          v-model="filters.query"
          type="search"
          placeholder="搜索群名或群号"
          aria-label="搜索群"
          @keyup.enter="applyFilters"
        />
      </label>
      <AppSelect
        v-model="filters.enabled"
        :options="enabledOptions"
        accessible-name="按启用状态筛选"
        size="compact"
        @change="applyFilters"
      />
      <AppSelect
        v-model="filters.source"
        :options="sourceOptions"
        accessible-name="按设置来源筛选"
        size="compact"
        @change="applyFilters"
      />
      <button
        class="icon-button"
        type="button"
        title="刷新"
        aria-label="刷新插件群设置"
        @click="applyFilters"
      >
        <RefreshCw :size="16" aria-hidden="true" />
      </button>
    </div>

    <OperationNotice v-if="notice" :message="notice" :tone="noticeTone" @close="notice = null" />

    <ResourceState v-if="loading" state="loading" title="正在读取插件群设置" />
    <ResourceState
      v-else-if="error"
      state="error"
      title="插件群设置读取失败"
      description="请稍后重试。"
      @retry="load()"
    />
    <ResourceState
      v-else-if="!items.length"
      state="empty"
      title="没有匹配的群"
      description="调整筛选条件，或先在群目录中同步群列表。"
    />

    <div v-else class="plugin-group-table" role="table" aria-label="插件群启用状态">
      <div class="plugin-group-row plugin-group-row--head" role="row">
        <span role="columnheader">群</span>
        <span role="columnheader">来源</span>
        <span role="columnheader">状态</span>
      </div>
      <div v-for="item in items" :key="item.group_id" class="plugin-group-row" role="row">
        <div class="plugin-group-name" role="cell">
          <strong>{{ item.name }}</strong>
          <span class="mono">{{ item.group_id }}</span>
        </div>
        <span class="plugin-group-source" role="cell">{{ sourceLabels[item.source] }}</span>
        <div class="plugin-group-switch" role="cell">
          <PluginToggle
            :checked="item.enabled"
            :disabled="!auth.hasPermission('settings:write') || busyIds.has(item.group_id)"
            :label="`${item.name}：${item.enabled ? '已启用' : '未启用'}插件`"
            @change="toggle(item, $event)"
          />
        </div>
      </div>
    </div>

    <OperationNotice
      v-if="loadMoreError"
      message="加载更多失败，请重试。"
      tone="danger"
      @close="loadMoreError = null"
    />
    <button
      v-if="hasMore"
      class="load-more"
      type="button"
      :disabled="loading || loadingMore"
      @click="load(false)"
    >
      {{ loadingMore ? '正在加载' : '加载更多' }}
    </button>
  </section>
</template>

<style scoped>
.plugin-groups {
  display: grid;
  gap: 12px;
}

.plugin-groups__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.plugin-search {
  display: flex;
  min-width: 220px;
  flex: 1;
  align-items: center;
  gap: 7px;
  padding: 0 10px;
  color: var(--color-text-secondary);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
}

.plugin-search input {
  width: 100%;
  height: 34px;
  color: var(--color-text-primary);
  background: transparent;
  border: 0;
  outline: 0;
}

.plugin-group-table {
  border-top: 1px solid var(--color-border);
}

.plugin-group-row {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) 90px 140px;
  gap: 12px;
  align-items: center;
  min-height: 58px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.plugin-group-row--head {
  min-height: 34px;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
}

.plugin-group-name {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.plugin-group-name strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plugin-group-name span {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.plugin-group-source {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.plugin-group-switch {
  display: flex;
  justify-content: flex-end;
}

.load-more {
  justify-self: center;
  padding: 7px 14px;
  color: var(--color-brand-action);
  font-weight: 600;
  background: var(--color-surface);
  border: 1px solid var(--color-brand-border);
  border-radius: var(--radius-control);
}

@media (max-width: 720px) {
  .plugin-group-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .plugin-group-row--head {
    display: none;
  }

  .plugin-group-source {
    display: none;
  }
}
</style>
