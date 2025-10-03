"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { useRouter } from "next/navigation"
import OnboardingLayout from "@/components/onboarding/onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { Input } from "@/components/ui/input"
import { LockIcon, Eye, EyeOff, CheckCircle, AlertCircle, XCircle } from "lucide-react"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"

interface ResetPasswordStepProps {
  token: string
  isLoading?: boolean
}

interface PasswordRequirement {
  id: string
  label: string
  test: (password: string) => boolean
}

const passwordRequirements: PasswordRequirement[] = [
  {
    id: "length",
    label: "At least 8 characters",
    test: (password) => password.length >= 8,
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    test: (password) => /[a-z]/.test(password),
  },
  {
    id: "number",
    label: "One number",
    test: (password) => /\d/.test(password),
  },
  {
    id: "special",
    label: "One special character",
    test: (password) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  },
]

const getPasswordStrength = (password: string): { score: number; label: string; color: string } => {
  if (!password) return { score: 0, label: "Very Weak", color: "bg-gray-200" }
  
  let score = 0
  const requirements = passwordRequirements.map(req => req.test(password))
  
  // Base score from requirements met
  score += requirements.filter(Boolean).length * 20
  
  // Length bonus
  if (password.length >= 12) score += 20
  else if (password.length >= 10) score += 10
  
  // Complexity bonus
  const uniqueChars = new Set(password).size
  if (uniqueChars >= 8) score += 10
  
  if (score >= 100) return { score: 100, label: "Very Strong", color: "bg-green-500" }
  if (score >= 80) return { score: 80, label: "Strong", color: "bg-green-400" }
  if (score >= 60) return { score: 60, label: "Good", color: "bg-yellow-500" }
  if (score >= 40) return { score: 40, label: "Fair", color: "bg-orange-500" }
  if (score >= 20) return { score: 20, label: "Weak", color: "bg-red-400" }
  return { score: 0, label: "Very Weak", color: "bg-red-500" }
}

