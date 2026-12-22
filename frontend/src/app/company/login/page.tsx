'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function CompanyLoginPage() {
  const router = useRouter()

  useEffect(() => {
    // Store role before redirect so login page reads it reliably
    sessionStorage.setItem('ecovision_selected_role', 'company')
    router.replace('/login?role=company')
  }, [router])

  return null
}
