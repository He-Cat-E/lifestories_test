"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import OnboardingLayout from "./onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import VerificationCodeInput from "@/components/ui/verification-code-input"
import { LockIcon, AlertCircle } from 'lucide-react'
import { api } from "@/lib/api"

interface VerificationStepProps {
  phoneNumber: string
  countryCode: string
  onNext: () => void
  onUpdateData: (data: any) => void
  isLoading?: boolean
}

export default function VerificationStep({
  phoneNumber,
  countryCode,
  onNext,
  onUpdateData,
  isLoading = false,
}: VerificationStepProps) {
  const [code, setCode] = useState("")
  const [isResending, setIsResending] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verificationError, setVerificationError] = useState("")
  const [resendError, setResendError] = useState("")
  const [resendSuccess, setResendSuccess] = useState("")

  const handleConfirm = async () => {
    if (code.length < 4) return

    setIsVerifying(true)
    setVerificationError("")

    try {
      const response = await api.verifySMSCode({
        phoneNumber,
        countryCode,
        code,
      })

      if (response.success) {
        // Store verification token if needed
        if (response.data?.token) {
          localStorage.setItem('verificationToken', response.data.token)
        }
        
        // Update user data and proceed to next step
        onUpdateData({ verificationCode: code, isPhoneVerified: true })
        onNext()
      } else {
        setVerificationError(response.message || "Invalid verification code")
      }
    } catch (error: any) {
      console.error("Verification error:", error)
      setVerificationError(error.message || "Failed to verify code. Please try again.")
    } finally {
      setIsVerifying(false)
    }
  }

  const handleResendCode = async () => {
    setIsResending(true)
    setResendError("")
    setResendSuccess("")

    try {
      const response = await api.resendSMSVerification({
        phoneNumber,
        countryCode,
      })

      if (response.success) {
        // Clear any existing errors
        setVerificationError("")
        setCode("") // Clear the current code input
        setResendSuccess("New verification code sent successfully!")
        
        // Clear success message after 3 seconds
        setTimeout(() => setResendSuccess(""), 3000)
      } else {
        setResendError(response.message || "Failed to resend code")
      }
    } catch (error: any) {
      console.error("Resend error:", error)
      setResendError(error.message || "Failed to resend code. Please try again.")
    } finally {
      setIsResending(false)
    }
  }

  return (
    <OnboardingLayout>
      <div className="text-center space-y-8">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-display-lg font-normal text-gray-900 leading-tight font-recoleta"
        >
          We've just sent you a verification code via SMS.
        </motion.h2>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="space-y-2"
        >
          <p className="text-gray-600 text-body-lg">
            <span className="font-medium">
              Enter the code we've sent to {countryCode} &nbsp;
              {phoneNumber}.
            </span>{" "}
            We need to verify your number to keep your stories secure.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="max-w-sm mx-auto"
        >
          <VerificationCodeInput
            value={code}
            onChange={setCode}
            length={4}
            className="mb-4"
          />
        </motion.div>

        {/* Verification Error */}
        {verificationError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-sm mx-auto"
          >
            <p className="text-red-600 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {verificationError}
            </p>
          </motion.div>
        )}

        {/* Resend Success */}
        {resendSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 bg-green-50 border border-green-200 rounded-lg max-w-sm mx-auto"
          >
            <p className="text-green-600 text-sm flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {resendSuccess}
            </p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="text-sm text-gray-500"
        >
          Code not arrived?{" "}
          <button
            onClick={handleResendCode}
            disabled={isResending}
            className="text-gray-700 underline hover:text-gray-900 disabled:opacity-50 transition-colors"
          >
            {isResending ? "Sending..." : "Click here"}
          </button>{" "}
          to send another code.
        </motion.div>

        {/* Resend Error */}
        {resendError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 bg-red-50 border border-red-200 rounded-lg max-w-sm mx-auto"
          >
            <p className="text-red-600 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {resendError}
            </p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.8, type: "spring" }}
          className="pt-4"
        >
          <AnimatedButton 
            onClick={handleConfirm} 
            disabled={code.length < 4 || isVerifying} 
            loading={isLoading || isVerifying} 
            size="lg"
          >
            <span className="text-body-large">
              {isVerifying ? "Verifying..." : "Confirm"}
            </span>
          </AnimatedButton>
        </motion.div>
        <div className="flex justify-center pb-8">
          <p className="text-gray-500 text-body-large leading-relaxed max-w-lg mx-auto flex items-center gap-2">
            <LockIcon className="w-4 h-4 text-titleColor" /> Your stories are private and securely stored.
          </p>
        </div>  
      </div>
    </OnboardingLayout>
  )
}
