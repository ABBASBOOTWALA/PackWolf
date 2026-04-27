'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Upload, Mic, MicOff, Heart, X, LayoutList, Loader2, AlertCircle } from 'lucide-react'
import { getMoveConfig, createDecision } from '@/lib/decisions'
import type { VerdictResult, Verdict } from '@/lib/types'

const PROCESSING_LINES = [
  'Checking item catalog…',
  'Running the math…',
  'Consulting 500 moves of experience…',
  'Calculating move cost…',
  'Judging your life choices…',
  'Almost there…',
]

const CELEBRITY_PERSONAS: Record<string, string> = {
  'marie': 'Marie Kondo: speak softly, ask if it sparks joy, then still do the math.',
  'drill': 'A drill sergeant: bark the verdict, no sympathy, maximum efficiency.',
  'dad': 'A frugal dad: relate it to gas money, complain about back pain, keep it.',
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const MAX = 800
      let w = img.width
      let h = img.height
      if (w > MAX || h > MAX) {
        if (w > h) { h = Math.round(h * MAX / w); w = MAX }
        else { w = Math.round(w * MAX / h); h = MAX }
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = reject
    img.src = url
  })
}

export default function CapturePage() {
  const router = useRouter()
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null)

  const [photo, setPhoto] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [isSentimental, setIsSentimental] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [processingText, setProcessingText] = useState(PROCESSING_LINES[0])
  const [streamedVerdict, setStreamedVerdict] = useState<Verdict | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [celebrityMode, setCelebrityMode] = useState<string | null>(null)
  const [logoTaps, setLogoTaps] = useState(0)

  // Move config guard
  useEffect(() => {
    const config = getMoveConfig()
    if (!config) router.replace('/setup')
  }, [router])

  // Cycle processing text
  useEffect(() => {
    if (!processing) return
    let i = 0
    const id = setInterval(() => {
      i = (i + 1) % PROCESSING_LINES.length
      setProcessingText(PROCESSING_LINES[i])
    }, 900)
    return () => clearInterval(id)
  }, [processing])

  async function handleFile(file: File) {
    setError(null)
    try {
      const compressed = await compressImage(file)
      setPhoto(compressed)
    } catch {
      setError('Could not load image. Try again.')
    }
  }

  function toggleVoice() {
    if (!('SpeechRecognition' in window) && !('webkitSpeechRecognition' in window)) {
      setError('Voice notes not supported in this browser.')
      return
    }

    if (isListening) {
      recognitionRef.current?.stop()
      setIsListening(false)
      return
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
    const rec = new SR()
    rec.continuous = false
    rec.interimResults = false
    rec.lang = 'en-US'
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
      const transcript: string = e.results[0]?.[0]?.transcript ?? ''
      setNote(prev => (prev ? prev + ' ' + transcript : transcript))
    }
    rec.onend = () => setIsListening(false)
    rec.onerror = () => setIsListening(false)
    recognitionRef.current = rec
    rec.start()
    setIsListening(true)
  }

  const evaluate = useCallback(async () => {
    if (!photo) return
    const config = getMoveConfig()
    if (!config) { router.replace('/setup'); return }

    setProcessing(true)
    setStreamedVerdict(null)
    setError(null)

    const base64 = photo.split(',')[1]
    let buffer = ''

    try {
      const body: Record<string, unknown> = {
        imageBase64: base64,
        imageMediaType: 'image/jpeg',
        moveContext: config,
        userNote: note,
        isSentimental,
      }
      if (celebrityMode && CELEBRITY_PERSONAS[celebrityMode]) {
        body.personaOverride = CELEBRITY_PERSONAS[celebrityMode]
      }

      const resp = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!resp.ok) throw new Error(`Server error ${resp.status}`)

      const reader = resp.body!.getReader()
      const decoder = new TextDecoder()
      let verdictExtracted = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        if (!verdictExtracted) {
          const m = buffer.match(/"verdict"\s*:\s*"(\w+)"/)
          if (m) {
            setStreamedVerdict(m[1] as Verdict)
            verdictExtracted = true
          }
        }
      }

      // Strip markdown code fences Claude sometimes adds despite the prompt
      const clean = buffer.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim()
      const result: VerdictResult = JSON.parse(clean)

      if (result.verdict === 'UNCLEAR') {
        setError(result.unclear_instruction ?? 'Could not identify item. Please try again with better lighting.')
        setProcessing(false)
        return
      }

      const decision = createDecision(result, photo, note, isSentimental)
      router.push(`/verdict/${decision.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Evaluation failed. Please try again.')
      setProcessing(false)
    }
  }, [photo, note, isSentimental, router, celebrityMode])

  function handleLogoTap() {
    const next = logoTaps + 1
    setLogoTaps(next)
    if (next >= 5) {
      setLogoTaps(0)
      const modes = Object.keys(CELEBRITY_PERSONAS)
      if (celebrityMode) {
        const idx = modes.indexOf(celebrityMode)
        setCelebrityMode(modes[(idx + 1) % modes.length] ?? null)
      } else {
        setCelebrityMode(modes[0] ?? null)
      }
    }
  }

  const VERDICT_COLORS: Record<string, string> = {
    KEEP: '#22c55e', SELL: '#f59e0b', DONATE: '#3b82f6', TRASH: '#ef4444',
  }

  return (
    <main className="min-h-screen flex flex-col safe-top safe-bottom max-w-lg mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between px-5 pt-5 pb-3">
        <button onClick={handleLogoTap} className="text-sm font-bold tracking-tight select-none">
          Take This?
          {celebrityMode && (
            <span className="ml-2 text-xs text-verdict-sell normal-case font-normal">
              ✨ {celebrityMode} mode
            </span>
          )}
        </button>
        <button onClick={() => router.push('/log')} className="p-2 text-muted">
          <LayoutList className="w-5 h-5" />
        </button>
      </header>

      {/* Processing overlay */}
      {processing && (
        <div className="fixed inset-0 bg-background/95 z-50 flex flex-col items-center justify-center px-8 text-center">
          {streamedVerdict ? (
            <>
              <div
                className="text-6xl font-black mb-4 tracking-tight"
                style={{ color: VERDICT_COLORS[streamedVerdict] ?? '#fff' }}
              >
                {streamedVerdict}
              </div>
              <p className="text-muted text-sm">Calculating details…</p>
            </>
          ) : (
            <>
              <Loader2 className="w-8 h-8 text-muted animate-spin mb-5" />
              <p className="text-foreground font-medium mb-1">{processingText}</p>
              <p className="text-muted text-xs">Under 5 seconds</p>
            </>
          )}
        </div>
      )}

      <div className="flex-1 flex flex-col px-5 gap-5 pb-8">
        {/* Photo area */}
        {photo ? (
          <div className="relative rounded-2xl overflow-hidden bg-surface aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="Captured item" className="w-full h-full object-cover" />
            <button
              onClick={() => { setPhoto(null); setNote(''); setIsSentimental(false) }}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white"
            >
              <X className="w-4 h-4" />
            </button>
            {isSentimental && (
              <div className="absolute top-3 left-3 px-2 py-1 rounded-full bg-black/60 text-sm">
                ❤️ Sentimental
              </div>
            )}
          </div>
        ) : (
          <div
            onClick={() => cameraRef.current?.click()}
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface aspect-[4/3] gap-4 cursor-pointer active:bg-surface-2 transition-colors"
          >
            <div className="w-16 h-16 rounded-full bg-surface-2 flex items-center justify-center">
              <Camera className="w-7 h-7 text-muted" />
            </div>
            <div className="text-center">
              <p className="font-medium text-sm mb-1">Tap to take a photo</p>
              <p className="text-muted text-xs">Point at any item in your home</p>
            </div>
          </div>
        )}

        {/* Gallery upload button */}
        {!photo && (
          <button
            onClick={() => galleryRef.current?.click()}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-border text-muted text-sm"
          >
            <Upload className="w-4 h-4" />
            Upload from gallery
          </button>
        )}

        {/* Note + options (show after photo) */}
        {photo && (
          <div className="flex flex-col gap-3">
            {/* Note field */}
            <div className="relative">
              <textarea
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Add a note (optional) — e.g. 'this was my grandmother's'"
                rows={2}
                className="w-full px-4 py-3 pr-12 rounded-xl bg-surface-2 border border-border text-sm placeholder:text-muted focus:outline-none focus:border-white/20 resize-none"
              />
              <button
                onClick={toggleVoice}
                className={`absolute right-3 top-3 p-1 rounded-lg ${isListening ? 'text-verdict-trash' : 'text-muted'}`}
                title={isListening ? 'Stop recording' : 'Voice note'}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>

            {/* Sentimental toggle */}
            <button
              onClick={() => setIsSentimental(v => !v)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${
                isSentimental
                  ? 'border-verdict-trash/50 bg-verdict-trash/10 text-verdict-trash'
                  : 'border-border bg-surface text-muted'
              }`}
            >
              <Heart className={`w-4 h-4 ${isSentimental ? 'fill-verdict-trash' : ''}`} />
              {isSentimental ? 'Marked as sentimental' : 'This item is sentimental to me'}
            </button>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-verdict-trash/10 border border-verdict-trash/30 text-verdict-trash text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Evaluate CTA */}
            <button
              onClick={evaluate}
              disabled={processing}
              className="flex items-center justify-center gap-2 w-full py-4 rounded-xl bg-white text-black font-bold text-base mt-1 active:scale-95 transition-transform disabled:opacity-40"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : '⚡ Evaluate this item'}
            </button>
          </div>
        )}

        {/* Error without photo */}
        {error && !photo && (
          <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-verdict-trash/10 border border-verdict-trash/30 text-verdict-trash text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {error}
          </div>
        )}
      </div>

      {/* Hidden file inputs */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
    </main>
  )
}
