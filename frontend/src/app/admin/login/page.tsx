'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminLoginPage() {
  const router = useRouter()

  useEffect(() => {
    // Store role before redirect so login page reads it reliably
    sessionStorage.setItem('ecovision_selected_role', 'admin')
    router.replace('/login?role=admin')
  }, [router])

  return null
}
