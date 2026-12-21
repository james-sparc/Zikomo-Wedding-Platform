import { useLocalSearchParams } from 'expo-router'
import { Workspace } from '../src/Workspace'
export default function Home() {
  const { create } = useLocalSearchParams<{ create?: string }>()
  return <Workspace startCreate={create === '1'} />
}
