'use client'

import { AdminVerificationContainer } from '@/components/admin/AdminVerificationContainer'

export default function AdminDocumentsPage() {
  return (
    <AdminVerificationContainer 
      isDocumentsPage={true}
      initialStatusFilter="approved"
      title="Company Document Audit & Compliance Vault"
      description="Inspect uploaded GST, Business License, and Pollution NOC certificates for accepted recycling companies, with administrative Suspend and Reactivate controls."
    />
  )
}
