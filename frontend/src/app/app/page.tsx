'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function UserPortalIndex() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/app/dashboard')
  }, [router])

  return (
    <div className="h-64 flex items-center justify-center text-slate-400 text-xs">
      Redirecting to User Dashboard...
    </div>
  )
}
