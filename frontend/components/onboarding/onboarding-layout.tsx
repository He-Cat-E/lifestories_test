import type React from "react"
;('"use client')

interface OnboardingLayoutProps {
  children: React.ReactNode
}

export default function OnboardingLayout({ children }: OnboardingLayoutProps) {
  return <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-xl py-12 px-36 max-md:px-8">{children}</div>
}
