import { useLocalSearchParams } from 'expo-router'
import { AuthScreen } from '../src/auth'
export default function Login() {
  const { next, code } = useLocalSearchParams<{ next?: string; code?: string }>()
  return <AuthScreen next={next} code={code} />
}
