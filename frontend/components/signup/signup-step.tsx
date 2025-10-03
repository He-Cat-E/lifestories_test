"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import OnboardingLayout from "@/components/onboarding/onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { Input } from "@/components/ui/input"
import { LockIcon, Eye, EyeOff, Mail, User, Phone, AlertCircle, CheckCircle } from "lucide-react"
import { api } from "@/lib/api"
import CountrySelector from "@/components/ui/country-selector"

interface SignupStepProps {
  signupData: {
    name: string
    email: string
    phoneNumber: string
    countryCode: string
    password: string
    confirmPassword: string
    verificationCode: string
  }
  onUpdateData: (data: any) => void
  onNext: () => void
  isLoading?: boolean
}

export default function SignupStep({ signupData, onUpdateData, onNext, isLoading = false }: SignupStepProps) {
  const [name, setName] = useState(signupData.name)
  const [email, setEmail] = useState(signupData.email)
  const [phoneNumber, setPhoneNumber] = useState(signupData.phoneNumber)
  const [countryCode, setCountryCode] = useState(signupData.countryCode)
  const [password, setPassword] = useState(signupData.password)
  const [confirmPassword, setConfirmPassword] = useState(signupData.confirmPassword)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSigningUp, setIsSigningUp] = useState(false)
  const [signupError, setSignupError] = useState("")
  const [phoneError, setPhoneError] = useState("")
  const [isPhoneValid, setIsPhoneValid] = useState(false)

  // Phone number validation function (copied from onboarding)
  const validatePhoneNumber = (phone: string, countryCode: string) => {
    // Remove all non-digit characters
    const cleanPhone = phone.replace(/\D/g, "")
    
    // Basic validation rules for different country codes
    const validationRules: { [key: string]: { min: number; max: number; pattern?: RegExp } } = {
      "+1": { min: 10, max: 10 }, // US/Canada
      "+44": { min: 10, max: 11 }, // UK
      "+33": { min: 9, max: 10 }, // France
      "+49": { min: 10, max: 12 }, // Germany
      "+91": { min: 10, max: 10 }, // India
      "+86": { min: 11, max: 11 }, // China
      "+81": { min: 10, max: 11 }, // Japan
      "+380": { min: 9, max: 9 }, // Ukraine
      "+61": { min: 9, max: 9 }, // Australia
      "+7": { min: 10, max: 10 }, // Russia
    }

    const rule = validationRules[countryCode]
    
    if (!rule) {
      // Default validation for other countries
      return cleanPhone.length >= 7 && cleanPhone.length <= 15
    }

    if (cleanPhone.length < rule.min) {
      return false
    }

    if (cleanPhone.length > rule.max) {
      return false
    }

    // Additional pattern validation for specific countries
    if (rule.pattern && !rule.pattern.test(cleanPhone)) {
      return false
    }

    return true
  }

  // Validate phone number when it changes
  useEffect(() => {
    if (!phoneNumber) {
      setPhoneError("")
      setIsPhoneValid(false)
      return
    }

    const isValid = validatePhoneNumber(phoneNumber, countryCode)
    setIsPhoneValid(isValid)

    if (!isValid) {
      const cleanPhone = phoneNumber.replace(/\D/g, "")
      const rule = {
        "+1": { min: 10, max: 10 },
        "+44": { min: 10, max: 11 },
        "+33": { min: 9, max: 10 },
        "+49": { min: 10, max: 12 },
        "+91": { min: 10, max: 10 },
        "+86": { min: 11, max: 11 },
        "+81": { min: 10, max: 11 },
        "+380": { min: 9, max: 9 },
        "+61": { min: 9, max: 9 },
        "+7": { min: 10, max: 10 },
      }[countryCode] || { min: 7, max: 15 }

      if (cleanPhone.length < rule.min) {
        setPhoneError(`Phone number must be at least ${rule.min} digits`)
      } else if (cleanPhone.length > rule.max) {
        setPhoneError(`Phone number must be no more than ${rule.max} digits`)
      } else {
        setPhoneError("Please enter a valid phone number")
      }
    } else {
      setPhoneError("")
    }
  }, [phoneNumber, countryCode])

  const handleContinue = async () => {
    if (!isFormValid) return

    setIsSigningUp(true)
    setSignupError("")

    try {
      // Update signup data
      onUpdateData({ 
        name, 
        email, 
        phoneNumber, 
        countryCode, 
        password, 
        confirmPassword 
      })

      // Attempt to register
      const response = await api.register({
        name,
        email,
        phoneNumber,
        countryCode,
        password
      })

      if (response.success && response.data) {
        // Store the auth token
        if (response.data.token) {
          api.setAuthToken(response.data.token)
        }

        // Send verification SMS
        const smsResponse = await api.sendVerificationSMS({
          phoneNumber,
          countryCode
        })

        if (smsResponse.success) {
          // Proceed to verification step
          onNext()
        } else {
          setSignupError("Account created but failed to send verification code. Please try again.")
        }
      } else {
        setSignupError(response.message || "Registration failed. Please try again.")
      }
    } catch (error: any) {
      console.error("Signup error:", error)
      setSignupError(error.message || "Registration failed. Please try again.")
    } finally {
      setIsSigningUp(false)
    }
  }

  const isFormValid = 
    name.trim().length >= 2 && 
    email.includes('@') && 
    isPhoneValid && 
    password.length >= 8 && 
    password === confirmPassword

  return (
    <OnboardingLayout>
      <div className="text-center space-y-10">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-5xl font-normal text-gray-900 leading-tight font-recoleta"
        >
          Create your LifeStories account
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="text-body-lg font-semibold text-gray-600"
        >
          Start capturing your life stories with AI-powered voice interaction.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="space-y-8 text-left text-body-lg"
        >
          {/* Name Field */}
          <div>
            <label className="block text-gray-600 mb-2">Full Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-6 border border-gray-200 rounded-lg focus:border-blue-500 mt-3 bg-gray-50 transition-all duration-200 focus:bg-white focus:shadow-md"
              placeholder="Enter your full name"
            />
          </div>

          {/* Email Field */}
          <div>
            <label className="block text-gray-600 mb-2">Email Address</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-6 border border-gray-200 rounded-lg focus:border-blue-500 mt-3 bg-gray-50 transition-all duration-200 focus:bg-white focus:shadow-md"
              placeholder="Enter your email address"
            />
          </div>

          {/* Phone Number Field */}
          <div>
            <label className="block text-gray-600 mb-2">Phone Number</label>
            <div className="flex gap-2">
              <CountrySelector
                value={countryCode}
                onChange={setCountryCode}
                className="w-56"
              />
              <div className="flex-1 relative">
                <Input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className={`w-full p-6 border rounded-lg transition-all duration-200 focus:bg-white focus:shadow-md ${
                    phoneError 
                      ? 'border-red-300 focus:border-red-500 bg-red-50' 
                      : isPhoneValid 
                        ? 'border-green-300 focus:border-green-500 bg-green-50' 
                        : 'border-gray-200 focus:border-blue-500 bg-gray-50'
                  }`}
                  placeholder="7700000000"
                />
                {/* Validation icons */}
                {phoneNumber && (
                  <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                    {isPhoneValid ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-red-500" />
                    )}
                  </div>
                )}
              </div>
            </div>
            {/* Error message */}
            {phoneError && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-500 text-sm mt-2 flex items-center gap-1"
              >
                <AlertCircle className="w-4 h-4" />
                {phoneError}
              </motion.p>
            )}
            {/* Success message */}
            {isPhoneValid && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-green-600 text-sm mt-2 flex items-center gap-1"
              >
                <CheckCircle className="w-4 h-4" />
                Valid phone number
              </motion.p>
            )}
          </div>

          {/* Password Field */}
          <div>
            <label className="block text-gray-600 mb-2">Password</label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-6 border border-gray-200 rounded-lg focus:border-blue-500 mt-3 bg-gray-50 transition-all duration-200 focus:bg-white focus:shadow-md pr-12"
                placeholder="Create a strong password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {password && password.length < 8 && (
              <p className="text-red-500 text-sm mt-1">Password must be at least 8 characters</p>
            )}
          </div>

          {/* Confirm Password Field */}
          <div>
            <label className="block text-gray-600 mb-2">Confirm Password</label>
            <div className="relative">
              <Input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full p-6 border border-gray-200 rounded-lg focus:border-blue-500 mt-3 bg-gray-50 transition-all duration-200 focus:bg-white focus:shadow-md pr-12"
                placeholder="Confirm your password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {confirmPassword && password !== confirmPassword && (
              <p className="text-red-500 text-sm mt-1">Passwords do not match</p>
            )}
          </div>
        </motion.div>

        {/* Signup Error */}
        {signupError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-md mx-auto"
          >
            <p className="text-red-600 text-sm">{signupError}</p>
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
              loading={isLoading || isSigningUp}
              size="lg"
              className="group"
              disabled={!isFormValid}
            >
              <span className="text-body-large">
                {isSigningUp ? "Creating Account..." : "Create Account"}
              </span>
            </AnimatedButton>
          </div>
        </motion.div>

        <div className="flex justify-center pb-8">
          <p className="text-gray-500 text-body-large leading-relaxed max-w-lg mx-auto flex items-center gap-2">
            <LockIcon className="w-4 h-4 text-titleColor" /> Your stories are private and securely stored.
          </p>
        </div>

        {/* Login Link */}
        <div className="text-center">
          <p className="text-gray-600 text-sm">
            Already have an account?{" "}
            <a
              href="/login"
              className="text-blue-600 hover:text-blue-700 underline font-medium"
            >
              Sign in here
            </a>
          </p>
        </div>
      </div>
    </OnboardingLayout>
  )
}
