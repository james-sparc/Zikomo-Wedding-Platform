import { useLocalSearchParams } from 'expo-router'
import { Workspace } from '../src/Workspace'
import { DashboardPreview } from '../src/DashboardPreview'
export default function Reports() {
  const { preview, event } = useLocalSearchParams<{ preview?: string; event?: string }>()
  return preview === '1' ? <DashboardPreview initialPage="Reports" /> : <Workspace initialWorkspaceId={event} initialPage="Reports" />
}
