import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Text, Hr, Link } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  listingTitle?: string
  buyerName?: string
  buyerEmail?: string
  buyerPhone?: string
  message?: string
  wantsInstallHelp?: boolean
  installNotes?: string
  inboxUrl?: string
}

const Email = ({ listingTitle, buyerName, buyerEmail, buyerPhone, message, wantsInstallHelp, installNotes, inboxUrl }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{buyerName || 'A buyer'} sent a message about {listingTitle || 'your listing'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>New message about your listing</Heading>
        <Text style={text}><b>Listing:</b> {listingTitle || '—'}</Text>
        <Text style={text}><b>From:</b> {buyerName || '—'}</Text>
        <Text style={text}><b>Reply to:</b> {buyerEmail || '—'}</Text>
        {buyerPhone ? <Text style={text}><b>Phone:</b> {buyerPhone}</Text> : null}
        <Hr style={hr} />
        <Text style={text}>{message || '(no message)'}</Text>
        {wantsInstallHelp ? (
          <>
            <Hr style={hr} />
            <Text style={text}><b>The buyer would like help installing it.</b> Installation is separate from this sale: a separate service, from a separate provider, at a separate cost.</Text>
            {installNotes ? <Text style={text}>{installNotes}</Text> : null}
          </>
        ) : null}
        <Hr style={hr} />
        <Text style={text}>Reply to the buyer directly at the address above.{inboxUrl ? <> You can also <Link href={inboxUrl}>see all your messages</Link>.</> : null}</Text>
        <Text style={footer}>Austin Clean Energy · austincleanenergy.net</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `Message about your listing: ${d?.listingTitle || 'solar equipment'}`,
  displayName: 'Marketplace message (to seller)',
  previewData: { listingTitle: 'Ten 360W panels', buyerName: 'Sam Rivera', buyerEmail: 'sam@example.com', buyerPhone: '512-555-0100', message: 'Is this still available?', wantsInstallHelp: true, installNotes: 'Metal roof, one story.', inboxUrl: 'https://austincleanenergy.net/used-solar-equipment-austin?view=messages' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Work Sans', Arial, sans-serif" }
const container = { padding: '24px 28px', maxWidth: '560px' }
const h1 = { color: '#163F32', fontSize: '22px', margin: '0 0 16px' }
const text = { color: '#1f2937', fontSize: '15px', lineHeight: '1.5', margin: '0 0 8px', whiteSpace: 'pre-wrap' as const }
const hr = { borderColor: '#DCEBE4', margin: '16px 0' }
const footer = { color: '#2A7656', fontSize: '12px' }
