"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import OnboardingLayout from "@/components/onboarding/onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { Input } from "@/components/ui/input"
import { LockIcon, Eye, EyeOff, Mail } from "lucide-react"
import { api } from "@/lib/api"

interface LoginStepProps {
  loginData: {
    email: string
    password: string
    phoneNumber: string
    countryCode: string
    verificationCode: string
  }
  onUpdateData: (data: any) => void
  onNext: () => void
  onForgotPassword: () => void
  isLoading?: boolean
}

export default function LoginStep({ loginData, onUpdateData, onNext, onForgotPassword, isLoading = false }: LoginStepProps) {
  const [email, setEmail] = useState(loginData.email)
  const [password, setPassword] = useState(loginData.password)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [loginError, setLoginError] = useState("")

  const handleContinue = async () => {
    if (!isFormValid) return

    setIsLoggingIn(true)
    setLoginError("")

    try {
      // Update login data
      onUpdateData({ email, password })

      // Attempt to login and get user data
      const response = await api.login({ email, password })

      if (response.success && response.data) {
        // Store the auth token
        if (response.data.token) {
          api.setAuthToken(response.data.token)
        }

        // Update login data with user's phone info
        if (response.data.user) {
          onUpdateData({
            phoneNumber: response.data.user.phoneNumber,
            countryCode: response.data.user.countryCode
          })
        }

        // Send verification SMS
        const smsResponse = await api.sendVerificationSMS({
          phoneNumber: response.data.user?.phoneNumber || "",
          countryCode: response.data.user?.countryCode || "+44"
        })

        if (smsResponse.success) {
          // Proceed to verification step
          onNext()
        } else {
          setLoginError("Failed to send verification code. Please try again.")
        }
      } else {
        setLoginError(response.message || "Invalid email or password. Please try again.")
      }
    } catch (error: any) {
      console.error("Login error:", error)
      setLoginError(error.message || "Login failed. Please try again.")
    } finally {
      setIsLoggingIn(false)
    }
  }

  const isFormValid = email && password && email.includes('@') && password.length >= 6

  return (
    <OnboardingLayout>
      <div className="text-center space-y-10">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-5xl font-normal text-gray-900 leading-tight font-recoleta"
        >
          Sign in to LifeStories
        </motion.h2>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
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
                placeholder="Enter your eamil."
              />
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-gray-600">Password</label>
              <button
                type="button"
                onClick={onForgotPassword}
                className="text-sm text-blue-600 hover:text-blue-800 transition-colors"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-4 pr-12 border border-gray-200 bg-gray-50 rounded-lg transition-all duration-200 focus:shadow-md focus:border-blue-500 focus:bg-white"
                placeholder="••••••••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </motion.div>

        {/* Login Error */}
        {loginError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-md mx-auto"
          >
            <p className="text-red-600 text-sm">{loginError}</p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.6, type: "spring", stiffness: 200 }}
          className="pt-4"
        >
          <div className="group">
            <AnimatedButton
              onClick={handleContinue}
              loading={isLoading || isLoggingIn}
              size="lg"
              className="group"
              disabled={!isFormValid}
            >
              <span className="text-body-large">
                {isLoggingIn ? "Signing In..." : "Sign In"}
              </span>
            </AnimatedButton>
          </div>
        </motion.div>

        <div className="flex justify-center pb-8">
          <p className="text-gray-500 text-body-large leading-relaxed max-w-lg mx-auto flex items-center gap-2">
            <LockIcon className="w-4 h-4 text-titleColor" /> Your stories are private and securely stored.
          </p>
        </div>

        {/* Signup Link */}
        <div className="text-center">
          <p className="text-gray-600 text-sm">
            Don't have an account?{" "}
            <a
              href="/signup"
              className="text-blue-600 hover:text-blue-700 underline font-medium"
            >
              Create one here
            </a>
          </p>
        </div>
      </div>
    </OnboardingLayout>
  )
} 