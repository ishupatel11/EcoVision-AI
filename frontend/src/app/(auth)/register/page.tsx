'use client'

import { extractErrorMessage } from '@/lib/api'
import React, { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Leaf, Loader2, Eye, EyeOff, CheckCircle2, Sparkles } from 'lucide-react'
import { authApi } from '@/lib/api/auth'
import { useAuthStore } from '@/store/authStore'
import { useGeolocation } from '@/hooks/useGeolocation'
import SocialAuthModal from '@/components/auth/SocialAuthModal'
import toast from 'react-hot-toast'

const COUNTRY_DIAL_CODES: Record<string, string> = {
  India: '+91',
  'United States': '+1',
  'United Kingdom': '+44',
  Canada: '+1',
  Germany: '+49',
  Australia: '+61',
}

const schema = z.object({
  full_name: z.string().min(2, 'Full name required'),
  username: z.string().min(3, 'Min 3 characters').max(50).regex(/^[a-z0-9_-]+$/, 'Lowercase letters, numbers, _ and - only'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Minimum 8 characters'),
  country: z.string().default('India'),
  phone: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
})

type FormData = z.infer<typeof schema>

export default function RegisterPage() {
  const router = useRouter()
  const { setAuth } = useAuthStore()
  const geo = useGeolocation()
  const [selectedCountry, setSelectedCountry] = useState('India')
  const [phonePrefix, setPhonePrefix] = useState('+91')
  const [showPassword, setShowPassword] = useState(false)
  const [socialLoading, setSocialLoading] = useState<string | null>(null)
  const [socialModalProvider, setSocialModalProvider] = useState<'google' | 'apple' | null>(null)
  const [detectedAddress, setDetectedAddress] = useState<string | null>(null)

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      country: 'India',
      city: '',
      state: '',
      phone: '',
    }
  })

  const handleCountryChange = (c: string) => {
    setSelectedCountry(c)
    setValue('country', c)
    const code = COUNTRY_DIAL_CODES[c] || '+91'
    setPhonePrefix(code)
    setValue('phone', `${code} `)
  }

  useEffect(() => {
    if (geo.latitude && geo.longitude) {
      fetchAddressFromCoords(geo.latitude, geo.longitude)
    }
  }, [geo.latitude, geo.longitude])

  const fetchAddressFromCoords = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
      const data = await res.json()
      if (data.address) {
        const country = data.address.country || 'India'
        const state = data.address.state || data.address.region || 'Gujarat'
        const city = data.address.city || data.address.town || data.address.suburb || data.address.district || 'Ahmedabad'

        setValue('city', city)
        setValue('state', state)
        handleCountryChange(country)
        setDetectedAddress(`${city}, ${state}, ${country}`)
      }
    } catch {
      // Fallback
    }
  }

  const onSubmit = async (data: FormData) => {
    try {
      await authApi.register(data)
      toast.success('Account created successfully. Please log in to continue.')
      router.push('/login')
    } catch (err: any) {
      if (!err?._toastShown) {
        const errorMsg = extractErrorMessage(err, 'Registration failed. Email or username may already exist.')
        toast.error(errorMsg)
      }
    }
  }

  const handleSocialRegister = (provider: 'google' | 'apple') => {
    setSocialLoading(provider)
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
    const targetUrl = provider === 'google'
      ? `https://accounts.google.com/o/oauth2/v2/auth?client_id=729104820194-ecovision.apps.googleusercontent.com&redirect_uri=${encodeURIComponent(`${origin}/auth/callback/google`)}&response_type=code&scope=openid%20email%20profile&prompt=select_account&state=user`
      : `https://appleid.apple.com/auth/authorize?client_id=com.ecovision.ai.service&redirect_uri=${encodeURIComponent(`${origin}/auth/callback/apple`)}&response_type=code%20id_token&response_mode=form_post&scope=name%20email&state=user`

    const popup = window.open(targetUrl, `Sign in with ${provider === 'google' ? 'Google' : 'Apple'}`, 'width=600,height=700,top=100,left=100')
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.location.href = targetUrl
    }
  }

  return (
    <div className="min-h-screen bg-[#070C14] text-[#F8FAFC] flex items-center justify-center px-4 py-12 relative overflow-hidden font-poppins">
      
      {/* Ambient Glow */}
      <div className="absolute top-1/3 right-1/3 w-96 h-96 bg-[#22C55E]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/3 left-1/3 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-lg bg-[#0F172A]/85 backdrop-blur-2xl border border-white/10 rounded-[32px] p-8 sm:p-10 shadow-[0_20px_60px_rgba(0,0,0,0.6)] space-y-6 relative z-10"
      >
        {/* Top Squircle Leaf Badge */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-[22px] bg-gradient-to-tr from-[#22C55E] to-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(34,197,94,0.45)] group hover:scale-105 transition-transform duration-300">
            <Leaf className="w-7 h-7 text-white fill-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Create your account</h1>
          <p className="text-xs text-slate-400">Join the EcoVision AI community</p>

          {detectedAddress && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#22C55E] text-[11px] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Region Detected: {detectedAddress}
            </div>
          )}
        </div>

        {/* Social Register Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSocialRegister('google')}
            disabled={isSubmitting || !!socialLoading}
            className="h-11 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2.5 transition-all duration-300 active:scale-95 disabled:opacity-50"
          >
            {socialLoading === 'google' ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.4 8.9 5 12 5z" />
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z" />
                <path fill="#FBBC05" d="M5.3 14.7c-.3-.8-.4-1.7-.4-2.7s.1-1.9.4-2.7L1.6 6.4C.6 8.4 0 10.1 0 12s.6 3.6 1.6 5.6l3.7-2.9z" />
                <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.4-6.7-5.3L1.6 16C3.5 19.8 7.4 23 12 23z" />
              </svg>
            )}
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleSocialRegister('apple')}
            disabled={isSubmitting || !!socialLoading}
            className="h-11 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2.5 transition-all duration-300 active:scale-95 disabled:opacity-50"
          >
            {socialLoading === 'apple' ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <svg className="w-4 h-4 fill-current text-white shrink-0" viewBox="0 0 24 24">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.35c.67-.82 1.13-1.96.99-3.1-.97.04-2.16.65-2.85 1.46-.61.71-1.15 1.88-.99 3.01 1.09.08 2.2-.55 2.85-1.37z"/>
              </svg>
            )}
            <span>Apple</span>
          </button>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-[1px] flex-1 bg-white/10" />
          <span className="text-[10px] font-mono uppercase text-slate-500 font-semibold tracking-wider">or register details</span>
          <div className="h-[1px] flex-1 bg-white/10" />
        </div>

        {/* Registration Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-left">
          
          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
            <input
              {...register('full_name')}
              type="text"
              placeholder="Enter your full name"
              className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
            />
            {errors.full_name && <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.full_name.message}</p>}
          </div>

          {/* Username & Country */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Username</label>
              <input
                {...register('username')}
                type="text"
                placeholder="Choose a unique username"
                className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
              />
              {errors.username && <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.username.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Country Region</label>
              <select
                value={selectedCountry}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="w-full bg-[#0B1220] border border-white/10 focus:border-[#22C55E] rounded-xl px-3 py-3 text-xs text-white focus:outline-none transition-all duration-300"
              >
                <option value="India">🇮🇳 India (+91)</option>
                <option value="United States">🇺🇸 United States (+1)</option>
                <option value="United Kingdom">🇬🇧 United Kingdom (+44)</option>
                <option value="Canada">🇨🇦 Canada (+1)</option>
                <option value="Germany">🇩🇪 Germany (+49)</option>
                <option value="Australia">🇦🇺 Australia (+61)</option>
              </select>
            </div>
          </div>

          {/* Email Address */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
            <input
              {...register('email')}
              type="email"
              placeholder="Enter your email address"
              className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
            />
            {errors.email && <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.email.message}</p>}
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Phone Number</label>
            <input
              {...register('phone')}
              type="text"
              placeholder="Enter your mobile number"
              className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
            />
          </div>

          {/* City & State / Region */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">City</label>
              <input
                {...register('city')}
                type="text"
                placeholder="Enter your city"
                className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">State / Region</label>
              <input
                {...register('state')}
                type="text"
                placeholder="Select your state"
                className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
              />
            </div>
          </div>

          {/* Password with Eye Toggle */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a strong password"
                className="w-full bg-white/[0.04] border border-white/10 focus:border-[#22C55E] focus:bg-white/[0.06] rounded-xl pl-4 pr-11 py-3 text-xs text-white placeholder-slate-400/60 focus:outline-none transition-all duration-300"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-[11px] text-red-400 mt-1 font-medium">{errors.password.message}</p>}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#22C55E] to-emerald-500 text-slate-950 font-bold text-xs shadow-[0_4px_20px_rgba(34,197,94,0.35)] hover:shadow-[0_8px_30px_rgba(34,197,94,0.5)] hover:scale-[1.01] active:scale-95 transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{isSubmitting ? 'Creating account...' : 'Create Account Free'}</span>
          </button>
        </form>

        {/* Footer Link */}
        <p className="text-center text-xs text-slate-400 pt-2">
          Already have an account?{' '}
          <Link href="/login" className="text-[#22C55E] hover:underline font-bold transition-colors">
            Login
          </Link>
        </p>

        {/* Social OAuth Modal */}
        <SocialAuthModal
          isOpen={!!socialModalProvider}
          onClose={() => setSocialModalProvider(null)}
          provider={socialModalProvider}
          expectedRole="user"
        />

      </motion.div>
    </div>
  )
}
