import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { pluginsApi } from '@/api/plugins'
import type { Plugin, PluginInvalid } from '@/api/types'

export const usePluginsStore = defineStore('plugins', () => {
  const items = ref<Plugin[]>([])
  const invalid = ref<PluginInvalid[]>([])
  const loading = ref(false)
  const error = ref<unknown>(null)
  const loaded = ref(false)
  let loadPromise: Promise<void> | null = null

  const byId = computed(() => new Map(items.value.map((item) => [item.id, item])))

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const result = await pluginsApi.list()
      items.value = result.items
      invalid.value = result.invalid_plugins
      loaded.value = true
    } catch (reason) {
      error.value = reason
    } finally {
      loading.value = false
    }
  }

  async function ensureLoaded(): Promise<void> {
    if (loadPromise) return loadPromise
    if (loaded.value) return
    loadPromise = load().finally(() => {
      loadPromise = null
    })
    return loadPromise
  }

  async function refresh(): Promise<void> {
    if (loadPromise) await loadPromise
    loaded.value = false
    await ensureLoaded()
  }

  function reset(): void {
    items.value = []
    invalid.value = []
    loading.value = false
    error.value = null
    loaded.value = false
    loadPromise = null
  }

  function get(pluginId: string): Plugin | null {
    return byId.value.get(pluginId) ?? null
  }

  function upsert(plugin: Plugin): void {
    const index = items.value.findIndex((item) => item.id === plugin.id)
    if (index >= 0) items.value.splice(index, 1, plugin)
    else items.value.push(plugin)
  }

  return { items, invalid, loading, error, loaded, ensureLoaded, refresh, reset, get, upsert }
})
