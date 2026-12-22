import React from 'react'
import ProtectedRoute from '@/components/layout/ProtectedRoute'

export default function UserPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['user', 'admin']}>
      <div className="w-full font-poppins antialiased p-4 sm:p-6 lg:p-8">
        {children}
      </div>
    </ProtectedRoute>
  )
}
