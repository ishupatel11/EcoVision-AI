'use client'

import React from 'react'
import { AlertTriangle, XCircle, FileQuestion, Upload } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import Link from 'next/link'

export default function CompanySuspensionBanner() {
  const { user } = useAuthStore()

  if (!user || user.role !== 'company') return null

  const status = user.verification_status || 'approved'
  if (status === 'approved') return null

  if (status === 'suspended') {
    return (
      <div className="mb-6 p-5 rounded-3xl bg-gradient-to-r from-red-950/90 via-slate-900/90 to-red-950/90 border border-red-500/50 shadow-[0_0_30px_rgba(239,68,68,0.25)] animate-fade-in font-poppins">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/40 flex items-center justify-center shrink-0 shadow-lg mt-0.5">
              <AlertTriangle className="w-5 h-5 animate-pulse text-red-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-white text-base tracking-tight">⚠️ COMPANY ACCOUNT SUSPENDED BY SUPER ADMIN</span>
                <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 text-[10px] font-mono font-bold uppercase">
                  SUSPENDED
                </span>
              </div>
              <p className="text-xs text-red-200/90 font-medium">
                Suspension Reason: <span className="font-bold underline text-white">"{user.suspension_reason || 'Compliance document audit required by Super Admin.'}"</span>
              </p>
              <p className="text-[11px] text-slate-400">
                Your company waste listings and incoming pickup matches are currently paused. Re-upload valid GST/License documents to reactivate.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/company/verification"
              className="px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow"
            >
              <Upload className="w-4 h-4" /> View Verification & Re-upload Docs
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'rejected') {
    return (
      <div className="mb-6 p-5 rounded-3xl bg-gradient-to-r from-red-950/80 via-slate-900/90 to-red-950/80 border border-red-500/40 shadow-xl animate-fade-in font-poppins">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/40 flex items-center justify-center shrink-0 shadow-lg mt-0.5">
              <XCircle className="w-5 h-5 text-red-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-white text-base tracking-tight">❌ VERIFICATION REJECTED BY ADMIN</span>
                <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 text-[10px] font-mono font-bold uppercase">
                  REJECTED
                </span>
              </div>
              <p className="text-xs text-red-200 font-medium">
                Rejection Reason: <span className="font-bold underline text-white">"{user.rejection_reason || 'GST registration or license documents failed verification.'}"</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'documents_requested') {
    return (
      <div className="mb-6 p-5 rounded-3xl bg-gradient-to-r from-amber-950/80 via-slate-900/90 to-amber-950/80 border border-amber-500/40 shadow-xl animate-fade-in font-poppins">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-lg mt-0.5">
              <FileQuestion className="w-5 h-5 text-amber-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-white text-base tracking-tight">📋 COMPLIANCE DOCUMENTS REQUESTED</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 text-[10px] font-mono font-bold uppercase">
                  ACTION REQUIRED
                </span>
              </div>
              <p className="text-xs text-amber-200 font-medium">
                Notes from Admin: <span className="font-bold underline text-white">"{user.verification_notes || 'Please upload updated State Pollution Control Board Certificate.'}"</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return null
}
