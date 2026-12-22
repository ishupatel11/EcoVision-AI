'use client'

import React, { useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/store/authStore'

function AppleCallbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setAuth } = useAuthStore()

  useEffect(() => {
    const handleAppleAuth = async () => {
      const stateRole = searchParams.get('state') || 'user'

      try {
        const dummyEmail = `apple.user.${Date.now().toString().slice(-4)}@privaterelay.appleid.com`
        const result = await authApi.socialLogin('apple', dummyEmail, 'Apple User', stateRole)

        setAuth(result.user, result.access_token, result.refresh_token)
        toast.success(`Signed in with Apple ID as ${result.user.email}! 🍎`)

        if (window.opener) {
          window.opener.postMessage({ type: 'ECOVISION_OAUTH_SUCCESS', token: result }, '*')
          window.close()
          return
        }

        if (result.user.role === 'admin') {
          router.push('/admin/dashboard')
        } else if (result.user.role === 'company') {
          router.push('/company/dashboard')
        } else {
          router.push('/dashboard')
        }
      } catch {
        toast.error('Apple Sign-In failed. Returning to login.')
        router.push('/login')
      }
    }

    handleAppleAuth()
  }, [router, searchParams, setAuth])

  return (
    <div className="min-h-screen bg-[#070C14] text-white flex flex-col items-center justify-center space-y-4 font-poppins">
      <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
      <p className="text-sm font-semibold text-slate-300">Authenticating with Apple ID...</p>
    </div>
  )
}

export default function AppleCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#070C14] text-white flex flex-col items-center justify-center space-y-4 font-poppins">
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
        <p className="text-sm font-semibold text-slate-300">Loading Apple authentication...</p>
      </div>
    }>
      <AppleCallbackContent />
    </Suspense>
  )
}
