<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ExternalLink, RefreshCw } from '@lucide/vue'

import { AdminApiError } from '@/api/client'
import { pluginsApi } from '@/api/plugins'
import type { Plugin } from '@/api/types'
import OperationNotice from '@/components/feedback/OperationNotice.vue'
import ResourceState from '@/components/feedback/ResourceState.vue'
import AppTabBar, { type AppTabOption } from '@/components/navigation/AppTabBar.vue'
import PluginGroupMatrix from '@/components/plugins/PluginGroupMatrix.vue'
import PluginStatusBadge from '@/components/plugins/PluginStatusBadge.vue'
import PluginToggle from '@/components/plugins/PluginToggle.vue'
import { pluginIcon } from '@/app/plugin-icons'
import { useAuthStore } from '@/stores/auth'
import { usePluginsStore } from '@/stores/plugins'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const plugins = usePluginsStore()
const plugin = ref<Plugin | null>(null)
const loading = ref(false)
const error = ref<unknown>(null)
const refreshing = ref(false)
const globalBusy = ref(false)
const notice = ref<string | null>(null)
const noticeTone = ref<'success' | 'warning' | 'danger'>('success')

const permissionLabels: Record<string, string> = {
  everyone: '所有成员',
  group_admin: '群主 / 管理员',
  maintainer: '维护人员',
}

function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed)
}

const pluginId = computed(() => String(route.params.pluginId))
const pageKey = computed(() => (route.params.pageKey ? String(route.params.pageKey) : ''))
const pages = computed(() => plugin.value?.pages ?? [])
const activePage = computed(() => {
  const page = pages.value.find((item) => item.key === pageKey.value)
  return page ?? pages.value[0] ?? null
})
const tabOptions = computed<readonly AppTabOption[]>(() =>
  pages.value.map((page) => ({
    value: page.key,
    label: page.label,
    icon: page.icon ? pluginIcon(page.icon) : undefined,
  })),
)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const value = await pluginsApi.get(pluginId.value)
    plugin.value = value
    plugins.upsert(value)
    document.title = `${value.name} · 精小弘管理端`
    if (!route.params.pageKey && value.pages.length) {
      await router.replace({
        name: 'plugin-detail',
        params: { pluginId: value.id, pageKey: value.pages[0]!.key },
      })
    }
  } catch (reason) {
    plugin.value = null
    error.value = reason
  } finally {
    loading.value = false
  }
}

async function refresh(): Promise<void> {
  refreshing.value = true
  await load()
  refreshing.value = false
}

async function toggleGlobal(enabled: boolean): Promise<void> {
  if (!plugin.value || !auth.hasPermission('settings:write') || globalBusy.value) return
  const previous = { ...plugin.value.global }
  plugin.value.global.enabled = enabled
  globalBusy.value = true
  notice.value = null
  let updatedOK = false
  try {
    const updated = await pluginsApi.setGlobal(plugin.value.id, enabled, previous.revision)
    plugin.value.global.enabled = updated.enabled
    plugin.value.global.revision = updated.revision
    plugins.upsert(plugin.value)
    updatedOK = true
    notice.value = '全局插件开关已更新'
    noticeTone.value = 'success'
  } catch (reason) {
    plugin.value.global.enabled = previous.enabled
    plugin.value.global.revision = previous.revision
    if (reason instanceof AdminApiError && reason.status === 409) {
      notice.value = '插件设置已被其他管理员修改，已重新加载'
      noticeTone.value = 'warning'
      await load()
    } else {
      notice.value = reason instanceof AdminApiError ? reason.message : '全局插件开关保存失败'
      noticeTone.value = 'danger'
    }
  } finally {
    globalBusy.value = false
  }
  if (!updatedOK) return
  try {
    const refreshed = await pluginsApi.get(plugin.value.id)
    plugin.value = refreshed
    plugins.upsert(refreshed)
  } catch {
    // Keep the locally confirmed value; the periodic navigation refresh will retry.
  }
}

function switchTab(value: string): void {
  if (!plugin.value) return
  void router.replace({
    name: 'plugin-detail',
    params: { pluginId: plugin.value.id, pageKey: value },
  })
}

watch(
  () => route.params.pageKey,
  (value) => {
    if (!value && pages.value.length) switchTab(pages.value[0]!.key)
  },
)

onMounted(() => {
  void load()
  void plugins.ensureLoaded()
})
</script>

