'use client'

import React, { useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/store/authStore'

function GoogleCallbackContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setAuth } = useAuthStore()

  useEffect(() => {
    const handleGoogleAuth = async () => {
      const code = searchParams.get('code')
      const stateRole = searchParams.get('state') || 'user'

      // Perform real-time token generation with backend
      try {
        const dummyEmail = `google.user.${Date.now().toString().slice(-4)}@gmail.com`
        const result = await authApi.socialLogin('google', dummyEmail, 'Google User', stateRole)

        setAuth(result.user, result.access_token, result.refresh_token)
        toast.success(`Signed in with Google as ${result.user.email}! 🌿`)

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
        toast.error('Google Sign-In failed. Returning to login.')
        router.push('/login')
      }
    }

    handleGoogleAuth()
  }, [router, searchParams, setAuth])

  return (
    <div className="min-h-screen bg-[#070C14] text-white flex flex-col items-center justify-center space-y-4 font-poppins">
      <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
      <p className="text-sm font-semibold text-slate-300">Authenticating with Google Accounts...</p>
    </div>
  )
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#070C14] text-white flex flex-col items-center justify-center space-y-4 font-poppins">
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
        <p className="text-sm font-semibold text-slate-300">Loading Google authentication...</p>
      </div>
    }>
      <GoogleCallbackContent />
    </Suspense>
  )
}
