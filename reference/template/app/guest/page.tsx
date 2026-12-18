import type { Metadata } from 'next'
import { GuestRegistration } from '@/components/guest-registration'

export const metadata: Metadata = {
  title: 'Join the procession | Gather',
  description: 'Reserve a place in Akosua and James’s wedding gift procession.',
}

export default function GuestPage() {
  return <GuestRegistration />
}
