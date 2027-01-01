import type { QuestionnaireQuestion, RequirementItem } from '@/types'

export const ILLUSTRATIVE_CLIENT_MESSAGE = `Hi! We need a website for our dental clinic by next month. Patients should be able to book appointments online and see our services and doctors. We want it to look clean and modern, maybe with a WhatsApp button too. Budget isn't fixed yet, just let us know what makes sense. Also we might need reminders later.`

export const ILLUSTRATIVE_REQUIREMENTS: RequirementItem[] = [
  {
    id: 'req-1',
    category: 'Core Functionality',
    statement: 'Public website displaying clinic services and doctor profiles',
    status: 'confirmed',
    provenance: 'client_message',
    evidence: [{ quote: 'see our services and doctors' }],
  },
  {
    id: 'req-2',
    category: 'Booking Flow',
    statement: 'Online patient appointment booking',
    status: 'confirmed',
    provenance: 'client_message',
    evidence: [{ quote: 'book appointments online' }],
  },
  {
    id: 'req-3',
    category: 'Timeline',
    statement: 'Target launch window ("by next month") lacks a specific date',
    status: 'unclear',
    provenance: 'client_message',
    evidence: [{ quote: 'by next month' }],
    toBeConfirmed: true,
  },
  {
    id: 'req-4',
    category: 'Integrations',
    statement: 'WhatsApp contact button scope (click-to-chat vs. API automation)',
    status: 'unclear',
    provenance: 'client_message',
    evidence: [{ quote: 'maybe with a WhatsApp button too' }],
    toBeConfirmed: true,
  },
  {
    id: 'req-5',
    category: 'Budget',
    statement: 'No confirmed budget range or billing preference provided',
    status: 'missing',
    provenance: 'ai_suggestion',
    evidence: [],
    toBeConfirmed: true,
  },
  {
    id: 'req-6',
    category: 'Reminders',
    statement: 'Appointment reminders channel (SMS, email, or WhatsApp) and Phase 1 inclusion',
    status: 'missing',
    provenance: 'ai_suggestion',
    evidence: [],
    toBeConfirmed: true,
  },
]

export const ILLUSTRATIVE_QUESTIONNAIRE: QuestionnaireQuestion[] = [
  {
    id: 'q-1',
    prompt: 'Should online bookings sync with an existing calendar or clinic management tool?',
    type: 'radio',
    required: true,
    priority: 'high',
    linkedRequirementId: 'req-2',
    options: ['Standalone booking inbox', 'Google Calendar sync', 'Existing clinic software'],
  },
  {
    id: 'q-2',
    prompt: 'What is your preferred launch date and budget range for Phase 1?',
    type: 'budget',
    required: true,
    priority: 'high',
    linkedRequirementId: 'req-5',
  },
  {
    id: 'q-3',
    prompt: 'Which visual style best matches your clinic?',
    type: 'visual_preference',
    required: false,
    priority: 'medium',
    options: ['Minimal clinical', 'Warm & approachable', 'Editorial luxury'],
  },
]
