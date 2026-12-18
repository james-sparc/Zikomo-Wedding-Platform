import { ScrollView } from 'react-native'
import { useRouter } from 'expo-router'
import { Button, Card, Label, Title, palette } from './ui'

export function InfoPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const router = useRouter()
  const privacy = kind === 'privacy'
  return (
    <ScrollView
      style={{ backgroundColor: palette.paper }}
      contentContainerStyle={{ padding: 24, alignItems: 'center' }}
    >
      <Card style={{ width: '100%', maxWidth: 760 }}>
        <Title>{privacy ? 'Privacy notice' : 'Terms of use'}</Title>
        {privacy ? (
          <>
            <Label>
              Zikomo uses account details, wedding settings, guest records and procession details to run the
              wedding workspace. Organizers can see information needed for their wedding roles.
            </Label>
            <Label>
              When you register, the wedding team can see your name, slot, group size, song and note.
              Anonymous registrations use a private editing link. Keep that link safe.
            </Label>
            <Label>
              Optional notifications use your contact details or device push token. Optional diagnostics and
              analytics can be switched off in your profile.
            </Label>
            <Label>
              Organizers set the guest data retention period. You can export or delete your account from your
              profile. Deleting an account also deletes weddings you own.
            </Label>
            <Label>
              Contact your wedding organizer for questions about a guest record or to request assistance with
              your information.
            </Label>
          </>
        ) : (
          <>
            <Label>
              Use Zikomo respectfully and provide accurate information when creating a wedding or registering
              for a procession.
            </Label>
            <Label>
              Organizers are responsible for their listings, invitations and guest information. Public
              listings can be reported for review.
            </Label>
            <Label>
              Song links are provided for the MC to review. Gifts are arranged outside the application. Budget
              payments and pledges are records entered by the wedding team.
            </Label>
            <Label>
              Keep your account and private registration links secure. Contact your wedding organizer if a
              registration needs attention.
            </Label>
          </>
        )}
        <Button kind="secondary" onPress={() => router.back()}>
          Back
        </Button>
      </Card>
    </ScrollView>
  )
}
