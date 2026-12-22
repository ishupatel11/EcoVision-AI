'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function CompanyInventoryPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/company/marketplace?tab=inventory')
  }, [router])

  return (
    <div className="py-12 text-center text-slate-400 text-xs font-poppins">
      Redirecting to Marketplace Inventory...
    </div>
  )
}
