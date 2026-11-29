import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface TranscriptTurn {
  role: 'user' | 'assistant'
  content: string
}

interface Props {
  title?: string
  sentAt?: string
  turns?: TranscriptTurn[]
}

const PolicyChatTranscriptEmail = ({ title, sentAt, turns = [] }: Props) => {
  const safeTitle = title?.trim() || 'Texas Climate Policy Chat'
  const safeTurns = Array.isArray(turns) ? turns.slice(0, 60) : []

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your Texas Climate Policy chat notes: {safeTitle}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={eyebrow}>2027 TEXAS CLIMATE STRATEGY (v2.6)</Text>
          <Heading style={h1}>{safeTitle}</Heading>
          {sentAt ? <Text style={meta}>Saved on {sentAt}</Text> : null}
          <Hr style={hr} />

          {safeTurns.map((turn, idx) => (
            <Section key={idx} style={turn.role === 'user' ? userBox : assistantBox}>
              <Text style={roleLabel}>{turn.role === 'user' ? 'You asked' : 'Policy Assistant'}</Text>
              <Text style={bodyText}>{turn.content}</Text>
            </Section>
          ))}

          <Hr style={hr} />
          <Text style={disclaimer}>
            Planning assumptions: scores, gross annual dollar impacts, and GHG reductions come from the v2.6 Texas Climate Strategy workbook and are scenario inputs, not verified forecasts or official agency commitments.
          </Text>
          <Section style={ctaWrap}>
            <Button href="https://austincleanenergy.net/texas-climate-policy" style={ctaButton}>
              Open Texas Climate Policy Dashboard
            </Button>
          </Section>
          <Text style={footer}>Austin Clean Energy · austincleanenergy.net</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: PolicyChatTranscriptEmail,
  subject: (d: Record<string, any>) => `Texas Climate Policy Chat: ${d?.title || 'Saved Notes'}`,
  displayName: 'Texas Climate Policy chat transcript',
  previewData: {
    title: 'School Solar & BESS Savings',
    sentAt: 'Nov 29, 2026',
    turns: [
      { role: 'user', content: 'How many schools are modeled in the savings?' },
      { role: 'assistant', content: 'Initiative #4 models Texas public school districts (~1,200 ISDs) with $525M/yr midpoint savings ($250K–$1M+/yr per participating ISD).' },
    ],
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Work Sans', Arial, sans-serif" }
const container = { padding: '24px 28px', maxWidth: '620px' }
const eyebrow = { color: '#2A7656', fontSize: '11px', fontWeight: '700', letterSpacing: '0.08em', margin: '0 0 6px' }
const h1 = { color: '#163F32', fontSize: '22px', lineHeight: '1.3', margin: '0 0 8px' }
const meta = { color: '#6b7280', fontSize: '13px', margin: '0 0 12px' }
const hr = { borderColor: '#DCEBE4', margin: '18px 0' }
const userBox = { backgroundColor: '#F3F8F5', borderLeft: '3px solid #2A7656', padding: '12px 14px', borderRadius: '6px', marginBottom: '12px' }
const assistantBox = { padding: '4px 0 12px', marginBottom: '8px' }
const roleLabel = { color: '#163F32', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase' as const, letterSpacing: '0.04em', margin: '0 0 4px' }
const bodyText = { color: '#1f2937', fontSize: '14px', lineHeight: '1.6', whiteSpace: 'pre-wrap' as const, margin: '0' }
const disclaimer = { color: '#6b7280', fontSize: '12px', lineHeight: '1.5', margin: '0 0 16px' }
const ctaWrap = { margin: '16px 0' }
const ctaButton = { backgroundColor: '#163F32', color: '#ffffff', fontSize: '13px', fontWeight: '600', padding: '10px 16px', borderRadius: '6px', textDecoration: 'none' }
const footer = { color: '#2A7656', fontSize: '12px', margin: '16px 0 0' }