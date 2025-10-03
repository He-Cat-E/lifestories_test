"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import WelcomeStep from "@/components/onboarding/welcome-step"
import AboutStep from "@/components/onboarding/about-step"
import UserInfoStep from "@/components/onboarding/user-info-step"
import VerificationStep from "@/components/onboarding/verification-step"
import PasswordStep from "@/components/onboarding/password-step"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"
import { el } from "date-fns/locale"

function OnboardingContent() {
  const [currentStep, setCurrentStep] = useState(1)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    countryCode: "+44",
    verificationCode: "",
    password: "",
    confirmPassword: "",
    invitationToken: "",
    invitationData: null as any
  })

  // Get search params for invitation token
  const searchParams = useSearchParams()
  const router = useRouter()
  const { toast } = useToast()

  // Handle invitation token from URL
  useEffect(() => {
    const token = searchParams?.get('token')
    if (token) {
      setUserData(prev => ({
        ...prev,
        invitationToken: token
      }))
      
      // Verify the invitation token
      verifyInvitationToken(token)
    }
    else {
      router.push('/login')
    }
  }, [searchParams])

  // Verify invitation token with backend
  const verifyInvitationToken = async (token: string) => {
    try {
      const response = await api.verifyInvitation(token)

      if (response.success && response.data) {
        const invitationData = response.data
        // Pre-fill user data from invitation
        setUserData(prev => ({
          ...prev,
          invitationData: invitationData,
          name: invitationData.firstName || prev.name,
          email: invitationData.email || prev.email
        }))
      } else {
        console.error('Invalid invitation token:', response.message)
        // You could show an error message here
      }
    } catch (error) {
      console.error('Error verifying invitation token:', error)
    }
  }

  const nextStep = async () => {
    setIsTransitioning(true)
    
    // Simulate loading/processing time
    await new Promise(resolve => setTimeout(resolve, 800))
    
    setCurrentStep((prev) => Math.min(prev + 1, 5))
    setIsTransitioning(false)
  }

  const updateUserData = (data: Partial<typeof userData>) => {
    setUserData((prev) => ({ ...prev, ...data }))
  }

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <WelcomeStep onNext={nextStep} isLoading={isTransitioning} invitationData={userData.invitationData} />
      case 2:
        return <AboutStep onNext={nextStep} isLoading={isTransitioning} />
      case 3:
        return (
          <UserInfoStep 
            userData={userData} 
            onNext={nextStep} 
            onUpdateData={updateUserData} 
            isLoading={isTransitioning}
            invitationData={userData.invitationData}
          />
        )
      case 4:
        return (
          <VerificationStep
            phoneNumber={userData.phoneNumber}
            countryCode={userData.countryCode}
            onNext={nextStep}
            onUpdateData={updateUserData}
            isLoading={isTransitioning}
          />
        )
      case 5:
        return (
          <PasswordStep
            userData={userData}
            onUpdateData={updateUserData}
            onComplete={() => {
              // Show success toast
              toast({
                title: "Welcome to LifeStories! 🎉",
                description: "Your account has been created successfully. Let's start preserving your precious memories.",
                variant: "default",
              })
              
              // Redirect to stories page after a short delay
              setTimeout(() => {
                router.push('/story')
              }, 1500)
            }}
            isLoading={isTransitioning}
          />
        )
      default:
        return <WelcomeStep onNext={nextStep} isLoading={isTransitioning} />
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
function OnboardingLoading() {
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

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingLoading />}>
      <OnboardingContent />
    </Suspense>
  )
}
