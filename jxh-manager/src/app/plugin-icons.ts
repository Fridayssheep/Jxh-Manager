import type { Component } from 'vue'
import {
  Activity,
  BellRing,
  Bot,
  BookOpen,
  Clock3,
  Cpu,
  History,
  LayoutDashboard,
  Link2,
  Megaphone,
  Puzzle,
  Radar,
  Settings,
  Sparkles,
  SquareTerminal,
  Users,
} from '@lucide/vue'

const PLUGIN_ICONS: Record<string, Component> = {
  activity: Activity,
  bell: BellRing,
  bot: Bot,
  book: BookOpen,
  clock: Clock3,
  cpu: Cpu,
  history: History,
  'layout-dashboard': LayoutDashboard,
  link: Link2,
  megaphone: Megaphone,
  puzzle: Puzzle,
  radar: Radar,
  settings: Settings,
  sparkles: Sparkles,
  terminal: SquareTerminal,
  users: Users,
}

export function pluginIcon(key: string | undefined): Component {
  if (key && PLUGIN_ICONS[key]) return PLUGIN_ICONS[key]
  return Puzzle
}
