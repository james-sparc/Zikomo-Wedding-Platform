import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { rpc } from './api'

export async function enablePush() {
  if (Platform.OS === 'web' || !Device.isDevice)
    throw new Error('Push requires a physical iOS or Android device')
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID
  if (!projectId) throw new Error('Set EXPO_PUBLIC_EAS_PROJECT_ID to enable push')
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Wedding updates',
      importance: Notifications.AndroidImportance.HIGH,
    })
  const existing = await Notifications.getPermissionsAsync()
  const permission = existing.granted ? existing : await Notifications.requestPermissionsAsync()
  if (!permission.granted) throw new Error('Notification permission was denied')
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
  await rpc('register_push', { t: token })
  await AsyncStorage.setItem('zikomo:push-token', token)
}
export async function unregisterPush() {
  const token = await AsyncStorage.getItem('zikomo:push-token')
  if (token) {
    await rpc('remove_push', { t: token })
    await AsyncStorage.removeItem('zikomo:push-token')
  }
}
