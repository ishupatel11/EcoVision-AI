'use client'

import React, { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { 
  X, 
  Send, 
  Image as ImageIcon, 
  MapPin, 
  CheckCheck, 
  Sparkles, 
  ExternalLink
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { companyApi, ChatMessageItem, PickupRequestItem } from '@/lib/api/company'
import { useAuthStore } from '@/store/authStore'
import { getWsBaseUrl } from '@/lib/api'
import toast from 'react-hot-toast'

interface ChatDrawerProps {
  isOpen: boolean
  onClose: () => void
  request: PickupRequestItem | null
}

export default function ChatDrawer({ isOpen, onClose, request }: ChatDrawerProps) {
  const { user } = useAuthStore()
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [loading, setLoading] = useState(false)
  const [mounted, setMounted] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isCompany = user?.role === 'company' || user?.role === 'admin'
  const recipientName = isCompany ? request?.user_name || 'Citizen Seller' : request?.company_name || 'Verified Buyer'

  // Fetch chat history on request select
  useEffect(() => {
    setMessages([])
    if (isOpen && request?.id) {
      fetchMessages(request.id)
    }
  }, [isOpen, request?.id])

  // Real-time WebSocket connection for live messages
  useEffect(() => {
    if (!isOpen || !request?.id) return

    const wsUrl = getWsBaseUrl()
    const token = useAuthStore.getState().accessToken
    const socket = new WebSocket(`${wsUrl}?token=${token}`)

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (payload.event === 'chat_message' && payload.data?.request_id === request.id) {
          setMessages((prev) => {
            const clean = prev.filter((m) => !(
              m.id === payload.data.id ||
              (m.id.startsWith('temp_') && m.text_content === payload.data.text_content && m.sender_role === payload.data.sender_role)
            ))
            return [...clean, payload.data]
          })
          scrollToBottom()
        }
      } catch {
        // Fallback
      }
    }

    return () => {
      socket.close()
    }
  }, [isOpen, request?.id])

  const fetchMessages = async (reqId: string) => {
    setLoading(true)
    try {
      const res = await companyApi.getChatMessages(reqId)
      setMessages(res.messages || [])
      scrollToBottom()
    } catch {
      // Fallback
    } finally {
      setLoading(false)
    }
  }

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)
  }

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!inputMessage.trim() || !request?.id) return

    const textToSend = inputMessage.trim()
    setInputMessage('')

    // Optimistic local add
    const tempMsg: ChatMessageItem = {
      id: `temp_${Date.now()}`,
      request_id: request.id,
      sender_id: user?.id || '',
      sender_name: user?.full_name || 'Me',
      sender_role: isCompany ? 'company' : 'user',
      message_type: 'text',
      text_content: textToSend,
      is_read: false,
      created_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setMessages((prev) => [...prev, tempMsg])
    scrollToBottom()

    try {
      const res = await companyApi.sendChatMessage(request.id, {
        message_type: 'text',
        text_content: textToSend,
      })

      if (res?.chat) {
        setMessages((prev) => {
          const alreadyInList = prev.some((m) => m.id === res.chat.id)
          if (alreadyInList) {
            return prev.filter((m) => m.id !== tempMsg.id)
          }
          return prev.map((m) => (m.id === tempMsg.id ? res.chat : m))
        })
      }
    } catch {
      toast.error('Failed to send message')
    }
  }

  const handleSendImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !request?.id) return

    const reader = new FileReader()
    reader.onload = async () => {
      const imgUrl = reader.result as string
      try {
        const res = await companyApi.sendChatMessage(request.id, {
          message_type: 'image',
          image_url: imgUrl,
          text_content: 'Attached waste item photo',
        })
        if (res?.chat) {
          setMessages((prev) => [...prev, res.chat])
          scrollToBottom()
        }
      } catch {
        toast.error('Failed to share image')
      }
    }
    reader.readAsDataURL(file)
  }

  const handleShareLocation = async () => {
    if (!request?.id) return
    const address = request.pickup_address || 'SG Highway, Ahmedabad, Gujarat'

    try {
      const res = await companyApi.sendChatMessage(request.id, {
        message_type: 'location',
        text_content: `📍 Pickup Location: ${address}`,
        location_data: { lat: 23.0225, lng: 72.5714, address }
      })
      if (res?.chat) {
        setMessages((prev) => [...prev, res.chat])
        scrollToBottom()
      }
    } catch {
      toast.error('Failed to share location')
    }
  }

  if (!isOpen || !request || !mounted) return null

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[99999] overflow-hidden bg-slate-950/75 backdrop-blur-sm flex justify-end font-poppins">
        
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          className="w-full max-w-md bg-[#0F172A] border-l border-white/15 flex flex-col h-full shadow-[0_0_80px_rgba(0,0,0,0.9)] relative"
        >
          
          {/* Header */}
          <div className="p-4 bg-slate-900/90 border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 text-slate-950 font-bold flex items-center justify-center text-sm shadow-md">
                  {recipientName[0]}
                </div>
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-900 shadow-[0_0_8px_#22c55e]" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white leading-none">{recipientName}</h3>
                  <span className="text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/30">
                    {isCompany ? 'CITIZEN SELLER' : 'BUYER'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block" />
                  WebSocket Active • {request.waste_category.replace('_', ' ').toUpperCase()} ({request.estimated_weight_ton} Ton)
                </p>
              </div>
            </div>

            <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Request Quick Summary Banner */}
          <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-500/20 text-xs text-emerald-400 flex items-center justify-between shrink-0 font-mono">
            <span>Req ID: #{request.id.slice(0, 8)}</span>
            <span className="font-bold uppercase bg-emerald-500/20 px-2 py-0.5 rounded text-[10px]">
              Status: {request.status.replace('_', ' ')}
            </span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {loading ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
                <span>Loading secure encrypted chat...</span>
              </div>
            ) : messages.length > 0 ? (
              messages.map((msg) => {
                const isMe = (isCompany && msg.sender_role === 'company') || (!isCompany && msg.sender_role === 'user')
                const senderNameLabel = msg.sender_role === 'company'
                  ? (request.company_name || 'Company Buyer')
                  : (request.user_name || msg.sender_name || 'Citizen Seller')

                return (
                  <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1">
                      <span className="font-semibold text-slate-300">{senderNameLabel}</span>
                      <span>•</span>
                      <span>{msg.created_at}</span>
                    </div>

                    <div className={`max-w-[80%] rounded-2xl p-3.5 text-xs text-white shadow-md leading-relaxed ${
                      isMe 
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 rounded-tr-none text-white' 
                        : 'bg-white/[0.06] border border-white/10 rounded-tl-none text-slate-200'
                    }`}>
                      
                      {/* Image Message */}
                      {msg.message_type === 'image' && msg.image_url && (
                        <div className="space-y-2 mb-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={msg.image_url}
                            alt="Chat Attachment"
                            className="w-full max-h-48 object-cover rounded-xl border border-white/10 cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => window.open(msg.image_url, '_blank')}
                          />
                        </div>
                      )}

                      {/* Location Message */}
                      {msg.message_type === 'location' && (
                        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/10 space-y-1.5 text-xs mb-1">
                          <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                            <MapPin className="w-4 h-4" /> Live Pickup GPS Location
                          </div>
                          <p className="text-[11px] text-slate-300">{msg.text_content}</p>
                          <a
                            href={`https://maps.google.com/?q=${msg.location_data?.lat || 23.0225},${msg.location_data?.lng || 72.5714}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-cyan-400 hover:underline font-bold"
                          >
                            Open in Google Maps <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                      {/* Text Message */}
                      {msg.text_content && msg.message_type !== 'location' && (
                        <p>{msg.text_content}</p>
                      )}

                      <div className="flex items-center justify-end gap-1 mt-1 text-[9px] opacity-70">
                        <CheckCheck className="w-3 h-3 text-emerald-300" />
                      </div>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs space-y-2 text-center p-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <Send className="w-6 h-6" />
                </div>
                <p className="font-bold text-white">No messages yet</p>
                <p className="text-[11px] text-slate-400">Start the real-time conversation to coordinate waste pickup date, time, and address details.</p>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Typing Indicator */}
          {isTyping && (
            <div className="px-4 py-1.5 text-[11px] text-emerald-400 italic flex items-center gap-1.5 bg-slate-900/50">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" />
              <span>{recipientName} is typing...</span>
            </div>
          )}

          {/* Input Action Bar */}
          <form onSubmit={handleSendMessage} className="p-3 bg-slate-900/90 border-t border-white/10 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              title="Attach Waste Photo"
            >
              <ImageIcon className="w-4 h-4 text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={handleShareLocation}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              title="Share GPS Location"
            >
              <MapPin className="w-4 h-4 text-cyan-400" />
            </button>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleSendImage}
              accept="image/*"
              className="hidden"
            />

            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 bg-white/5 border border-white/10 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-all"
            />

            <button
              type="submit"
              disabled={!inputMessage.trim()}
              className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold hover:scale-105 active:scale-95 transition-all disabled:opacity-40 shadow-md"
            >
              <Send className="w-4 h-4 text-slate-950" />
            </button>
          </form>

        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
