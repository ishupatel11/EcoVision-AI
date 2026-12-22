'use client'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Trophy, Leaf, Wind, Camera } from 'lucide-react'
import { GlassCard } from '@/components/ui/GlassCard'
import { analyticsApi } from '@/lib/api/analytics'
import { useAuthStore } from '@/store/authStore'

import ProtectedRoute from '@/components/layout/ProtectedRoute'

export default function LeaderboardPage() {
  return (
    <ProtectedRoute>
      <LeaderboardPageContent />
    </ProtectedRoute>
  )
}

function LeaderboardPageContent() {
  const { user } = useAuthStore()
  const { data } = useQuery({ queryKey: ['leaderboard-full'], queryFn: () => analyticsApi.getLeaderboard(20) })

  const RANK_ICONS = ['🥇', '🥈', '🥉']
  const TOP3_COLORS = [
    'from-yellow-500/20 to-yellow-500/5 border-yellow-500/30',
    'from-slate-400/20 to-slate-400/5 border-slate-400/30',
    'from-orange-500/20 to-orange-500/5 border-orange-500/30',
  ]

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="text-center">
        <Trophy className="w-12 h-12 text-yellow-400 mx-auto mb-2" />
        <h2 className="text-3xl font-bold text-white">Green Leaderboard</h2>
        <p className="text-slate-400 mt-1">Top eco-warriors making a difference</p>
      </div>

      {/* Top 3 Podium */}
      {data?.leaderboard && data.leaderboard.length >= 3 && (
        <div className="grid grid-cols-3 gap-4">
          {[1, 0, 2].map((idx) => {
            const entry = data.leaderboard[idx]
            if (!entry) return null
            return (
              <motion.div
                key={entry.user_id}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
              >
                <div className={`glass-card bg-gradient-to-b ${TOP3_COLORS[idx]} p-4 text-center ${idx === 0 ? 'mt-0' : 'mt-6'}`}>
                  <div className="text-3xl mb-2">{RANK_ICONS[idx]}</div>
                  <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mx-auto text-white font-bold text-lg mb-2">
                    {entry.full_name[0]}
                  </div>
                  <p className="font-semibold text-white text-sm truncate">{entry.full_name}</p>
                  <p className="text-eco-green-400 font-bold text-lg">{entry.green_points}</p>
                  <p className="text-xs text-slate-400">pts</p>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Full List */}
      <GlassCard className="overflow-hidden" delay={0.3}>
        {data?.leaderboard?.map((entry, i) => (
          <motion.div
            key={entry.user_id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.04 }}
            className={`flex items-center gap-4 px-5 py-4 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors ${user?.username === entry.username ? 'bg-eco-green-500/5 border-l-2 border-l-eco-green-500' : ''}`}
          >
            <span className={`w-8 text-center font-bold text-base ${i < 3 ? 'text-yellow-400' : 'text-slate-500'}`}>
              {i < 3 ? RANK_ICONS[i] : entry.rank}
            </span>
            <div className="w-10 h-10 rounded-full bg-eco-green-500/20 border border-eco-green-500/20 flex items-center justify-center text-eco-green-400 font-bold flex-shrink-0">
              {entry.full_name[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-white truncate">{entry.full_name}</p>
                {user?.username === entry.username && (
                  <span className="text-xs bg-eco-green-500/20 text-eco-green-400 px-2 py-0.5 rounded-full">You</span>
                )}
              </div>
              <p className="text-xs text-slate-400">{entry.city || 'Unknown location'}</p>
            </div>
            <div className="flex flex-col items-end gap-1 flex-shrink-0">
              <div className="flex items-center gap-1 text-eco-green-400 font-bold">
                <Leaf className="w-3.5 h-3.5" />
                {entry.green_points} pts
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="flex items-center gap-1"><Camera className="w-3 h-3" /> {entry.total_detections}</span>
                <span className="flex items-center gap-1"><Wind className="w-3 h-3" /> {entry.total_co2_saved.toFixed(3)} MT CO₂</span>
              </div>
            </div>
          </motion.div>
        ))}
        {(!data?.leaderboard || data.leaderboard.length === 0) && (
          <div className="text-center py-12 text-slate-500">
            <Trophy className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p>No data yet. Start scanning!</p>
          </div>
        )}
      </GlassCard>
    </div>
  )
}
