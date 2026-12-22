'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { 
  Leaf, 
  Sparkles, 
  Github, 
  Twitter, 
  Linkedin, 
  Mail, 
  ArrowRight, 
  ShieldCheck, 
  Globe2, 
  Heart,
  CheckCircle2,
  Loader2
} from 'lucide-react'
import toast from 'react-hot-toast'
import api, { extractErrorMessage } from '@/lib/api'

export default function Footer() {
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(null)

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !email.includes('@')) {
      toast.error('Please enter a valid email address.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await api.post('/user/subscribe-newsletter', { email })
      const msg = res.data?.message || 'Subscribed to AI Sustainability Movement!'
      toast.success(msg)
      setSubscribedEmail(email)
      setEmail('')
    } catch (err: any) {
      const errMsg = extractErrorMessage(err, 'Failed to subscribe. Please try again.')
      toast.error(errMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <footer className="relative pt-20 pb-12 overflow-hidden bg-[#070D18] border-t border-white/10">
      
      {/* Background Radial Glow */}
      <div className="glow-blob-green bottom-0 left-1/4 opacity-30" />
      <div className="glow-blob-cyan bottom-0 right-1/4 opacity-20" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Top Newsletter CTA Box */}
        <div className="glass-panel p-8 sm:p-12 mb-16 border border-white/15 bg-gradient-to-r from-emerald-950/40 via-slate-900/80 to-cyan-950/40 shadow-2xl relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-poppins font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" /> Stay Circular
              </span>
              <h3 className="text-2xl sm:text-3xl font-poppins font-extrabold text-white tracking-tight">
                Join the AI Sustainability Movement
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-md">
                Get monthly updates on computer vision models, circular economy insights, and global waste segregation metrics.
              </p>
            </div>
            
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address..."
                  disabled={isSubmitting}
                  className="w-full bg-slate-900/90 border border-white/15 rounded-full pl-11 pr-4 py-3.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500/50 disabled:opacity-50"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary text-xs !py-3.5 !px-7 whitespace-nowrap disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Subscribing...</span>
                  </>
                ) : (
                  <>
                    <span>Subscribe</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {subscribedEmail && (
            <div className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Subscribed as <span className="font-bold underline">{subscribedEmail}</span>! You will receive monthly AI sustainability updates.</span>
            </div>
          )}
        </div>

        {/* Footer Navigation Columns */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-16 border-b border-white/10">
          
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 p-0.5 shadow-lg">
                <div className="w-full h-full bg-[#0B1220] rounded-[14px] flex items-center justify-center">
                  <Leaf className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
              <span className="font-poppins font-extrabold text-xl tracking-tight text-white">
                EcoVision <span className="text-gradient-primary">AI</span>
              </span>
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              Next-generation AI-powered waste segregation, computer vision classification, and real-time circular economy analytics. Built to eliminate landfill waste through intelligent automation.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> YOLOv8 active (v8.4)
              </div>
              <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                <Globe2 className="w-3.5 h-3.5" /> 98.4% Precision
              </div>
            </div>
          </div>

          {/* Column 1: Platform */}
          <div className="space-y-3">
            <h4 className="text-xs font-poppins font-bold text-white uppercase tracking-wider">Platform</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link href="/detect" className="hover:text-emerald-400 transition-colors">Live AI Camera Scanner</Link></li>
              <li><Link href="/map" className="hover:text-emerald-400 transition-colors">Recycling Facilities Map</Link></li>
              <li><Link href="/dashboard" className="hover:text-emerald-400 transition-colors">SaaS Waste Analytics</Link></li>
              <li><Link href="/profile" className="hover:text-emerald-400 transition-colors">User Badges & History</Link></li>
              <li><Link href="/admin" className="hover:text-emerald-400 transition-colors">Enterprise Admin Portal</Link></li>
            </ul>
          </div>

          {/* Column 2: Technology */}
          <div className="space-y-3">
            <h4 className="text-xs font-poppins font-bold text-white uppercase tracking-wider">Technology</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><span className="hover:text-emerald-400 cursor-pointer">YOLOv8 Object Detection</span></li>
              <li><span className="hover:text-emerald-400 cursor-pointer">PyTorch & ONNX Runtime</span></li>
              <li><span className="hover:text-emerald-400 cursor-pointer">OpenCV Frame Processing</span></li>
              <li><span className="hover:text-emerald-400 cursor-pointer">Circular Carbon Algorithms</span></li>
              <li><span className="hover:text-emerald-400 cursor-pointer">REST & WebSocket Streaming</span></li>
            </ul>
          </div>

          {/* Column 3: Legal & Social */}
          <div className="space-y-3">
            <h4 className="text-xs font-poppins font-bold text-white uppercase tracking-wider">Connect</h4>
            <div className="flex gap-3">
              <a href="#" className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-emerald-500/20 transition-all">
                <Github className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-cyan-500/20 transition-all">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:bg-blue-500/20 transition-all">
                <Linkedin className="w-4 h-4" />
              </a>
            </div>
            <p className="text-[11px] text-slate-400 pt-2">
              ISO 14001 Compliant & AI Ethics Certified
            </p>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>© 2026 EcoVision AI Inc. All rights reserved.</p>
          <div className="flex items-center gap-1">
            <span>Engineered with</span>
            <Heart className="w-3.5 h-3.5 text-emerald-500 fill-emerald-500" />
            <span>for zero-waste Earth.</span>
          </div>
          <div className="flex gap-4">
            <a href="#" className="hover:text-slate-200">Privacy Policy</a>
            <a href="#" className="hover:text-slate-200">Terms of Service</a>
            <a href="#" className="hover:text-slate-200">Security</a>
          </div>
        </div>

      </div>
    </footer>
  )
}
