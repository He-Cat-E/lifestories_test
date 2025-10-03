"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import SignupStep from "@/components/signup/signup-step"
import SignupVerificationStep from "@/components/signup/signup-verification-step"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"

function SignupContent() {
  const [currentStep, setCurrentStep] = useState(1)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    countryCode: "+44",
    password: "",
    confirmPassword: "",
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

  const updateSignupData = (data: Partial<typeof signupData>) => {
    setSignupData((prev) => ({ ...prev, ...data }))
  }

  const handleSignupComplete = () => {
    // Show success toast
    toast({
      title: "Welcome to LifeStories! 🎉",
      description: "Your account has been created successfully. You can now start capturing your life stories.",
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
          <SignupStep
            signupData={signupData}
            onNext={nextStep}
            onUpdateData={updateSignupData}
            isLoading={isTransitioning}
          />
        )
      case 2:
        return (
          <SignupVerificationStep
            phoneNumber={signupData.phoneNumber}
            countryCode={signupData.countryCode}
            onNext={handleSignupComplete}
            onUpdateData={updateSignupData}
            isLoading={isTransitioning}
          />
        )
      default:
        return (
          <SignupStep
            signupData={signupData}
            onNext={nextStep}
            onUpdateData={updateSignupData}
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
function SignupLoading() {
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

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupLoading />}>
      <SignupContent />
    </Suspense>
  )
}
