"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import OnboardingLayout from "@/components/onboarding/onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { Input } from "@/components/ui/input"
import { Mail, ArrowLeft, CheckCircle } from "lucide-react"
import { api } from "@/lib/api"

interface ForgotPasswordStepProps {
  onBack: () => void
  onSuccess: () => void
  isLoading?: boolean
}

export default function ForgotPasswordStep({ onBack, onSuccess, isLoading = false }: ForgotPasswordStepProps) {
  const [email, setEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async () => {
    if (!email || !email.includes('@')) return

    setIsSubmitting(true)
    setError("")

    try {
      const response = await api.forgotPassword(email)
      
      if (response.success) {
        setIsSuccess(true)
        // Auto redirect after 3 seconds
        setTimeout(() => {
          onSuccess()
        }, 3000)
      } else {
        setError(response.message || "Failed to send reset instructions. Please try again.")
      }
    } catch (error: any) {
      console.error("Forgot password error:", error)
      setError(error.message || "Failed to send reset instructions. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const isFormValid = email && email.includes('@')

  if (isSuccess) {
    return (
      <OnboardingLayout>
        <div className="text-center space-y-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex justify-center"
          >
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="text-4xl font-normal text-gray-900 leading-tight font-recoleta"
          >
            Check Your Email
          </motion.h2>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="space-y-6 max-w-md mx-auto"
          >
            <p className="text-gray-600 text-lg leading-relaxed">
              We've sent password reset instructions to <strong>{email}</strong>
            </p>
            <p className="text-gray-500 text-sm">
              Please check your email and follow the instructions to reset your password.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="pt-4"
          >
            <AnimatedButton
              onClick={onBack}
              size="lg"
            >
              <span className="text-body-large">Back to Sign In</span>
            </AnimatedButton>
          </motion.div>
        </div>
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout>
      <div className="text-center space-y-10">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-4xl font-normal text-gray-900 leading-tight font-recoleta"
        >
          Forgot Password?
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-gray-600 text-lg leading-relaxed max-w-md mx-auto"
        >
          No worries! Enter your email address and we'll send you instructions to reset your password.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="space-y-6 max-w-md mx-auto"
        >
          <div>
            <label className="block text-gray-600 mb-2 text-left">Email Address</label>
            <div className="relative">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-4 pl-12 border border-gray-200 bg-gray-50 rounded-lg transition-all duration-200 focus:shadow-md focus:border-blue-500 focus:bg-white"
                placeholder="Enter your email address"
              />
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>
          </div>
        </motion.div>

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-md mx-auto"
          >
            <p className="text-red-600 text-sm">{error}</p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.8, type: "spring", stiffness: 200 }}
          className="pt-4 space-y-4"
        >
          <div className="group">
            <AnimatedButton
              onClick={handleSubmit}
              loading={isLoading || isSubmitting}
              size="lg"
              className="group"
              disabled={!isFormValid}
            >
              <span className="text-body-large">
                {isSubmitting ? "Sending..." : "Send Reset Instructions"}
              </span>
            </AnimatedButton>
          </div>

          <div>
            <AnimatedButton
              onClick={onBack}
              size="lg"
            >
              <span className="text-body-large">Back to Sign In</span>
            </AnimatedButton>
          </div>
        </motion.div>
      </div>
    </OnboardingLayout>
  )
}
