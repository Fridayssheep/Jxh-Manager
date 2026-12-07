import { api, ifMatch, unwrap } from './client'
import type {
  GroupPluginList,
  Plugin,
  PluginEnabledPatch,
  PluginGroup,
  PluginGroupList,
  PluginList,
  PluginSetting,
} from './types'

export type PluginListQuery = {
  query: string
  enabled: boolean | null
  source: '' | 'group' | 'global' | 'default'
  cursor: string | null
  limit?: number
}

export const pluginsApi = {
  async list(): Promise<PluginList> {
    return unwrap(await api.GET('/plugins'))
  },

  async get(pluginId: string): Promise<Plugin> {
    return unwrap(
      await api.GET('/plugins/{plugin_id}', {
        params: { path: { plugin_id: pluginId } },
      }),
    )
  },

  async listGroups(pluginId: string, query: PluginListQuery): Promise<PluginGroupList> {
    return unwrap(
      await api.GET('/plugins/{plugin_id}/groups', {
        params: {
          path: { plugin_id: pluginId },
          query: {
            query: query.query || undefined,
            enabled: query.enabled ?? undefined,
            source: query.source || undefined,
            cursor: query.cursor ?? undefined,
            limit: query.limit ?? 50,
          },
        },
      }),
    )
  },

  async listGroupPlugins(groupId: string): Promise<GroupPluginList> {
    return unwrap(
      await api.GET('/groups/{group_id}/plugins', {
        params: { path: { group_id: groupId } },
      }),
    )
  },

  async setGlobal(pluginId: string, enabled: boolean, revision: number): Promise<PluginSetting> {
    const body: PluginEnabledPatch = { enabled }
    return unwrap(
      await api.PATCH('/plugins/{plugin_id}/global', {
        params: {
          path: { plugin_id: pluginId },
          header: { 'If-Match': ifMatch(revision) },
        },
        body,
      }),
    )
  },

  async setGroup(
    pluginId: string,
    groupId: string,
    enabled: boolean,
    revision: number,
  ): Promise<PluginGroup> {
    const body: PluginEnabledPatch = { enabled }
    return unwrap(
      await api.PATCH('/plugins/{plugin_id}/groups/{group_id}', {
        params: {
          path: { plugin_id: pluginId, group_id: groupId },
          header: { 'If-Match': ifMatch(revision) },
        },
        body,
      }),
    )
  },
}
