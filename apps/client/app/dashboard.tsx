import { useLocalSearchParams } from 'expo-router'
import { Workspace } from '../src/Workspace'
import { DashboardPreview } from '../src/DashboardPreview'
export default function Dashboard() {
  const { preview, event } = useLocalSearchParams<{ preview?: string; event?: string }>()
  return preview === '1' ? <DashboardPreview /> : <Workspace initialWorkspaceId={event} initialPage={event ? 'Overview' : undefined} />
}
