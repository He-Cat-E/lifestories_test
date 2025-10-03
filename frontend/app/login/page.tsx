"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import LoginStep from "@/components/login/login-step"
import LoginVerificationStep from "@/components/login/login-verification-step"
import ForgotPasswordStep from "@/components/login/forgot-password-step"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"

function LoginContent() {
  const [currentStep, setCurrentStep] = useState(1)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
    phoneNumber: "",
    countryCode: "+44",
    verificationCode: ""
  })

  const router = useRouter()
  const { toast } = useToast()

  const nextStep = async () => {
    setIsTransitioning(true)
    
    // Simulate loading/processing time
    await new Promise(resolve => setTimeout(resolve, 800))
    
    setCurrentStep((prev) => Math.min(prev + 1, 2))
    setIsTransitioning(false)
  }

  const goToForgotPassword = () => {
    setCurrentStep(3) // Forgot password step
  }

  const backToLogin = () => {
    setCurrentStep(1) // Back to login step
  }

  const updateLoginData = (data: Partial<typeof loginData>) => {
    setLoginData((prev) => ({ ...prev, ...data }))
  }

  const handleLoginComplete = () => {
    // Show success toast
    toast({
      title: "Welcome back! 🎉",
      description: "You've successfully signed in to LifeStories.",
      variant: "default",
    })
    
    // Redirect to stories page after a short delay
    setTimeout(() => {
      router.push('/story')
    }, 1500)
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <LoginStep
            loginData={loginData}
            onNext={nextStep}
            onUpdateData={updateLoginData}
            onForgotPassword={goToForgotPassword}
            isLoading={isTransitioning}
          />
        )
      case 2:
        return (
          <LoginVerificationStep
            phoneNumber={loginData.phoneNumber}
            countryCode={loginData.countryCode}
            onNext={handleLoginComplete}
            onUpdateData={updateLoginData}
            isLoading={isTransitioning}
          />
        )
      case 3:
        return (
          <ForgotPasswordStep
            onBack={backToLogin}
            onSuccess={backToLogin}
            isLoading={isTransitioning}
          />
        )
      default:
        return (
          <LoginStep
            loginData={loginData}
            onNext={nextStep}
            onUpdateData={updateLoginData}
            onForgotPassword={goToForgotPassword}
            isLoading={isTransitioning}
          />
        )
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-14">
      <div className="text-center pb-14 text-7xl md:text-8xl text-titleColor font-recoleta">
        LifeStories
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
        >
          {renderStep()}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// Loading fallback component
function LoginLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-14">
      <div className="text-center pb-14 text-7xl md:text-8xl text-titleColor font-recoleta">
        LifeStories
      </div>
      <div className="flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-titleColor"></div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginLoading />}>
      <LoginContent />
    </Suspense>
  )
}