<template>
  <main class="plugin-detail-page">
    <ResourceState v-if="loading" state="loading" title="正在读取插件" />
    <ResourceState
      v-else-if="error"
      state="error"
      title="插件不存在或读取失败"
      description="请确认插件仍在 plugins 目录中，并且 manifest 校验通过。"
      @retry="load"
    />

    <template v-else-if="plugin">
      <header class="plugin-header">
        <div class="plugin-title">
          <span class="plugin-title-icon" aria-hidden="true">
            <component :is="pluginIcon(plugin.icon)" :size="20" :stroke-width="1.8" />
          </span>
          <div>
            <div class="plugin-title-line">
              <h1>{{ plugin.name }}</h1>
              <PluginStatusBadge :status="plugin.status" />
            </div>
            <p>{{ plugin.description || '该插件没有提供说明。' }}</p>
          </div>
        </div>
        <div class="plugin-header-actions">
          <span class="mono">v{{ plugin.manifest_version }}</span>
          <button
            class="icon-button"
            type="button"
            title="刷新插件状态"
            aria-label="刷新插件状态"
            :disabled="refreshing"
            @click="refresh"
          >
            <RefreshCw :size="16" aria-hidden="true" />
          </button>
        </div>
      </header>

      <OperationNotice v-if="notice" :message="notice" :tone="noticeTone" @close="notice = null" />

      <AppTabBar
        v-if="tabOptions.length"
        :model-value="activePage?.key ?? ''"
        :options="tabOptions"
        accessible-name="插件子页面"
        @change="switchTab"
      />

      <section v-if="activePage?.kind === 'overview'" class="plugin-workspace">
        <header class="section-header">
          <div>
            <h2>插件概览</h2>
            <p>状态来自插件心跳；最近发送来自网关记录。</p>
          </div>
          <span class="mono">{{ plugin.enabled_group_count }} 个群已启用</span>
        </header>
        <dl class="plugin-facts">
          <div>
            <dt>插件 ID</dt>
            <dd class="mono">{{ plugin.id }}</dd>
          </div>
          <div>
            <dt>最后心跳</dt>
            <dd>{{ plugin.last_seen_at ? formatTime(plugin.last_seen_at) : '尚未收到心跳' }}</dd>
          </div>
          <div>
            <dt>最近发送</dt>
            <dd>{{ plugin.last_send_at ? formatTime(plugin.last_send_at) : '尚未发送' }}</dd>
          </div>
          <div>
            <dt>命令</dt>
            <dd>
              {{
                plugin.commands.length ? plugin.commands.map((item) => item.name).join('、') : '无'
              }}
            </dd>
          </div>
        </dl>

        <div class="plugin-global-row">
          <div>
            <strong>全局默认</strong>
            <span>未做群级覆盖的群使用该设置；默认来自 manifest。</span>
          </div>
          <PluginToggle
            :checked="plugin.global.enabled"
            :disabled="!auth.hasPermission('settings:write') || globalBusy"
            :label="`${plugin.name} 全局启用`"
            @change="toggleGlobal"
          />
        </div>
      </section>

      <section v-else-if="activePage?.kind === 'groups'" class="plugin-workspace">
        <header class="section-header">
          <div>
            <h2>群启用</h2>
            <p>逐行保存；群级设置优先于全局默认。</p>
          </div>
          <span class="mono">默认：{{ plugin.global.enabled ? '启用' : '停用' }}</span>
        </header>
        <PluginGroupMatrix :plugin="plugin" />
      </section>

      <section v-else-if="activePage?.kind === 'commands'" class="plugin-workspace">
        <header class="section-header">
          <div>
            <h2>命令</h2>
            <p>命令由核心路由到插件；未启用的群不会触发。</p>
          </div>
        </header>
        <ResourceState v-if="!plugin.commands.length" state="empty" title="该插件没有声明命令" />
        <div v-else class="plugin-command-table">
          <div class="plugin-command-row plugin-command-row--head">
            <span>命令</span><span>权限</span><span>说明</span>
          </div>
          <div v-for="command in plugin.commands" :key="command.name" class="plugin-command-row">
            <code>{{ command.name }}</code>
            <span>{{ permissionLabels[command.permission] ?? command.permission }}</span>
            <span>{{ command.description || '—' }}</span>
          </div>
        </div>
      </section>

      <section v-else-if="activePage?.kind === 'link'" class="plugin-workspace plugin-link-page">
        <header class="section-header">
          <div>
            <h2>{{ activePage.label }}</h2>
            <p>该页面由插件自行提供，将在新标签页打开。</p>
          </div>
        </header>
        <a
          class="plugin-link-button"
          :href="activePage.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink :size="16" aria-hidden="true" />
          打开{{ activePage.label }}
        </a>
      </section>
    </template>
  </main>
</template>

<style scoped>
.plugin-detail-page {
  display: grid;
  gap: 16px;
}

.plugin-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}

.plugin-title {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  gap: 12px;
}

.plugin-title-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--color-brand-ink);
  background: var(--color-brand-surface);
  border-radius: var(--radius-control);
}

.plugin-title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.plugin-title-line h1 {
  font-size: 20px;
  font-weight: 700;
}

.plugin-title p {
  max-width: 720px;
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.plugin-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.plugin-workspace {
  display: grid;
  gap: 14px;
  padding: 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
}

.plugin-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  margin: 0;
}

.plugin-facts div {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  background: var(--color-surface-muted);
  border-radius: var(--radius-control);
}

.plugin-facts dt {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.plugin-facts dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 13px;
}

.plugin-global-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}

.plugin-global-row > div {
  display: grid;
  gap: 3px;
}

.plugin-global-row span {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.plugin-command-table {
  border-top: 1px solid var(--color-border);
}

.plugin-command-row {
  display: grid;
  grid-template-columns: 160px 120px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  min-height: 44px;
  border-bottom: 1px solid var(--color-border);
  font-size: 13px;
}

.plugin-command-row--head {
  min-height: 34px;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
}

.plugin-command-row code {
  color: var(--color-brand-ink);
}

.plugin-link-page {
  align-items: start;
}

.plugin-link-button {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 7px;
  padding: 8px 13px;
  color: var(--color-brand-action);
  font-weight: 600;
  background: var(--color-surface);
  border: 1px solid var(--color-brand-border);
  border-radius: var(--radius-control);
}

@media (max-width: 720px) {
  .plugin-header {
    flex-direction: column;
  }

  .plugin-command-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .plugin-command-row > :last-child {
    grid-column: 1 / -1;
    color: var(--color-text-secondary);
  }
}
</style>
