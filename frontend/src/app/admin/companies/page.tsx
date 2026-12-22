'use client'

import { AdminVerificationContainer } from '@/components/admin/AdminVerificationContainer'

export default function AdminCompaniesPage() {
  return (
    <AdminVerificationContainer 
      initialStatusFilter="approved"
      title="Approved Recycling Companies Management"
      description="Directory of verified and approved recycling company partners operating on the EcoVision AI platform."
    />
  )
}
