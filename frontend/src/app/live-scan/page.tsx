'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function LiveScanAliasPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/detect')
  }, [router])
  return null
}
