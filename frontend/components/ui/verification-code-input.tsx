"use client"

import { useState, useRef, useEffect } from "react"
import { motion } from "framer-motion"

interface VerificationCodeInputProps {
  value: string
  onChange: (value: string) => void
  length?: number
  className?: string
}

export default function VerificationCodeInput({
  value,
  onChange,
  length = 4,
  className = "",
}: VerificationCodeInputProps) {
  const [digits, setDigits] = useState<string[]>(new Array(length).fill(""))
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Update digits when value prop changes
  useEffect(() => {
    const newDigits = value.split("").slice(0, length)
    const paddedDigits = [...newDigits, ...new Array(length - newDigits.length).fill("")]
    setDigits(paddedDigits)
  }, [value, length])

  const handleInputChange = (index: number, inputValue: string) => {
    // Only allow digits
    const digit = inputValue.replace(/\D/g, "").slice(0, 1)
    
    const newDigits = [...digits]
    newDigits[index] = digit
    setDigits(newDigits)

    // Update parent component
    const newValue = newDigits.join("")
    onChange(newValue)

    // Auto-focus next input
    if (digit && index < length - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    // Handle backspace
    if (e.key === "Backspace") {
      if (digits[index]) {
        // Clear current input
        const newDigits = [...digits]
        newDigits[index] = ""
        setDigits(newDigits)
        onChange(newDigits.join(""))
      } else if (index > 0) {
        // Move to previous input and clear it
        const newDigits = [...digits]
        newDigits[index - 1] = ""
        setDigits(newDigits)
        onChange(newDigits.join(""))
        inputRefs.current[index - 1]?.focus()
      }
    }
    
    // Handle arrow keys
    if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
    if (e.key === "ArrowRight" && index < length - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length)
    
    if (pastedData.length > 0) {
      const newDigits = [...digits]
      for (let i = 0; i < length; i++) {
        newDigits[i] = pastedData[i] || ""
      }
      setDigits(newDigits)
      onChange(newDigits.join(""))
      
      // Focus the next empty input or the last input
      const nextIndex = Math.min(pastedData.length, length - 1)
      inputRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <div className={`flex gap-3 justify-center ${className}`}>
      {digits.map((digit, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: index * 0.1 }}
        >
          <input
            ref={(el) => {
              inputRefs.current[index] = el
            }}
            type="text"
            inputMode="numeric"
            value={digit}
            onChange={(e) => handleInputChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            className={`
              w-16 h-16 text-center text-2xl font-semibold
              border-2 rounded-lg transition-all duration-200
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
              ${digit 
                ? 'border-blue-500 bg-blue-50 text-blue-900' 
                : 'border-gray-200 bg-gray-50 text-gray-900 focus:border-blue-500 focus:bg-white'
              }
            `}
            maxLength={1}
            autoComplete="one-time-code"
          />
        </motion.div>
      ))}
    </div>
  )
} 