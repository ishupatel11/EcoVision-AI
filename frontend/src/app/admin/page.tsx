'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminPortalIndex() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/admin/dashboard')
  }, [router])

  return (
    <div className="h-64 flex items-center justify-center text-slate-400 text-xs">
      Redirecting to Super Admin Dashboard...
    </div>
  )
}
