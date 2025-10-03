"use client"

import AnimatedButton from "@/components/ui/animated-button"

export default function StoryHeader({ onCapture }: { onCapture: () => void }) {
  return (
    <div className="space-y-8 flex flex-col items-center">
      <h1 className="text-4xl font-recoleta text-gray-900">Your Life Stories</h1>
      <AnimatedButton
        onClick={onCapture}
        className="py-3 px-8 rounded-[25px] mt-6 font-semibold bg-gray-800 text-white hover:bg-gray-700 transition-all duration-200 flex items-center justify-center gap-2 mx-auto"
      >
        Capture New Story
      </AnimatedButton>
    </div>
  )
}


