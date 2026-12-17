import type * as React from 'npm:react@18.3.1'
import { template as solarHelpRequest } from './solar-help-request.tsx'
import { template as policyChatTranscript } from './policy-chat-transcript.tsx'
import { template as marketplaceInquiry } from './marketplace-inquiry.tsx'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  to?: string
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  'solar-help-request': solarHelpRequest,
  'policy-chat-transcript': policyChatTranscript,
  'marketplace-inquiry': marketplaceInquiry,
}
