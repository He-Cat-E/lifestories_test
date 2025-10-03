"use client"

import { LogOut, Mic, MicOff, Loader2 } from "lucide-react"

export default function CaptureControls({
  isMicMuted,
  onToggleMic,
  onEnd,
  ending,
}: {
  isMicMuted: boolean
  onToggleMic: () => void
  onEnd: () => void
  ending?: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-4">
      <button
        onClick={onToggleMic}
        className={`w-[220px] py-3 px-2 rounded-[25px] font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${
          isMicMuted ? 'bg-gray-900 text-white hover:bg-gray-800' : 'bg-titleColor text-white hover:bg-titleColor/90'
        }`}
      >
        {isMicMuted ? (
          <>
            <MicOff className="w-5 h-5" /> Unmute Microphone
          </>
        ) : (
          <>
            <Mic className="w-5 h-5" /> Mute Microphone
          </>
        )}
      </button>

      <button
        onClick={onEnd}
        disabled={!!ending}
        className={`w-[230px] py-3 px-6 rounded-[25px] font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${ending ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-gray-200 text-gray-900 hover:bg-gray-300'}`}
      >
        {ending ? (<Loader2 className="w-4 h-4 animate-spin" />) : (<LogOut className="w-4 h-4" />)}
        {ending ? 'Ending…' : 'End Conversation'}
      </button>
    </div>
  )
}


