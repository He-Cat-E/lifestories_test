"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import OnboardingLayout from "./onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { Input } from "@/components/ui/input"
import CountrySelector from "@/components/ui/country-selector"
import { LockIcon, AlertCircle, CheckCircle } from 'lucide-react'
import { api } from "@/lib/api"

interface UserInfoStepProps {
  userData: {
    name: string
    email: string
    phoneNumber: string
    countryCode: string
  }
  onNext: () => void
  onUpdateData: (data: any) => void
  isLoading?: boolean
  invitationData?: any
}

export default function UserInfoStep({ userData, onNext, onUpdateData, isLoading = false, invitationData }: UserInfoStepProps) {
  const [name, setName] = useState(invitationData?.firstName || userData.name || "Andrew")
  const [email, setEmail] = useState(invitationData?.email || userData.email || "")
  const [phoneNumber, setPhoneNumber] = useState(userData.phoneNumber)
  const [countryCode, setCountryCode] = useState(userData.countryCode || "+44")
  const [phoneError, setPhoneError] = useState("")
  const [isPhoneValid, setIsPhoneValid] = useState(false)
  const [isSendingSMS, setIsSendingSMS] = useState(false)
  const [smsError, setSmsError] = useState("")

  // Phone number validation function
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
    if (!isPhoneValid) {
      return
    }

    setIsSendingSMS(true)
    setSmsError("")

    try {
      // Send SMS verification
      const response = await api.sendSMSVerification({
        phoneNumber,
        countryCode,
      })

      if (response.success) {
        // Update user data and proceed to next step
        onUpdateData({ name, email, phoneNumber, countryCode })
        onNext()
      } else {
        setSmsError(response.message || "Failed to send verification code")
      }
    } catch (error: any) {
      console.error("SMS sending error:", error)
      setSmsError(error.message || "Failed to send verification code. Please try again.")
    } finally {
      setIsSendingSMS(false)
    }
  }

  const isFormValid = name && email && isPhoneValid

  return (
    <OnboardingLayout>
      <div className="text-center space-y-8">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-display-medium text-gray-900 leading-tight font-recoleta"
        >
          Tell us a little bit more about you, {name || "Andrew"}.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-gray-500 max-w-lg text-body-lg mx-auto"
        >
          This helps us create the best experience for you as we start collecting your stories and secure your account.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="space-y-8 text-left text-body-lg"
        >
          <div>
            <label className="block text-gray-600 mb-2">What should we call you? (e.g. Andrew, Grandad, Dad)</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-6 border border-gray-200 rounded-lg focus:border-blue-500 mt-3 bg-gray-50 transition-all duration-200 focus:bg-white focus:shadow-md"
              placeholder="Andrew"
            />
          </div>

          <div>
            <label className="block text-gray-600 mb-2">What's your mobile number? (To secure your account)</label>
            <div className="flex gap-2">
              <CountrySelector
                value={countryCode}
                onChange={setCountryCode}
                className="w-56"
              />
              <div className="flex-1 relative">
                <Input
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

          {/* SMS Error message */}
          {smsError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-50 border border-red-200 rounded-lg"
            >
              <p className="text-red-600 text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {smsError}
              </p>
            </motion.div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.6, type: "spring" }}
          className="pt-4"
        >
          <AnimatedButton
            onClick={handleContinue}
            disabled={!isFormValid || isSendingSMS}
            loading={isLoading || isSendingSMS}
            size="lg"
          >
            <span className="text-body-large">
              {isSendingSMS ? "Sending Code..." : "Continue"}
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
