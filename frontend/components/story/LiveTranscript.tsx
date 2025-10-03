"use client"

export default function LiveTranscript({ finals, partial }: { finals: string[]; partial: string }) {
  return (
    <div className="text-left bg-gray-50 rounded-xl p-4 h-48 overflow-auto border border-gray-100">
      {finals.map((t, i) => (
        <div key={i} className="text-gray-800 mb-1">{t}</div>
      ))}
      {!!partial && <div className="text-gray-500">{partial}</div>}
    </div>
  )
}


