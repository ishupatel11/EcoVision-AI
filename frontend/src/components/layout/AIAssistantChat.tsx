'use client'

import React, { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import {
  Bot,
  X,
  Send,
  Sparkles,
  Mic,
  MicOff,
  Image as ImageIcon,
  Paperclip,
  Loader2,
  Trash2,
  RotateCcw,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { aiApi } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

interface Message {
  id: string
  sender: 'user' | 'ai'
  text: string
  timestamp: string
  badge?: string
  imagePreview?: string
  isError?: boolean
}

const INITIAL_MESSAGE: Message = {
  id: 'welcome-1',
  sender: 'ai',
  text: 'Hello! I am **EcoVision AI Assistant**, connected to live waste buyer rates, nearest recycling hubs, and our Hybrid YOLOv8 + CLIP Vision engine.\n\nAsk about any waste item, calculate CO₂/INR value, find nearby centers, or attach a waste photo with 📎!',
  timestamp: 'Just now',
  badge: 'EcoVision AI · Live DB',
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n')
  const routePattern = /^`?(\/(?:map|detect|dashboard|rewards|history|login|app\/dashboard))`?$/
  const tokenRegex = /(\*\*[^*]+\*\*|`\/(?:map|detect|dashboard|rewards|history|login|app\/dashboard)`|`[^`]+`|\/(?:map|detect|dashboard|rewards|history|login|app\/dashboard)\b)/g

  return lines.map((line, lineIdx) => {
    const segments = line.split(tokenRegex)
    return (
      <React.Fragment key={lineIdx}>
        {segments.map((part, partIdx) => {
          if (!part) return null
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-bold text-white">
                {part.slice(2, -2)}
              </strong>
            )
          }
          const routeMatch = part.match(routePattern)
          if (routeMatch) {
            const href = routeMatch[1]
            return (
              <Link
                key={partIdx}
                href={href}
                className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 font-semibold text-[11px] underline-offset-2 hover:underline cursor-pointer"
              >
                {href}
              </Link>
            )
          }
          if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
            return (
              <code
                key={partIdx}
                className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-300 font-mono text-[11px]"
              >
                {part.slice(1, -1)}
              </code>
            )
          }
          return <React.Fragment key={partIdx}>{part}</React.Fragment>
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    )
  })
}

export default function AIAssistantChat() {
  const { user } = useAuthStore()
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [attachedImage, setAttachedImage] = useState<string | null>(null)
  const [engineStatus, setEngineStatus] = useState<string>('Hybrid YOLOv8 + CLIP + Live DB')

  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE])

  const chatEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen, isLoading])

  useEffect(() => {
    if (!isOpen) return
    let active = true
    aiApi
      .getStatus()
      .then((status) => {
        if (active && status?.active_engine) {
          setEngineStatus(status.active_engine)
        }
      })
      .catch(() => {
        // keep default engine label if status probe fails
      })
    return () => {
      active = false
    }
  }, [isOpen])

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop()
        } catch {
          // ignore cleanup errors
        }
      }
    }
  }, [])

  const samplePrompts = [
    'How do I recycle lithium batteries safely?',
    'What is the estimated value of 1 Ton PET bottles?',
    'Calculate CO₂ offset for recycling 50 cardboard boxes',
    'Where is the nearest electronics recycling center?',
  ]

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Please attach an image under 8 MB.')
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => {
      setAttachedImage(reader.result as string)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleSend = async (textToSend?: string) => {
    const rawQuery = textToSend ?? input
    const currentImage = attachedImage
    if (!rawQuery.trim() && !currentImage) return

    const query = rawQuery.trim() || 'Analyze this attached waste image and tell me how to recycle or sell it.'

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: rawQuery.trim() || '[Attached Waste Image for AI Analysis]',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      imagePreview: currentImage || undefined,
    }

    setMessages((prev) => [...prev, userMsg])
    if (!textToSend) setInput('')
    setAttachedImage(null)
    setIsLoading(true)

    try {
      const historyPayload = messages
        .filter((m) => !m.isError)
        .slice(-6)
        .map((m) => ({
          sender: m.sender,
          text: m.text,
        }))

      const res = await aiApi.chat(query, historyPayload, currentImage || undefined, {
        city: user?.city || undefined,
      })

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: res?.response || 'No response received from EcoVision AI.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        badge: res?.badge || 'EcoVision AI · Live DB',
      }

      setMessages((prev) => [...prev, aiMsg])
    } catch {
      const errMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: 'Could not reach the EcoVision AI backend API right now. Please make sure the FastAPI server is running on port 8000 and try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        badge: 'Connection Error',
        isError: true,
      }
      setMessages((prev) => [...prev, errMsg])
    } finally {
      setIsLoading(false)
    }
  }

  const toggleRecording = () => {
    if (isRecording && recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
      setIsRecording(false)
      return
    }

    const SpeechRecognitionCtor =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null

    if (!SpeechRecognitionCtor) {
      toast('Voice input is not supported in this browser. Type your question below.', { icon: '🎙️' })
      return
    }

    try {
      const recognition = new SpeechRecognitionCtor()
      recognition.lang = 'en-IN'
      recognition.interimResults = false
      recognition.maxAlternatives = 1

      recognition.onstart = () => setIsRecording(true)
      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript?.trim()
        setIsRecording(false)
        if (transcript) {
          setInput(transcript)
          handleSend(transcript)
        }
      }
      recognition.onerror = () => {
        setIsRecording(false)
        toast.error('Could not capture microphone audio. Please check mic permissions.')
      }
      recognition.onend = () => setIsRecording(false)

      recognitionRef.current = recognition
      recognition.start()
    } catch {
      setIsRecording(false)
      toast.error('Unable to start voice recognition.')
    }
  }

  const handleClearChat = () => {
    setMessages([
      {
        ...INITIAL_MESSAGE,
        id: `welcome-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
    setAttachedImage(null)
  }

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-poppins font-semibold shadow-2xl shadow-emerald-500/30 hover:scale-105 active:scale-95 transition-all duration-300 group border border-white/20"
        >
          <div className="relative">
            <Bot className="w-5 h-5 group-hover:rotate-12 transition-transform" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-white animate-ping" />
          </div>
          <span className="text-xs">Ask Eco AI</span>
        </button>
      )}

      {/* Floating Chat Drawer Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[92vw] sm:w-[430px] h-[590px] rounded-3xl glass-panel shadow-2xl border border-white/20 flex flex-col overflow-hidden animate-scale-in">
          {/* Top Bar */}
          <div className="p-4 bg-gradient-to-r from-emerald-600/30 via-slate-900 to-cyan-600/30 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-400 to-cyan-400 p-0.5 shadow-md shrink-0">
                <div className="w-full h-full bg-[#0B1220] rounded-[14px] flex items-center justify-center">
                  <Bot className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-poppins font-bold text-white flex items-center gap-1.5">
                  EcoVision AI Assistant
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </h3>
                <p className="text-[10px] text-slate-300 truncate">{engineStatus}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClearChat}
                title="Reset conversation"
                className="p-2 rounded-xl text-slate-400 hover:text-emerald-400 hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-950/40">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] p-3.5 rounded-2xl text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-br-none shadow-md font-medium'
                      : msg.isError
                      ? 'bg-red-950/70 text-red-200 border border-red-500/40 rounded-bl-none shadow-md'
                      : 'bg-slate-900/90 text-slate-200 border border-white/10 rounded-bl-none shadow-md'
                  }`}
                >
                  {msg.badge && (
                    <div
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold mb-1.5 px-2 py-0.5 rounded-full border ${
                        msg.isError
                          ? 'text-red-300 bg-red-500/15 border-red-500/30'
                          : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" /> {msg.badge}
                    </div>
                  )}
                  {msg.imagePreview && (
                    <div className="mb-2 overflow-hidden rounded-xl border border-white/20">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={msg.imagePreview} alt="Uploaded waste item" className="w-full max-h-36 object-cover" />
                    </div>
                  )}
                  <div className="break-words">{renderFormattedText(msg.text)}</div>
                </div>
                <span className="text-[9px] text-slate-500 mt-1 px-1">{msg.timestamp}</span>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start gap-2">
                <div className="bg-slate-900/90 text-emerald-400 border border-emerald-500/30 p-3 rounded-2xl text-xs flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>EcoVision AI is querying live data & models...</span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Attached Image Preview Bar */}
          {attachedImage && (
            <div className="px-3 py-2 bg-slate-900/90 border-t border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-xs text-emerald-300 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={attachedImage}
                  alt="Attachment preview"
                  className="w-9 h-9 rounded-lg object-cover border border-emerald-500/40 shrink-0"
                />
                <span className="truncate flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" /> Image ready for YOLOv8 + CLIP scan
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="p-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 shrink-0"
                title="Remove attachment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Prompt Chips */}
          <div className="p-2.5 bg-slate-900/60 border-t border-white/10 overflow-x-auto whitespace-nowrap scrollbar-none flex gap-2">
            {samplePrompts.map((p, i) => (
              <button
                type="button"
                key={i}
                onClick={() => handleSend(p)}
                disabled={isLoading}
                className="text-[10px] px-3 py-1.5 rounded-full bg-white/5 hover:bg-emerald-500/20 hover:border-emerald-500/40 border border-white/10 text-slate-300 hover:text-emerald-300 transition-all shrink-0 disabled:opacity-50"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Voice Recording Status Banner */}
          {isRecording && (
            <div className="px-4 py-2 bg-emerald-500/20 border-t border-emerald-500/30 flex items-center justify-between text-xs text-emerald-300">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" /> Listening... speak your question
              </span>
              <button
                type="button"
                onClick={toggleRecording}
                className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30"
              >
                Stop
              </button>
            </div>
          )}

          {/* Input Box */}
          <div className="p-3 bg-slate-900/90 border-t border-white/10 flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleImageSelect}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-xl bg-white/5 text-slate-400 hover:text-emerald-400 border border-white/10 transition-colors"
              title="Attach Image for AI Analysis"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleRecording}
              className={`p-2.5 rounded-xl border transition-all ${
                isRecording
                  ? 'bg-red-500/20 text-red-400 border-red-500/40 animate-pulse'
                  : 'bg-white/5 text-slate-400 hover:text-white border-white/10'
              }`}
              title={isRecording ? 'Stop Voice Input' : 'Voice Input'}
            >
              {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isLoading && handleSend()}
              placeholder="Ask AI or attach an image..."
              className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/50"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={isLoading || (!input.trim() && !attachedImage)}
              className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-white hover:scale-105 transition-transform disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
