import { useLocalSearchParams } from 'expo-router'
import { GuestExperience } from '../../src/GuestExperience'
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>()
  return <GuestExperience code={code} />
}
