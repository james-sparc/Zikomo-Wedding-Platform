import { useLocalSearchParams } from 'expo-router'
import { GuestExperience } from '../src/GuestExperience'
export default function Guest() {
  const { code } = useLocalSearchParams<{ code?: string }>()
  return <GuestExperience code={code} />
}
