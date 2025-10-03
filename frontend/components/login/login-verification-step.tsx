"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import OnboardingLayout from "@/components/onboarding/onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import VerificationCodeInput from "@/components/ui/verification-code-input"
import { LockIcon, ArrowLeft } from "lucide-react"
import { api } from "@/lib/api"

interface LoginVerificationStepProps {
  phoneNumber: string
  countryCode: string
  onNext: () => void
  onUpdateData: (data: any) => void
  isLoading?: boolean
}

export default function LoginVerificationStep({ 
  phoneNumber, 
  countryCode, 
  onNext, 
  onUpdateData, 
  isLoading = false 
}: LoginVerificationStepProps) {
  const [verificationCode, setVerificationCode] = useState("")
  const [isVerifying, setIsVerifying] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [verificationError, setVerificationError] = useState("")
  const [resendMessage, setResendMessage] = useState("")

  const handleVerify = async () => {
    if (verificationCode.length !== 4) return

    setIsVerifying(true)
    setVerificationError("")

    try {
      const response = await api.verifySMS({
        phoneNumber,
        countryCode,
        code: verificationCode
      })

      if (response.success) {
        // Update verification data
        onUpdateData({ verificationCode })
        
        // Complete login process
        onNext()
      } else {
        setVerificationError(response.message || "Invalid verification code. Please try again.")
      }
    } catch (error: any) {
      console.error("Verification error:", error)
      setVerificationError(error.message || "Verification failed. Please try again.")
    } finally {
      setIsVerifying(false)
    }
  }

  const handleResend = async () => {
    setIsResending(true)
    setResendMessage("")

    try {
      const response = await api.sendVerificationSMS({
        phoneNumber,
        countryCode
      })

      if (response.success) {
        setResendMessage("Verification code sent successfully!")
        setTimeout(() => setResendMessage(""), 3000)
      } else {
        setResendMessage("Failed to send code. Please try again.")
        setTimeout(() => setResendMessage(""), 3000)
      }
    } catch (error: any) {
      console.error("Resend error:", error)
      setResendMessage("Failed to send code. Please try again.")
      setTimeout(() => setResendMessage(""), 3000)
    } finally {
      setIsResending(false)
    }
  }

  return (
    <OnboardingLayout>
      <div className="text-center space-y-10">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-5xl font-normal text-gray-900 leading-tight font-recoleta"
        >
          We've just sent you a 4-digit code via SMS.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-body-lg font-semibold text-gray-600"
        >
          Enter the code we've sent to your mobile phone. We need to verify your number to keep your stories secure.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="space-y-6 max-w-md mx-auto"
        >
          <div>
            <VerificationCodeInput
              length={4}
              value={verificationCode}
              onChange={setVerificationCode}
            />
          </div>

          {/* Verification Error */}
          {verificationError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-50 border border-red-200 rounded-lg"
            >
              <p className="text-red-600 text-sm">{verificationError}</p>
            </motion.div>
          )}

          {/* Resend Message */}
          {resendMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-lg ${
                resendMessage.includes("successfully") 
                  ? "bg-green-50 border border-green-200" 
                  : "bg-red-50 border border-red-200"
              }`}
            >
              <p className={`text-sm ${
                resendMessage.includes("successfully") ? "text-green-600" : "text-red-600"
              }`}>
                {resendMessage}
              </p>
            </motion.div>
          )}

          <div className="text-center">
            <p className="text-gray-600 text-sm">
              Code not arrived?{" "}
              <button
                onClick={handleResend}
                disabled={isResending}
                className="text-blue-600 hover:text-blue-700 underline font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResending ? "Sending..." : "Click here "} 
              </button>
              &nbsp;to send another code
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.8, type: "spring", stiffness: 200 }}
          className="pt-4"
        >
          <div className="group">
            <AnimatedButton
              onClick={handleVerify}
              loading={isLoading || isVerifying}
              size="lg"
              className="group"
              disabled={verificationCode.length !== 4}
            >
              <span className="text-body-large">
                {isVerifying ? "Verifying..." : "Confirm"}
              </span>
            </AnimatedButton>
          </div>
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