export default function ResetPasswordStep({ token, isLoading = false }: ResetPasswordStepProps) {
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordStrength, setPasswordStrength] = useState(getPasswordStrength(""))
  const [metRequirements, setMetRequirements] = useState<{ [key: string]: boolean }>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [error, setError] = useState("")
  const [tokenError, setTokenError] = useState("")

  const router = useRouter()
  const { toast } = useToast()

  useEffect(() => {
    if (!token) {
      setTokenError("Invalid or missing reset token")
    }
  }, [token])

  // Update password strength and requirements when password changes
  useEffect(() => {
    const strength = getPasswordStrength(password)
    setPasswordStrength(strength)
    
    const requirements: { [key: string]: boolean } = {}
    passwordRequirements.forEach(req => {
      requirements[req.id] = req.test(password)
    })
    setMetRequirements(requirements)
  }, [password])

  const handleSubmit = async () => {
    if (!isFormValid) return

    setIsSubmitting(true)
    setError("")

    try {
      const response = await api.resetPassword(token, password)
      
      if (response.success) {
        setIsSuccess(true)
        
        // Show success toast
        toast({
          title: "Password Reset Successfully! 🎉",
          description: "Your password has been updated. You can now sign in with your new password.",
          variant: "default",
        })
        
        // Redirect to login after 2 seconds
        setTimeout(() => {
          router.push('/login')
        }, 2000)
      } else {
        setError(response.message || "Failed to reset password. Please try again.")
      }
    } catch (error: any) {
      console.error("Reset password error:", error)
      if (error.message.includes('Invalid reset token') || error.message.includes('JsonWebTokenError')) {
        setError("This reset link is invalid or has expired. Please request a new one.")
      } else {
        setError(error.message || "Failed to reset password. Please try again.")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const allRequirementsMet = Object.values(metRequirements).every(Boolean)
  const passwordsMatch = password === confirmPassword && password.length > 0
  const isFormValid = allRequirementsMet && passwordsMatch

  if (tokenError) {
    return (
      <OnboardingLayout>
        <div className="text-center space-y-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex justify-center"
          >
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
              <AlertCircle className="w-10 h-10 text-red-600" />
            </div>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="text-4xl font-normal text-gray-900 leading-tight font-recoleta"
          >
            Invalid Reset Link
          </motion.h2>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="space-y-6 max-w-md mx-auto"
          >
            <p className="text-gray-600 text-lg leading-relaxed">
              {tokenError}
            </p>
            <p className="text-gray-500 text-sm">
              Please request a new password reset link from the login page.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="pt-4"
          >
            <AnimatedButton
              onClick={() => router.push('/login')}
              size="lg"
            >
              <span className="text-body-large">Go to Login</span>
            </AnimatedButton>
          </motion.div>
        </div>
      </OnboardingLayout>
    )
  }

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
            Password Reset Successfully!
          </motion.h2>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="space-y-6 max-w-md mx-auto"
          >
            <p className="text-gray-600 text-lg leading-relaxed">
              Your password has been updated successfully.
            </p>
            <p className="text-gray-500 text-sm">
              Redirecting you to the login page...
            </p>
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
          Reset Your Password
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-gray-600 text-lg leading-relaxed max-w-md mx-auto"
        >
          Enter your new password below. Make sure it's secure and easy for you to remember.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="space-y-6 max-w-md mx-auto"
        >
          <div>
            <label className="block text-gray-600 mb-2 text-left">New Password</label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full p-4 pr-12 border rounded-lg transition-all duration-200 focus:shadow-md ${
                  password.length > 0
                    ? passwordStrength.score >= 60
                      ? "border-green-300 bg-green-50 focus:border-green-500 focus:bg-white"
                      : passwordStrength.score >= 40
                      ? "border-yellow-300 bg-yellow-50 focus:border-yellow-500 focus:bg-white"
                      : "border-red-300 bg-red-50 focus:border-red-500 focus:bg-white"
                    : "border-gray-200 bg-gray-50 focus:border-blue-500 focus:bg-white"
                }`}
                placeholder="Enter your new password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            
            {/* Password Strength Indicator */}
            {password.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 space-y-2"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Password strength:</span>
                  <span className={`font-medium ${
                    passwordStrength.score >= 60 ? "text-green-600" :
                    passwordStrength.score >= 40 ? "text-yellow-600" : "text-red-600"
                  }`}>
                    {passwordStrength.label}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <motion.div
                    className={`h-2 rounded-full transition-all duration-300 ${passwordStrength.color}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${passwordStrength.score}%` }}
                  />
                </div>
              </motion.div>
            )}

            {/* Password Requirements */}
            {password.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 space-y-2"
              >
                <p className="text-sm text-gray-600 text-left">Requirements:</p>
                <div className="space-y-1">
                  {passwordRequirements.map((requirement) => (
                    <div key={requirement.id} className="flex items-center gap-2 text-sm">
                      {metRequirements[requirement.id] ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500" />
                      )}
                      <span className={metRequirements[requirement.id] ? "text-green-600" : "text-red-600"}>
                        {requirement.label}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </div>

          <div>
            <label className="block text-gray-600 mb-2 text-left">Confirm New Password</label>
            <div className="relative">
              <Input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full p-4 pr-12 border rounded-lg transition-all duration-200 focus:shadow-md ${
                  confirmPassword.length > 0
                    ? passwordsMatch
                      ? "border-green-300 bg-green-50 focus:border-green-500 focus:bg-white"
                      : "border-red-300 bg-red-50 focus:border-red-500 focus:bg-white"
                    : "border-gray-200 bg-gray-50 focus:border-blue-500 focus:bg-white"
                }`}
                placeholder="Confirm your new password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            
            {/* Password Match Indicator */}
            {confirmPassword.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-2 flex items-center gap-2 text-sm"
              >
                {passwordsMatch ? (
                  <>
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="text-green-600">Passwords match</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-red-500" />
                    <span className="text-red-600">Passwords do not match</span>
                  </>
                )}
              </motion.div>
            )}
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
          className="pt-4"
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
                {isSubmitting ? "Resetting..." : "Reset Password"}
              </span>
            </AnimatedButton>
          </div>
        </motion.div>

        <div className="flex justify-center pb-8">
          <p className="text-gray-500 text-body-large leading-relaxed max-w-lg mx-auto flex items-center gap-2">
            <LockIcon className="w-4 h-4 text-titleColor" /> Your password is securely encrypted and stored.
          </p>
        </div>
      </div>
    </OnboardingLayout>
  )
}
