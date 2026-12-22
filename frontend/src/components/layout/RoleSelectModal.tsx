'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { X, User, Building2, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react'

interface RoleSelectModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function RoleSelectModal({ isOpen, onClose }: RoleSelectModalProps) {
  const router = useRouter()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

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

  if (!isOpen || !mounted) return null

  const handleSelectRole = (roleId: string, route: string) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('ecovision_selected_role', roleId)
    }
    onClose()
    router.push(route)
  }

  const roles = [
    {
      id: 'citizen',
      title: 'Citizen',
      icon: User,
      badge: 'User Portal',
      description: 'Scan waste items, calculate carbon offset, earn Green Points, and discover nearby recycling hubs.',
      color: 'from-emerald-500 to-teal-500',
      borderColor: 'border-emerald-500/30 hover:border-emerald-400',
      iconBg: 'bg-emerald-500/10 text-emerald-400',
      btnBg: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950',
      route: '/login?role=citizen'
    },
    {
      id: 'company',
      title: 'Recycling Company',
      icon: Building2,
      badge: 'B2B Partner',
      description: 'Post raw waste material requirements, accept recycling pickup orders, and access B2B analytics.',
      color: 'from-cyan-500 to-blue-500',
      borderColor: 'border-cyan-500/30 hover:border-cyan-400',
      iconBg: 'bg-cyan-500/10 text-cyan-400',
      btnBg: 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white',
      route: '/login?role=company'  // direct — no intermediate redirect
    },
    {
      id: 'admin',
      title: 'Admin',
      icon: ShieldCheck,
      badge: 'System Control',
      description: 'Manage platform operations, verify recycling companies, audit predictions, and view system logs.',
      color: 'from-purple-500 to-indigo-500',
      borderColor: 'border-purple-500/30 hover:border-purple-400',
      iconBg: 'bg-purple-500/10 text-purple-400',
      btnBg: 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white',
      route: '/login?role=admin'    // direct — no intermediate redirect
    }
  ]

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-xl" onClick={onClose}>
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="w-full max-w-4xl max-h-[calc(100vh-2rem)] bg-[#0F172A]/90 border border-white/15 rounded-[32px] p-6 sm:p-10 shadow-[0_25px_70px_rgba(0,0,0,0.8)] relative overflow-y-auto font-poppins my-auto"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors border border-white/10"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header */}
          <div className="text-center space-y-3 max-w-xl mx-auto mb-8 sm:mb-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> EcoVision AI Authentication
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Welcome to EcoVision AI
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Choose your role to continue.
            </p>
          </div>

          {/* Three Premium Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {roles.map((r, idx) => {
              const Icon = r.icon
              return (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.35, delay: idx * 0.1, ease: 'easeOut' }}
                  onClick={() => handleSelectRole(r.id, r.route)}
                  className={`group p-6 rounded-3xl bg-slate-900/80 border ${r.borderColor} backdrop-blur-md flex flex-col justify-between space-y-6 transition-all duration-300 hover:-translate-y-1.5 shadow-xl cursor-pointer`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`w-12 h-12 rounded-2xl ${r.iconBg} flex items-center justify-center border border-white/10 shadow-inner group-hover:scale-110 transition-transform`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
                        {r.badge}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-white group-hover:text-emerald-400 transition-colors">
                        {r.title}
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {r.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSelectRole(r.id, r.route)
                    }}
                    className={`w-full py-3.5 px-4 rounded-2xl ${r.btnBg} font-bold text-xs shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2 group-hover:scale-[1.02] active:scale-95`}
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                </motion.div>
              )
            })}
          </div>

        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  )
}
