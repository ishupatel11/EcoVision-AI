'use client'
import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, ImageIcon, X, AlertCircle } from 'lucide-react'
import { clsx } from 'clsx'

interface DropZoneProps {
  onFile: (file: File) => void
  isLoading?: boolean
}

export function DropZone({ onFile, isLoading = false }: DropZoneProps) {
  const [preview, setPreview] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((accepted: File[], rejected: any[]) => {
    setError(null)
    if (rejected.length > 0) {
      const err = rejected[0]?.errors?.[0]
      if (err?.code === 'file-too-large') setError('File too large. Maximum size is 10MB.')
      else if (err?.code === 'file-invalid-type') setError('Invalid file type. Please upload JPEG, PNG, or WebP.')
      else setError('Invalid file.')
      return
    }
    const f = accepted[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/jpeg': [], 'image/png': [], 'image/webp': [] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    multiple: false,
  })

  const clear = () => {
    setFile(null)
    setPreview(null)
    setError(null)
  }

  return (
    <div className="space-y-4">
      {/* Drop Area */}
      {!preview ? (
        <div
          {...getRootProps()}
          className={clsx(
            'relative border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-300',
            isDragActive
              ? 'border-eco-green-400 bg-eco-green-500/10'
              : 'border-white/20 hover:border-white/40 hover:bg-white/5'
          )}
        >
          <input {...getInputProps()} />
          <motion.div
            animate={isDragActive ? { scale: 1.1 } : { scale: 1 }}
            className="flex flex-col items-center gap-3"
          >
            <div className={clsx(
              'w-16 h-16 rounded-full flex items-center justify-center',
              isDragActive ? 'bg-eco-green-500/20 text-eco-green-400' : 'bg-white/5 text-slate-400'
            )}>
              <Upload className="w-8 h-8" />
            </div>
            <div>
              <p className="text-white font-semibold">
                {isDragActive ? 'Drop the image here' : 'Drag & drop an image'}
              </p>
              <p className="text-sm text-slate-400 mt-1">or <span className="text-eco-green-400 underline">browse files</span></p>
              <p className="text-xs text-slate-500 mt-2">JPEG, PNG, WebP — max 10MB</p>
            </div>
          </motion.div>
        </div>
      ) : (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative rounded-xl overflow-hidden border border-white/10"
          >
            <img src={preview} alt="Preview" className="w-full max-h-72 object-contain bg-black/20" />
            <button
              onClick={clear}
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center text-white hover:bg-black/80 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
              <p className="text-sm text-white font-medium truncate">{file?.name}</p>
              <p className="text-xs text-slate-300">{file ? (file.size / 1024).toFixed(0) : 0} KB</p>
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Analyze Button */}
      {file && !error && (
        <button
          onClick={() => onFile(file)}
          disabled={isLoading}
          className="w-full eco-button flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Analyzing with AI...
            </>
          ) : (
            <>
              <ImageIcon className="w-5 h-5" />
              Analyze Waste
            </>
          )}
        </button>
      )}
    </div>
  )
}
