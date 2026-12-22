'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  ShieldCheck, 
  Building2, 
  Search, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Clock, 
  FileText, 
  Eye, 
  Check, 
  X, 
  Ban, 
  RotateCcw, 
  HelpCircle, 
  ExternalLink, 
  Sparkles,
  MapPin,
  FileCheck,
  UserCheck
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import { useAuthStore } from '@/store/authStore'
import { adminVerificationApi, CompanyVerificationProfile } from '@/lib/api/admin_verification'

interface AdminVerificationContainerProps {
  initialStatusFilter?: string
  title?: string
  description?: string
  isDocumentsPage?: boolean
}

export function AdminVerificationContainer({
  initialStatusFilter = 'all',
  title = 'Company Document Audit & Verification Portal',
  description = 'Inspect uploaded GST, Business License, and Pollution certificates to approve or reject recycling company marketplace accounts in PostgreSQL.',
  isDocumentsPage = false
}: AdminVerificationContainerProps) {
  return (
    <AdminVerificationContent
      initialStatusFilter={isDocumentsPage ? 'approved' : initialStatusFilter}
      pageTitle={title}
      pageDescription={description}
      isDocumentsPage={isDocumentsPage}
    />
  )
}

function AdminVerificationContent({
  initialStatusFilter = 'all',
  pageTitle,
  pageDescription,
  isDocumentsPage = false
}: {
  initialStatusFilter?: string
  pageTitle: string
  pageDescription: string
  isDocumentsPage?: boolean
}) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const searchParams = useSearchParams()
  const urlStatus = searchParams?.get('status')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(urlStatus || initialStatusFilter)
  const [sort, setSort] = useState('newest')

  // Document Inspection Modal
  const [selectedCompany, setSelectedCompany] = useState<CompanyVerificationProfile | null>(null)
  const [inspectModalOpen, setInspectModalOpen] = useState(false)
  const [previewDocUrl, setPreviewDocUrl] = useState<string | null>(null)
  const [previewDocTitle, setPreviewDocTitle] = useState<string>('')

  // Admin Action Modal
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'suspend' | 'reactivate' | 'request_documents'>('approve')
  const [notes, setNotes] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [suspensionReason, setSuspensionReason] = useState('')
  const [submittingAction, setSubmittingAction] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (inspectModalOpen || actionModalOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [inspectModalOpen, actionModalOpen])

  // Fetch Verification Stats & Companies
  const { data: stats } = useQuery({ queryKey: ['admin-verification-stats'], queryFn: adminVerificationApi.getStats })
  const { data: companiesData, isLoading } = useQuery({
    queryKey: ['admin-companies', search, statusFilter, sort],
    queryFn: () => adminVerificationApi.getCompanies({ search, status_filter: statusFilter, sort }),
  })

  // Security Check: Only Admin can access
  if (user && user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto my-20 p-8 rounded-3xl glass-panel border border-red-500/30 text-center space-y-4 font-poppins">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
          <Ban className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white">403 Unauthorized Access</h2>
        <p className="text-xs text-slate-400">
          Only EcoVision AI Super Admin accounts can access the Company Verification Portal.
        </p>
      </div>
    )
  }

  const handleOpenActionModal = (company: CompanyVerificationProfile, type: 'approve' | 'reject' | 'suspend' | 'reactivate' | 'request_documents') => {
    setSelectedCompany(company)
    setActionType(type)
    setNotes('')
    setRejectionReason('')
    setSuspensionReason('')
    setActionModalOpen(true)
  }

  const handleExecuteAction = async () => {
    if (!selectedCompany) return
    setSubmittingAction(true)

    try {
      await adminVerificationApi.executeAction(selectedCompany.id, {
        action: actionType,
        verification_notes: notes,
        rejection_reason: rejectionReason,
        suspension_reason: suspensionReason,
      })

      setSubmittingAction(false)
      setActionModalOpen(false)
      setInspectModalOpen(false)
      toast.success(`Company ${selectedCompany.company_name} status updated to ${actionType.toUpperCase()}!`)

      queryClient.invalidateQueries({ queryKey: ['admin-verification-stats'] })
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] })
      queryClient.invalidateQueries({ queryKey: ['admin-users-count'] })
    } catch {
      setSubmittingAction(false)
      toast.error('Failed to execute admin action. Try again.')
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in font-poppins">
      
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-slate-950 to-emerald-950/60 border border-emerald-500/30 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-2xl relative overflow-hidden">
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Super Admin Verification Engine
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            {pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            {pageDescription}
          </p>
        </div>

        <div className="flex items-center gap-2 relative z-10">
          <span className="px-4 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold">
            Role: SUPER ADMIN
          </span>
        </div>
      </div>

      {/* KPI Stats Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-3xl glass-panel border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 font-semibold uppercase">Total Companies</span>
          <div className="text-2xl font-extrabold text-white font-mono">{stats?.total_companies ?? 0}</div>
        </div>

        <div className="p-5 rounded-3xl glass-panel border border-amber-500/30 space-y-1 bg-amber-500/5">
          <span className="text-[10px] text-amber-400 font-semibold uppercase">Pending Verification</span>
          <div className="text-2xl font-extrabold text-amber-400 font-mono">{stats?.pending_verification ?? 0}</div>
        </div>

        <div className="p-5 rounded-3xl glass-panel border border-emerald-500/30 space-y-1 bg-emerald-500/5">
          <span className="text-[10px] text-emerald-400 font-semibold uppercase">Approved Companies</span>
          <div className="text-2xl font-extrabold text-emerald-400 font-mono">{stats?.approved_companies ?? 0}</div>
        </div>

        <div className="p-5 rounded-3xl glass-panel border border-red-500/30 space-y-1 bg-red-500/5">
          <span className="text-[10px] text-red-400 font-semibold uppercase">Rejected</span>
          <div className="text-2xl font-extrabold text-red-400 font-mono">{stats?.rejected_companies ?? 0}</div>
        </div>

        <div className="p-5 rounded-3xl glass-panel border border-purple-500/30 space-y-1 bg-purple-500/5 col-span-2 lg:col-span-1">
          <span className="text-[10px] text-purple-400 font-semibold uppercase">Suspended</span>
          <div className="text-2xl font-extrabold text-purple-400 font-mono">{stats?.suspended_companies ?? 0}</div>
        </div>
      </div>

      {/* Control Bar: Search & Status Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-3xl glass-panel border border-white/10">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, GST, owner or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#0b1220] border border-white/10 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0b1220] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
          >
            <option value="all">All Verification Statuses</option>
            <option value="pending_verification">Pending Verification Only</option>
            <option value="approved">Approved Only</option>
            <option value="rejected">Rejected Only</option>
            <option value="suspended">Suspended Only</option>
            <option value="documents_requested">Documents Requested</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="bg-[#0b1220] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
          >
            <option value="newest">Newest Registration First</option>
            <option value="oldest">Oldest Registration First</option>
          </select>
        </div>

      </div>

      {/* Companies Verification Cards Stream */}
      {isLoading ? (
        <div className="py-12 text-center text-slate-400 text-xs space-y-2">
          <Sparkles className="w-6 h-6 text-emerald-400 animate-spin mx-auto" />
          <p>Querying PostgreSQL recycling company document profiles...</p>
        </div>
      ) : companiesData?.companies && companiesData.companies.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {companiesData.companies.map((c) => (
            <div 
              key={c.id}
              className="p-6 rounded-3xl glass-panel border border-white/15 hover:border-emerald-500/40 transition-all space-y-4 shadow-xl bg-slate-900/80 flex flex-col justify-between"
            >
              <div className="space-y-3">
                
                {/* Top Company Info & Status Badge */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {/* Company Logo */}
                    {c.avatar_url ? (
                      <img 
                        src={c.avatar_url} 
                        alt={c.company_name} 
                        className="w-12 h-12 rounded-2xl object-cover shadow-md shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 text-slate-950 font-bold flex items-center justify-center text-base shadow-md shrink-0">
                        {c.company_name[0]}
                      </div>
                    )}
                    <div>
                      <h3 className="text-base font-bold text-white leading-tight">{c.company_name}</h3>
                      <p className="text-xs text-slate-400">Owner: {c.owner_name} • {c.email}</p>
                      {c.phone && <p className="text-[11px] font-mono text-cyan-400">Phone: {c.phone}</p>}
                    </div>
                  </div>

                  <span className={`px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase border shrink-0 ${
                    c.verification_status === 'pending_verification' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    c.verification_status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                    c.verification_status === 'rejected' ? 'bg-red-500/10 text-red-400 border-red-500/30' :
                    c.verification_status === 'suspended' ? 'bg-purple-500/10 text-purple-400 border-purple-500/30' :
                    'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                  }`}>
                    {c.verification_status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="text-[10px] text-slate-400 uppercase block font-semibold">Business Type</span>
                    <span className="font-bold text-white truncate block">{c.business_type}</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="text-[10px] text-slate-400 uppercase block font-semibold">GST Number</span>
                    <span className="font-bold text-emerald-400 font-mono block">{c.gst_number}</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="text-[10px] text-slate-400 uppercase block font-semibold">Documents</span>
                    <span className={`font-bold font-mono block text-[11px] ${c.documents_verified ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {c.documents_verified ? '✓ Verified' : '⏳ Awaiting Review'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="text-[10px] text-slate-400 uppercase block font-semibold">Marketplace</span>
                    <span className={`font-bold font-mono block text-[11px] ${c.verification_status === 'approved' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {c.verification_status === 'approved' ? '✓ Enabled' : '✗ Disabled'}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-300 space-y-1">
                  <p className="flex items-center gap-1.5 text-slate-400">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" /> {c.address || `${c.city}, ${c.state}, ${c.country}`}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">Registered: {c.created_at}</p>
                </div>

                {c.rejection_reason && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
                    Rejection Reason: &quot;{c.rejection_reason}&quot;
                  </div>
                )}

                {c.suspension_reason && (
                  <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300">
                    Suspension Reason: &quot;{c.suspension_reason}&quot;
                  </div>
                )}
              </div>

              {/* ACTION BUTTONS */}
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">

                {/* ── Documents Page: Show Read Docs + Suspend/Reactivate only ── */}
                {isDocumentsPage ? (
                  <>
                    {/* Read Documents Button — always visible on Documents page */}
                    <button
                      onClick={() => {
                        setSelectedCompany(c)
                        setInspectModalOpen(true)
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <FileText className="w-3.5 h-3.5" /> Read Company Documents
                    </button>

                    {/* Suspend — only if currently approved */}
                    {c.verification_status === 'approved' && (
                      <button
                        onClick={() => handleOpenActionModal(c, 'suspend')}
                        className="py-2 px-4 rounded-xl bg-purple-500/10 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        <Ban className="w-3.5 h-3.5" /> Suspend
                      </button>
                    )}

                    {/* Reactivate — only if currently suspended */}
                    {c.verification_status === 'suspended' && (
                      <button
                        onClick={() => handleOpenActionModal(c, 'reactivate')}
                        className="py-2 px-4 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reactivate
                      </button>
                    )}
                  </>
                ) : (
                  /* ── Verification Page: standard full action set ── */
                  <>
                    <button
                      onClick={() => {
                        setSelectedCompany(c)
                        setInspectModalOpen(true)
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold text-xs border border-white/10 flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-400" /> Inspect Profile & Documents
                    </button>

                    {c.verification_status !== 'approved' && (
                      <button
                        onClick={() => handleOpenActionModal(c, 'approve')}
                        className="py-2 px-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs shadow flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}

                    {c.verification_status !== 'rejected' && c.verification_status !== 'approved' && (
                      <button
                        onClick={() => handleOpenActionModal(c, 'reject')}
                        className="py-2 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-semibold flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    )}

                    {c.verification_status === 'approved' && (
                      <button
                        onClick={() => handleOpenActionModal(c, 'suspend')}
                        className="py-2 px-3 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 text-xs font-semibold flex items-center gap-1"
                      >
                        <Ban className="w-3.5 h-3.5" /> Suspend
                      </button>
                    )}

                    {c.verification_status === 'suspended' && (
                      <button
                        onClick={() => handleOpenActionModal(c, 'reactivate')}
                        className="py-2 px-3 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 text-xs font-bold flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reactivate
                      </button>
                    )}
                  </>
                )}
              </div>

            </div>
          ))}
        </div>
      ) : (
        <div className="glass-panel p-12 rounded-3xl border border-white/10 text-center space-y-3 text-slate-400">
          <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto opacity-60" />
          <h3 className="text-base font-bold text-white">No company verification profiles match your filter</h3>
        </div>
      )}

      {/* DOCUMENT INSPECTION MODAL */}
      {mounted && inspectModalOpen && selectedCompany && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in font-poppins" onClick={() => setInspectModalOpen(false)}>
          <div className="w-full max-w-3xl max-h-[calc(100vh-2rem)] bg-slate-900 border border-white/20 rounded-3xl p-6 overflow-y-auto space-y-6 shadow-2xl my-auto" onClick={(e) => e.stopPropagation()}>
            
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                {/* Company Logo in modal */}
                {selectedCompany.avatar_url ? (
                  <img
                    src={selectedCompany.avatar_url}
                    alt={selectedCompany.company_name}
                    className="w-12 h-12 rounded-2xl object-cover border border-white/10 shadow-md shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center border border-emerald-500/30">
                    {selectedCompany.company_name[0]}
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-extrabold text-white">{selectedCompany.company_name}</h3>
                  <p className="text-xs text-slate-400">Owner: {selectedCompany.owner_name} • GST: {selectedCompany.gst_number}</p>
                  {/* Current Status badge */}
                  <span className={`inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${
                    selectedCompany.verification_status === 'pending_verification' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    selectedCompany.verification_status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                    selectedCompany.verification_status === 'rejected' ? 'bg-red-500/10 text-red-400 border-red-500/30' :
                    'bg-purple-500/10 text-purple-400 border-purple-500/30'
                  }`}>
                    {selectedCompany.verification_status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
              <button onClick={() => setInspectModalOpen(false)} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Registration No.</span>
                <p className="font-bold text-white font-mono">{selectedCompany.registration_number || 'REG-2026-X89'}</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Phone</span>
                <p className="font-bold text-cyan-400 font-mono">{selectedCompany.phone}</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Email</span>
                <p className="font-bold text-slate-200 truncate">{selectedCompany.email}</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Company Address</span>
                <p className="font-bold text-white">{selectedCompany.address || `${selectedCompany.city}, ${selectedCompany.state}`}</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Business Type</span>
                <p className="font-bold text-white">{selectedCompany.business_type}</p>
              </div>

              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5 space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Registration Date</span>
                <p className="font-bold text-slate-300 font-mono">{selectedCompany.created_at}</p>
              </div>

              <div className="p-3 rounded-2xl border border-white/5 space-y-0.5 bg-white/[0.03]">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Documents Status</span>
                <p className={`font-bold font-mono ${selectedCompany.documents_verified ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {selectedCompany.documents_verified ? '✓ Verified' : '⏳ Awaiting Review'}
                </p>
              </div>

              <div className="p-3 rounded-2xl border border-white/5 space-y-0.5 bg-white/[0.03]">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Marketplace Access</span>
                <p className={`font-bold font-mono ${selectedCompany.verification_status === 'approved' ? 'text-emerald-400' : 'text-red-400'}`}>
                  {selectedCompany.verification_status === 'approved' ? '✓ Enabled' : '✗ Disabled'}
                </p>
              </div>
            </div>

            {/* Document Links */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Uploaded Compliance Licenses</h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="flex items-center gap-2"><FileText className="w-4 h-4 text-emerald-400" /> Business License</span>
                    <span className="text-[10px] text-emerald-400 font-mono">PDF / Certificate</span>
                  </div>
                  <button 
                    onClick={() => {
                      setPreviewDocUrl(selectedCompany.business_license_url)
                      setPreviewDocTitle(`${selectedCompany.company_name} - Business License`)
                    }}
                    className="w-full py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview License Document
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="flex items-center gap-2"><FileCheck className="w-4 h-4 text-cyan-400" /> Pollution Clearance</span>
                    <span className="text-[10px] text-cyan-400 font-mono">NOC / PCB Certificate</span>
                  </div>
                  <button 
                    onClick={() => {
                      setPreviewDocUrl(selectedCompany.pollution_certificate_url)
                      setPreviewDocTitle(`${selectedCompany.company_name} - Pollution Clearance NOC`)
                    }}
                    className="w-full py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview Pollution Certificate
                  </button>
                </div>
              </div>
            </div>

            {/* Document Preview Viewer */}
            {previewDocUrl && (
              <div className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/30 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-300 font-bold">
                  <span>{previewDocTitle}</span>
                  <button onClick={() => setPreviewDocUrl(null)} className="text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-center space-y-2">
                  <FileText className="w-8 h-8 text-cyan-400 mx-auto opacity-70" />
                  <p className="text-xs text-slate-300 font-mono truncate">{previewDocUrl}</p>
                  <a 
                    href={previewDocUrl} 
                    target="_blank" 
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs shadow"
                  >
                    Open Document in New Window <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {/* Footer Action Buttons */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                onClick={() => setInspectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold"
              >
                Close
              </button>

              <div className="flex items-center gap-2">
                {/* Documents page — Suspend or Reactivate from modal */}
                {isDocumentsPage && selectedCompany.verification_status === 'approved' && (
                  <button
                    onClick={() => { setInspectModalOpen(false); handleOpenActionModal(selectedCompany, 'suspend') }}
                    className="px-4 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" /> Suspend Company
                  </button>
                )}

                {isDocumentsPage && selectedCompany.verification_status === 'suspended' && (
                  <button
                    onClick={() => { setInspectModalOpen(false); handleOpenActionModal(selectedCompany, 'reactivate') }}
                    className="px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs font-bold flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reactivate Company
                  </button>
                )}

                {/* Verification page — Approve from modal */}
                {!isDocumentsPage && selectedCompany.verification_status !== 'approved' && (
                  <button
                    onClick={() => handleOpenActionModal(selectedCompany, 'approve')}
                    className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs shadow"
                  >
                    Approve Company
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>,
        document.body
      )}

      {/* ADMIN ACTION EXECUTION MODAL */}
      {mounted && actionModalOpen && selectedCompany && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in font-poppins" onClick={() => setActionModalOpen(false)}>
          <div className="w-full max-w-md bg-slate-900 border border-white/20 rounded-3xl p-6 space-y-4 shadow-2xl max-h-[calc(100vh-2rem)] overflow-y-auto my-auto" onClick={(e) => e.stopPropagation()}>
            
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Action: {actionType.toUpperCase()}
              </h3>
              <button onClick={() => setActionModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Company: <span className="font-bold text-white">{selectedCompany.company_name}</span> ({selectedCompany.email})
            </p>

            {actionType === 'reject' && (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300 uppercase">Rejection Reason *</label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Specify why legal or license documents were rejected..."
                  className="w-full bg-[#0b1220] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-red-500/50 h-20"
                />
              </div>
            )}

            {actionType === 'suspend' && (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300 uppercase">Suspension Reason *</label>
                <textarea
                  value={suspensionReason}
                  onChange={(e) => setSuspensionReason(e.target.value)}
                  placeholder="Specify violation or suspension reason..."
                  className="w-full bg-[#0b1220] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500/50 h-20"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-300 uppercase">Audit Verification Notes (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal admin audit notes..."
                className="w-full bg-[#0b1220] border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
              <button
                onClick={() => setActionModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>

              <button
                onClick={handleExecuteAction}
                disabled={submittingAction}
                className={`px-5 py-2 rounded-xl font-bold text-xs shadow transition-all ${
                  actionType === 'approve' || actionType === 'reactivate'
                    ? 'bg-emerald-500 text-slate-950 hover:scale-105'
                    : actionType === 'reject'
                    ? 'bg-red-500 text-white hover:scale-105'
                    : 'bg-purple-500 text-white hover:scale-105'
                }`}
              >
                {submittingAction ? 'Executing...' : `Confirm ${actionType.toUpperCase()}`}
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}

    </div>
  )
}
