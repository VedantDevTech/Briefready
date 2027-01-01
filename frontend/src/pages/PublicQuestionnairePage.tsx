import { useParams } from 'react-router-dom'
import { PlaceholderBanner } from '@/components/PlaceholderBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ILLUSTRATIVE_QUESTIONNAIRE } from '@/lib/illustrative-data'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function PublicQuestionnairePage() {
  const { token } = useParams()
  useDocumentTitle('Client Questionnaire')

  return (
    <div className="space-y-6">
      <PlaceholderBanner
        phase="Illustrative Preview"
        title="Adaptive client questionnaire template"
        description="Dynamic conditional rendering, validation with React Hook Form + Zod, and secure submission will be implemented in Phase 4."
      />

      <Card className="shadow-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-xl">Project Clarification Questionnaire</CardTitle>
            <Badge variant="neutral">Token: {token ?? 'sample'}</Badge>
          </div>
          <CardDescription>
            Illustrative questions generated from an incomplete dental clinic website request.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {ILLUSTRATIVE_QUESTIONNAIRE.map((question, index) => (
            <div
              key={question.id}
              className="rounded-md border border-border bg-background p-4 text-sm"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Question {index + 1}
                </span>
                <Badge variant={question.priority === 'high' ? 'unclear' : 'neutral'}>
                  {question.priority} priority
                </Badge>
              </div>
              <p className="font-medium text-foreground">{question.prompt}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Control type: {question.type.replace('_', ' ')}
                {question.required ? ' (required)' : ' (optional)'}
              </p>
              {question.options && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {question.options.map((opt) => (
                    <span
                      key={opt}
                      className="rounded-sm border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground"
                    >
                      {opt}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="button" disabled>
              Submit Responses (Phase 4)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
