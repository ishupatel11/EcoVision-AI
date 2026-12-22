'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function CompanyPortalIndex() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/company/dashboard')
  }, [router])

  return (
    <div className="h-64 flex items-center justify-center text-slate-400 text-xs">
      Redirecting to Company Operations Dashboard...
    </div>
  )
}
