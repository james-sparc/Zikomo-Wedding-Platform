import { useLocalSearchParams } from 'expo-router'
import { AuthScreen } from '../src/auth'
export default function Register() {
  const { next, code } = useLocalSearchParams<{ next?: string; code?: string }>()
  return <AuthScreen register next={next} code={code} />
}
