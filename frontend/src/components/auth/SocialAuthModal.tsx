'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Loader2, X, Plus, Check } from 'lucide-react'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/store/authStore'

interface SocialAuthModalProps {
  isOpen: boolean
  onClose: () => void
  provider: 'google' | 'apple' | null
  expectedRole: 'user' | 'company' | 'admin'
}

export default function SocialAuthModal({ isOpen, onClose, provider, expectedRole }: SocialAuthModalProps) {
  const router = useRouter()
  const { setAuth } = useAuthStore()

  // Default initial account from screenshot / user role
  const defaultAccounts = provider === 'google'
    ? [
        { email: 'bhoraniyaishit@gmail.com', name: 'Ishit Bhoraniya' },
        { email: 'patel.ishu.ecovision@gmail.com', name: 'Ishu Patel' },
        { email: expectedRole === 'company' ? 'company.partner@ecovision.ai' : expectedRole === 'admin' ? 'admin@ecovision.ai' : 'green.earth.user@gmail.com', name: expectedRole === 'company' ? 'Recycling Partner Co.' : expectedRole === 'admin' ? 'EcoVision Admin' : 'Green Earth Citizen' },
      ]
    : [
        { email: 'ishit.bhoraniya@icloud.com', name: 'Ishit Bhoraniya' },
        { email: 'patel.ishu@privaterelay.appleid.com', name: 'Ishu Patel' },
        { email: expectedRole === 'company' ? 'company.apple@ecovision.ai' : expectedRole === 'admin' ? 'admin.apple@ecovision.ai' : 'user.apple@icloud.com', name: expectedRole === 'company' ? 'Recycling Partner Co.' : expectedRole === 'admin' ? 'EcoVision Admin' : 'Citizen User' },
      ]

  const [selectedAccountIndex, setSelectedAccountIndex] = useState(0)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [customEmail, setCustomEmail] = useState('')
  const [customName, setCustomName] = useState('')
  const [isEnteringCustom, setIsEnteringCustom] = useState(false)
  const [authenticating, setAuthenticating] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [isOpen])

  // Reset state when provider changes
  useEffect(() => {
    setSelectedAccountIndex(0)
    setIsEnteringCustom(false)
    setCustomEmail('')
    setCustomName('')
  }, [provider])

  if (!isOpen || !provider || !mounted) return null

  const activeEmail = isEnteringCustom ? customEmail : defaultAccounts[selectedAccountIndex]?.email || 'user@gmail.com'
  const activeName = isEnteringCustom ? (customName || customEmail.split('@')[0]) : defaultAccounts[selectedAccountIndex]?.name || 'User'

  const handleContinue = async () => {
    const emailToUse = activeEmail.trim().toLowerCase()
    if (!emailToUse || !emailToUse.includes('@')) {
      toast.error('Please select or enter a valid email address')
      return
    }

    setAuthenticating(true)
    try {
      const result = await authApi.socialLogin(
        provider,
        emailToUse,
        activeName,
        expectedRole
      )

      setAuth(result.user, result.access_token, result.refresh_token)
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('ecovision_selected_role')
      }

      toast.success(`Signed in as ${result.user.email}! 🌿`, {
        duration: 4000,
        icon: provider === 'google' ? '🌐' : '🍎',
      })

      onClose()

      if (result.user.role === 'admin') {
        router.push('/admin/dashboard')
      } else if (result.user.role === 'company') {
        router.push('/company/dashboard')
      } else {
        router.push('/dashboard')
      }
    } catch (err: any) {
      if (!err?._toastShown) {
        toast.error(`Failed to sign in with ${provider === 'google' ? 'Google' : 'Apple'}.`)
      }
    } finally {
      setAuthenticating(false)
    }
  }

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm font-sans" onClick={onClose}>
        
        {/* Main Google/Apple OAuth Container matching screenshot */}
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="w-full max-w-4xl max-h-[calc(100vh-2rem)] bg-[#1e1f20] text-[#e3e2e6] rounded-[28px] border border-[#2d2e31] shadow-[0_20px_60px_rgba(0,0,0,0.8)] overflow-y-auto relative my-auto"
        >
          {/* Header Bar */}
          <div className="px-6 py-4 border-b border-[#2d2e31] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {provider === 'google' ? (
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.4 8.9 5 12 5z" />
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z" />
                  <path fill="#FBBC05" d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.4C.6 9.4 0 11.6 0 14s.6 4.6 1.6 6.6l3.7-2.9z" />
                  <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.4-6.7-5.3L1.6 16C3.5 19.8 7.4 23 12 23z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 fill-white" viewBox="0 0 170 170">
                  <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.16-1.9-14.48-6.1-3.35-2.76-7.29-7.46-11.83-14.12-7.51-11.02-13.25-23.47-17.21-37.36-3.97-13.88-5.95-26.68-5.95-38.39 0-16.14 3.97-29.28 11.9-39.42 7.93-10.14 17.84-15.31 29.74-15.52 4.47 0 9.54 1.15 15.22 3.44 5.68 2.29 9.58 3.44 11.71 3.44 1.77 0 5.72-1.19 11.85-3.57 6.13-2.38 11.2-3.48 15.21-3.31 11.53.64 21.03 4.9 28.51 12.78-10.37 6.25-15.42 14.88-15.15 25.89.27 10.1 4.24 18.39 11.91 24.87 4.54 3.86 9.68 6.58 15.42 8.16-2.45 7.15-5.69 14.47-9.72 21.96zm-24.97-104.9c0 7.74-2.81 15.01-8.43 21.8-5.62 6.78-12.74 10.74-21.36 11.87-.27-1.1-.41-2.14-.41-3.13 0-7.6 3.01-14.99 9.03-22.17 6.02-7.18 13.39-11.19 22.11-12.03.14 1.13.21 2.15.21 3.05z" />
                </svg>
              )}
              <span className="font-semibold text-sm">Sign in with {provider === 'google' ? 'Google' : 'Apple'}</span>
            </div>
            <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-[#2d2e31] transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body: Google OAuth UI */}
          <div className="p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            
            {/* Left Column: Logo, Heading & Interactive Account Selector */}
            <div className="space-y-6">
              
              {/* App Squircle Icon */}
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-lg flex items-center justify-center">
                <div className="w-full h-full rounded-[14px] bg-[#1e1f20] flex items-center justify-center">
                  <span className="text-2xl">🌿</span>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-normal text-white tracking-tight leading-tight">
                  You&apos;re signing back in to EcoVision AI
                </h2>
              </div>

              {/* Interactive Account Dropdown Pill (matching bhoraniyaishit@gmail.com ▼) */}
              <div className="relative">
                {!isEnteringCustom ? (
                  <button
                    type="button"
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="px-4 py-2.5 rounded-full border border-[#5f6368] hover:border-[#8ab4f8] bg-[#1e1f20] text-sm text-white font-medium flex items-center gap-2 transition-all cursor-pointer shadow-sm"
                  >
                    <span className="truncate max-w-[240px]">{activeEmail}</span>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                ) : (
                  <div className="space-y-2 max-w-sm">
                    <input
                      type="email"
                      required
                      autoFocus
                      placeholder={provider === 'google' ? 'enter.your.email@gmail.com' : 'enter.your.apple.id@icloud.com'}
                      value={customEmail}
                      onChange={(e) => setCustomEmail(e.target.value)}
                      className="w-full bg-[#131314] border border-[#8ab4f8] rounded-full px-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Your Name (Optional)"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        className="flex-1 bg-[#131314] border border-[#5f6368] rounded-full px-4 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setIsEnteringCustom(false)}
                        className="px-3 py-1 text-xs text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Dropdown Menu listing available Google/Apple accounts */}
                {dropdownOpen && !isEnteringCustom && (
                  <div className="absolute top-12 left-0 z-30 w-80 bg-[#2b2c2f] border border-[#444746] rounded-2xl p-2 shadow-2xl space-y-1">
                    <p className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Select {provider === 'google' ? 'Google Account' : 'Apple ID'}
                    </p>
                    {defaultAccounts.map((acc, idx) => (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => {
                          setSelectedAccountIndex(idx)
                          setDropdownOpen(false)
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between text-xs transition-colors ${selectedAccountIndex === idx ? 'bg-[#3c4043] text-white font-bold' : 'hover:bg-white/5 text-slate-300'}`}
                      >
                        <div className="truncate">
                          <p className="font-medium text-white truncate">{acc.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{acc.email}</p>
                        </div>
                        {selectedAccountIndex === idx && <Check className="w-4 h-4 text-[#8ab4f8] shrink-0" />}
                      </button>
                    ))}

                    <div className="border-t border-[#444746] pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsEnteringCustom(true)
                          setDropdownOpen(false)
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs text-[#8ab4f8] hover:bg-white/5 font-semibold flex items-center gap-2"
                      >
                        <Plus className="w-3.5 h-3.5" /> Use another {provider === 'google' ? 'Google' : 'Apple'} account...
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Legal Disclosure & Privacy Terms */}
            <div className="space-y-4 text-xs text-[#c4c7c5] leading-relaxed pt-2">
              <p>
                Review EcoVision AI&apos;s{' '}
                <a href="#" className="text-[#8ab4f8] hover:underline font-semibold">Privacy Policy</a>
                {' '}and{' '}
                <a href="#" className="text-[#8ab4f8] hover:underline font-semibold">Terms of Service</a>
                {' '}to understand how EcoVision AI will process and protect your data.
              </p>

              <p>
                To make changes at any time, go to your{' '}
                <a href="#" className="text-[#8ab4f8] hover:underline font-semibold">
                  {provider === 'google' ? 'Google Account' : 'Apple ID Settings'}
                </a>.
              </p>

              <p>
                Learn more about{' '}
                <a href="#" className="text-[#8ab4f8] hover:underline font-semibold">
                  Sign in with {provider === 'google' ? 'Google' : 'Apple'}
                </a>.
              </p>
            </div>
          </div>

          {/* Bottom Actions Row (Cancel & Continue buttons matching screenshot) */}
          <div className="px-8 py-5 border-t border-[#2d2e31] flex items-center justify-end gap-3 bg-[#1e1f20]">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-full border border-[#5f6368] hover:bg-white/5 text-sm font-semibold text-white transition-all cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleContinue}
              disabled={authenticating}
              className="px-8 py-2.5 rounded-full bg-[#a8c7fa] hover:bg-[#c2e7ff] text-[#040e29] font-bold text-sm transition-all cursor-pointer shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              {authenticating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#040e29]" /> Signing in...
                </>
              ) : (
                'Continue'
              )}
            </button>
          </div>

          {/* Footer Bar matching Google OAuth prompt */}
          <div className="px-8 py-3 bg-[#131314] text-[11px] text-slate-400 flex items-center justify-between border-t border-[#2d2e31]">
            <div className="flex items-center gap-1 cursor-pointer hover:text-slate-200">
              <span>English (United States)</span>
              <ChevronDown className="w-3 h-3" />
            </div>

            <div className="flex items-center gap-4">
              <a href="#" className="hover:text-slate-200">Help</a>
              <a href="#" className="hover:text-slate-200">Privacy</a>
              <a href="#" className="hover:text-slate-200">Terms</a>
            </div>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
