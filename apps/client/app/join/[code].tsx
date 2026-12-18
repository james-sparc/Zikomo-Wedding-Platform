import { useLocalSearchParams } from 'expo-router'
import { Workspace } from '../../src/Workspace'
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>()
  return <Workspace initialCode={code} />
}
