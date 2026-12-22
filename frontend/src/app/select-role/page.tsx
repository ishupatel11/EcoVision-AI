'use client'

import React, { useState } from 'react'
import RoleSelectModal from '@/components/layout/RoleSelectModal'
import { useRouter } from 'next/navigation'

export default function SelectRolePage() {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(true)

  return (
    <div className="min-h-screen bg-[#070C14]">
      <RoleSelectModal isOpen={isOpen} onClose={() => router.push('/')} />
    </div>
  )
}
