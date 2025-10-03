"use client"

export default function TTSTypedText({ text }: { text: string }) {
  if (!text) return null
  return (
    <div className="text-center">
      <div className="text-gray-800 text-3xl leading-relaxed">
        {text}
        <span className="inline-block w-2 h-6 bg-blue-500 ml-1 animate-pulse"></span>
      </div>
    </div>
  )
}


