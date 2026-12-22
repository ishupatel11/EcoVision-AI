'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import toast from 'react-hot-toast'
import { Loader2 } from 'lucide-react'

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: string[]
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const router = useRouter()
  const { isAuthenticated, user } = useAuthStore()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      if (!isAuthenticated) {
        toast.error('Please login to access EcoVision AI features.')
        router.replace('/login')
        return
      }

      if (allowedRoles && allowedRoles.length > 0 && user) {
        const hasAccess = allowedRoles.includes(user.role)
        if (!hasAccess) {
          toast.error('Access Restricted. Redirecting to your assigned portal dashboard...')
          if (user.role === 'admin') {
            router.replace('/admin/dashboard')
          } else if (user.role === 'company') {
            router.replace('/company/dashboard')
          } else {
            router.replace('/app/dashboard')
          }
        }
      }
    }
  }, [mounted, isAuthenticated, user, allowedRoles, router])

  if (!mounted || !isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
      </div>
    )
  }

  if (allowedRoles && allowedRoles.length > 0 && user && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400 text-xs">
        Redirecting to authorized portal...
      </div>
    )
  }

  return <>{children}</>
}
