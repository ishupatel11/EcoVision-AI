import React, { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import { getWsBaseUrl } from '@/lib/api'

const WS_BASE = getWsBaseUrl()

export function useWebSocket() {
  const queryClient = useQueryClient()
  const { accessToken, user, setUser } = useAuthStore()
  const socketRef = useRef<WebSocket | null>(null)
  const userRef = useRef(user)

  useEffect(() => {
    userRef.current = user
  }, [user])

  useEffect(() => {
    if (!accessToken) return

    const wsUrl = `${WS_BASE}?token=${accessToken}`
    const socket = new WebSocket(wsUrl)
    socketRef.current = socket

    socket.onopen = () => {
      console.log('WebSocket Connected to EcoVision AI Server')
    }

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        const { event: eventName, data } = payload

        if (eventName === 'DETECTION_PROCESSED') {
          toast.success(`Scan Complete! +${data.points_awarded} Green Points 🌿`, {
            duration: 4000,
            icon: '🎉',
          })
          queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
          queryClient.invalidateQueries({ queryKey: ['detection-history'] })
          queryClient.invalidateQueries({ queryKey: ['leaderboard'] })

          if (userRef.current) {
            setUser({
              ...userRef.current,
              green_points: data.green_points,
              total_co2_saved: data.total_co2_saved,
              eco_score: data.eco_score,
            })
          }
        } else if (eventName === 'BADGE_UNLOCKED') {
          toast.success(`New Badge Unlocked: ${data.name}! ${data.icon || '🏆'}`, {
            duration: 6000,
          })
          queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
        } else if (eventName === 'LEADERBOARD_UPDATED') {
          queryClient.invalidateQueries({ queryKey: ['leaderboard'] })
        } else if (eventName === 'pickup_status_update' || eventName === 'PICKUP_STATUS_UPDATE') {
          const statusText = (data.status || 'updated').replace(/_/g, ' ').toUpperCase()
          toast.success(`Pickup Request Update: ${statusText}! 🚚`, {
            duration: 5000,
            icon: '📦',
          })
          queryClient.invalidateQueries({ queryKey: ['my-pickups'] })
          queryClient.invalidateQueries({ queryKey: ['user-dashboard'] })
          queryClient.invalidateQueries({ queryKey: ['company-requests'] })
        } else if (eventName === 'verification_status_update' || eventName === 'VERIFICATION_STATUS_UPDATE') {
          const status = data?.status || ''
          const msg = data?.message || `Company Account Status: ${status.toUpperCase()}`
          if (status === 'suspended' || status === 'rejected') {
            toast.error(msg, { duration: 8000, icon: '⚠️' })
          } else {
            toast.success(msg, { duration: 6000, icon: '🎉' })
          }

          if (userRef.current) {
            setUser({
              ...userRef.current,
              verification_status: status,
              suspension_reason: data?.suspension_reason || userRef.current.suspension_reason,
              rejection_reason: data?.rejection_reason || userRef.current.rejection_reason,
            })
          }

          queryClient.invalidateQueries({ queryKey: ['notifications'] })
          queryClient.invalidateQueries({ queryKey: ['company-profile'] })
          queryClient.invalidateQueries({ queryKey: ['company-requests'] })
          queryClient.invalidateQueries({ queryKey: ['admin-companies'] })
        }
      } catch (e) {
        console.error('Error parsing WebSocket message:', e)
      }
    }

    socket.onclose = () => {
      console.log('WebSocket Disconnected')
    }

    return () => {
      socket.close()
    }
  }, [accessToken, queryClient, setUser])
}
