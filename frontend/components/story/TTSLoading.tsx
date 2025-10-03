"use client"

import { Loader2 } from "lucide-react"

export default function TTSLoading() {
  return (
    <div className="space-y-4 py-8">
      <div className="flex items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-titleColor" />
        <span className="text-gray-600">Connecting...</span>
      </div>
    </div>
  )
}


