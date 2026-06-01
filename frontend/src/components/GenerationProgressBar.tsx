import { useSessionStore } from '../store/useSessionStore'
import { Loader2, CheckCircle2 } from 'lucide-react'

export default function GenerationProgressBar() {
  const { isGenerating, generationProgress } = useSessionStore()

  if (!isGenerating && generationProgress.total === 0) return null

  const { current, total } = generationProgress
  const pct = total > 0 ? Math.round((current / total) * 100) : 0

  return (
    <div className="px-4 py-3 bg-indigo-50 border-b border-indigo-100">
      <div className="flex items-center gap-3">
        {isGenerating
          ? <Loader2 size={16} className="animate-spin text-indigo-600 shrink-0" />
          : <CheckCircle2 size={16} className="text-green-600 shrink-0" />
        }
        <div className="flex-1">
          <div className="flex justify-between text-xs font-medium mb-1">
            <span className="text-indigo-700">
              {isGenerating ? `Generating emails… (${current}/${total})` : `Done — ${total} emails generated`}
            </span>
            <span className="text-indigo-500">{pct}%</span>
          </div>
          <div className="h-1.5 bg-indigo-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
