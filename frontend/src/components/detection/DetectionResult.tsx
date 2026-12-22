'use client'
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, MapPin, Recycle, AlertTriangle, Leaf, Lightbulb, DollarSign, Wind, Share2, ThumbsUp, ThumbsDown } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { ConfidenceRing } from '@/components/ui/ConfidenceRing'
import { ColorBadge, RecyclableBadge } from '@/components/ui/Badge'
import { useSubmitFeedback } from '@/hooks/useDetection'
import type { Detection, CircularEconomyInfo } from '@/types'
import toast from 'react-hot-toast'

interface DetectionResultProps {
  detection: Detection
  circularEconomy?: CircularEconomyInfo
}

const COLOR_CODE_ICONS = {
  GREEN: { icon: Recycle, label: 'Recyclable', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  YELLOW: { icon: Recycle, label: 'Reusable', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
  RED: { icon: AlertTriangle, label: 'Hazardous', bg: 'bg-red-500/10', border: 'border-red-500/20' },
  BLUE: { icon: Leaf, label: 'Organic', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
}

function AccordionSection({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-white/10 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
          <Icon className="w-4 h-4 text-eco-green-400" />
          {title}
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="px-4 pb-4 text-sm text-slate-300">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function DetectionResult({ detection, circularEconomy }: DetectionResultProps) {
  const { mutate: submitFeedback, isPending } = useSubmitFeedback()
  const colorConfig = COLOR_CODE_ICONS[detection.color_code]

  const handleShare = async () => {
    const text = `I detected ${detection.object_name} using EcoVision AI! Confidence: ${Math.round(detection.confidence_score * 100)}%. ${detection.is_recyclable ? '♻️ Recyclable' : '🚫 Non-recyclable'}. Earned ${detection.green_points_awarded} Green Points! 🌱`
    if (navigator.share) {
      await navigator.share({ title: 'EcoVision AI Detection', text })
    } else {
      await navigator.clipboard.writeText(text)
      toast.success('Result copied to clipboard!')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Header Result */}
      <GlassCard className="p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {/* Confidence Ring */}
          <div className="flex-shrink-0">
            <ConfidenceRing confidence={detection.confidence_score} size={130} />
          </div>

          {/* Main Info */}
          <div className="flex-1 space-y-3">
            <div>
              <h2 className="text-2xl font-bold text-white">{detection.object_name}</h2>
              <p className="text-sm text-slate-400 mt-0.5 capitalize">{detection.waste_category.replace('_', ' ')}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <ColorBadge colorCode={detection.color_code} />
              <RecyclableBadge isRecyclable={detection.is_recyclable} />
              {detection.green_points_awarded > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-eco-green-500/20 text-eco-green-400 border border-eco-green-500/30 px-3 py-1 text-sm font-semibold">
                  +{detection.green_points_awarded} pts
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              {detection.carbon_saved != null && (
                <div className="flex items-center gap-2 text-sm">
                  <Wind className="w-4 h-4 text-blue-400" />
                  <span className="text-slate-400">CO₂ Saved:</span>
                  <span className="text-white font-medium">{detection.carbon_saved.toFixed(3)} MT</span>
                </div>
              )}
              {detection.estimated_value != null && (
                <div className="flex items-center gap-2 text-sm">
                  <DollarSign className="w-4 h-4 text-yellow-400" />
                  <span className="text-slate-400">Value:</span>
                  <span className="text-white font-medium">₹{detection.estimated_value.toFixed(2)}</span>
                </div>
              )}
              {detection.city && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span className="text-slate-300">{detection.city}, {detection.state}</span>
                </div>
              )}
            </div>
          </div>

          {/* Share */}
          <button
            onClick={handleShare}
            className="glass-button flex items-center gap-2 text-sm self-start"
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>
        </div>
      </GlassCard>

      {/* Annotated Image */}
      {detection.annotated_image_url && (
        <GlassCard className="p-4">
          <h3 className="text-sm font-semibold text-slate-300 mb-3">AI Detection Visualization</h3>
          <img
            src={detection.annotated_image_url}
            alt="Annotated detection"
            className="rounded-lg w-full object-contain max-h-64"
          />
        </GlassCard>
      )}

      {/* Disposal Method */}
      {detection.disposal_method && (
        <GlassCard className={`p-4 border-l-4 ${colorConfig.border}`}>
          <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
            <colorConfig.icon className="w-4 h-4 text-eco-green-400" />
            Disposal Method
          </h3>
          <p className="text-sm text-slate-300">{detection.disposal_method}</p>
        </GlassCard>
      )}

      {/* XAI Explanation */}
      {detection.xai_explanation && (
        <AccordionSection title="Why did AI predict this?" icon={Lightbulb}>
          <div className="space-y-3">
            <p className="text-slate-300">{detection.xai_explanation.reasoning}</p>
            {detection.xai_explanation.possible_mistakes?.length > 0 && (
              <div>
                <p className="text-xs text-slate-400 mb-1">Could also be:</p>
                <div className="flex flex-wrap gap-1">
                  {detection.xai_explanation.possible_mistakes.map((m) => (
                    <span key={m} className="text-xs bg-white/5 border border-white/10 rounded px-2 py-0.5 text-slate-300">{m}</span>
                  ))}
                </div>
              </div>
            )}
            {detection.xai_explanation.heatmap_b64 && (
              <div>
                <p className="text-xs text-slate-400 mb-1">Attention heatmap:</p>
                <img
                  src={`data:image/jpeg;base64,${detection.xai_explanation.heatmap_b64}`}
                  alt="XAI Heatmap"
                  className="rounded-lg w-40 h-40 object-cover"
                />
              </div>
            )}
          </div>
        </AccordionSection>
      )}

      {/* Circular Economy */}
      {circularEconomy && (
        <div className="space-y-2">
          <AccordionSection title="How to Recycle" icon={Recycle}>
            <p>{circularEconomy.recycle_how}</p>
          </AccordionSection>

          {circularEconomy.reuse_ideas?.length > 0 && (
            <AccordionSection title="Reuse Ideas" icon={Lightbulb}>
              <ul className="list-disc pl-4 space-y-1">
                {circularEconomy.reuse_ideas.map((idea) => <li key={idea}>{idea}</li>)}
              </ul>
            </AccordionSection>
          )}

          {circularEconomy.diy_ideas?.length > 0 && (
            <AccordionSection title="DIY Projects" icon={Lightbulb}>
              <ul className="list-disc pl-4 space-y-1">
                {circularEconomy.diy_ideas.map((idea) => <li key={idea}>{idea}</li>)}
              </ul>
            </AccordionSection>
          )}

          <AccordionSection title="Environmental Impact" icon={Leaf}>
            <div className="space-y-2">
              <p>{circularEconomy.environmental_impact}</p>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div className="glass-card p-2 text-center">
                  <p className="text-eco-green-400 font-bold">{(circularEconomy.carbon_saved_ton ?? 0).toFixed(3)} MT</p>
                  <p className="text-xs text-slate-400">CO₂ Saved</p>
                </div>
                <div className="glass-card p-2 text-center">
                  <p className="text-yellow-400 font-bold">₹{circularEconomy.estimated_value_inr}</p>
                  <p className="text-xs text-slate-400">Approx. Value</p>
                </div>
              </div>
            </div>
          </AccordionSection>
        </div>
      )}

      {/* Feedback */}
      <GlassCard className="p-4">
        <h3 className="text-sm font-semibold text-slate-300 mb-3">Was this prediction correct?</h3>
        <div className="flex gap-3">
          <button
            onClick={() => submitFeedback({ id: detection.id, feedback: { is_correct: true, rating: 5 } })}
            disabled={isPending}
            className="flex items-center gap-2 glass-button text-eco-green-400 hover:border-eco-green-500/50"
          >
            <ThumbsUp className="w-4 h-4" />
            Yes, correct
          </button>
          <button
            onClick={() => submitFeedback({ id: detection.id, feedback: { is_correct: false, rating: 1 } })}
            disabled={isPending}
            className="flex items-center gap-2 glass-button text-red-400 hover:border-red-500/50"
          >
            <ThumbsDown className="w-4 h-4" />
            Not correct
          </button>
        </div>
      </GlassCard>
    </motion.div>
  )
}
