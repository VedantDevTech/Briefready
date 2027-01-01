import {
  Bell,
  ClipboardList,
  FolderKanban,
  Globe,
  LayoutDashboard,
  MessageSquareText,
  Settings,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
}

export const WORKSPACE_NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard },
  { label: 'Projects', to: '/app/projects', icon: FolderKanban },
  { label: 'New Analysis', to: '/app/new-analysis', icon: Sparkles },
  { label: 'Client Responses', to: '/app/responses', icon: MessageSquareText },
  { label: 'Questionnaires', to: '/app/questionnaires', icon: ClipboardList },
  { label: 'My Public Profile', to: '/app/profile', icon: Globe },
  { label: 'Notifications', to: '/app/notifications', icon: Bell },
  { label: 'Settings', to: '/app/settings', icon: Settings },
]
