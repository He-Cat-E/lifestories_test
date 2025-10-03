"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ArrowRight, Loader2 } from 'lucide-react'
import { cn } from "@/lib/utils"

interface AnimatedButtonProps {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  loading?: boolean
  variant?: "primary" | "secondary"
  size?: "default" | "lg"
  className?: string
}

export default function AnimatedButton({
  children,
  onClick,
  disabled = false,
  loading = false,
  variant = "primary",
  size = "default",
  className,
}: AnimatedButtonProps) {
  const [isPressed, setIsPressed] = useState(false)
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([])
  const [isHovered, setIsHovered] = useState(false)

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) return

    // Create ripple effect
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const newRipple = { id: Date.now(), x, y }

    setRipples((prev) => [...prev, newRipple])

    // Remove ripple after animation
    setTimeout(() => {
      setRipples((prev) => prev.filter((ripple) => ripple.id !== newRipple.id))
    }, 600)

    // Press animation
    setIsPressed(true)
    setTimeout(() => setIsPressed(false), 150)

    onClick?.()
  }

  const handleMouseEnter = () => {
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    setIsHovered(false)
  }

  const baseClasses = cn(
    "relative overflow-hidden transition-all duration-300 ease-out text-body-large group",
    "transform-gpu will-change-transform",
    "focus:outline-none focus:ring-2 focus:ring-offset-2",
    size === "lg" ? "px-8 py-7 h-[52px]" : "px-6 py-3 text-body-medium h-[48px]",
    {
      // Primary variant with custom colors
      "text-white shadow-lg hover:shadow-xl": variant === "primary",
      "focus:ring-slate-500": variant === "primary",
      
      // Secondary variant  
      "bg-white hover:bg-gray-50 text-slate-600 border border-slate-200 shadow-md hover:shadow-lg": variant === "secondary",
      "focus:ring-slate-300": variant === "secondary",
      
      // States
      "opacity-50 cursor-not-allowed": disabled,
      "scale-95": isPressed && !disabled,
      "hover:scale-105": !disabled && !loading,
      "active:scale-95": !disabled,
    },
    className
  )

  return (
    <Button
      className={baseClasses}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      disabled={disabled || loading}
      style={{
        borderRadius: "50px",
        fontWeight: 500,
        backgroundColor: variant === "primary" ? "#4e6363" : undefined,
      }}
    >
      {/* Ripple effects */}
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="absolute bg-white/30 rounded-full animate-ping"
          style={{
            left: ripple.x - 10,
            top: ripple.y - 10,
            width: 20,
            height: 20,
            animationDuration: "0.6s",
          }}
        />
      ))}

      {/* Flowing hover color overlay */}
      <div 
        className={cn(
          "absolute inset-0 transition-transform duration-700 ease-out",
          isHovered 
            ? "translate-y-0" // Bottom to top (starts from bottom, moves to top)
            : "translate-y-full" // Top to bottom (starts from top, moves to bottom)
        )}
        style={{
          backgroundColor: "#110f16",
          transform: isHovered 
            ? "translateY(0%)" 
            : "translateY(100%)",
        }}
      />

      {/* Button content */}
      <span className="relative flex items-center gap-2 z-10">
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading...
          </>
        ) : (
          <>
            {children}
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
          </>
        )}
      </span>
    </Button>
  )
}
