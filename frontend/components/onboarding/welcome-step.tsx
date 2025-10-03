"use client"

import { motion } from "framer-motion"
import OnboardingLayout from "./onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { LockIcon } from "lucide-react"

interface WelcomeStepProps {
  onNext: () => void
  isLoading?: boolean
  invitationData?: any
}

export default function WelcomeStep({ onNext, isLoading = false, invitationData }: WelcomeStepProps) {
  return (
    <OnboardingLayout>
      <div className="text-center space-y-10">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-5xl font-normal text-gray-900 leading-tight font-recoleta"
        >
          {invitationData?.relationship ? `You've been invited by your ${invitationData.relationship} ${invitationData.childName || ''} to share your life stories` : "Thank you for choosing LifeStories - a truly meaningful gift to yourself and your family."}
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-body-lg font-semibold text-gray-600"
        >
          Your stories deserve to be heard — and remembered
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="text-gray-500 text-body-lg leading-relaxed max-w-lg mx-auto"
        >
          Reflect on your life through thoughtful conversation and create a beautiful keepsake story book, along with
          short audio stories, for your family to treasure forever.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.8, type: "spring", stiffness: 200 }}
          className="pt-4"
        >
          <div className="group">
            <AnimatedButton
              onClick={onNext}
              loading={isLoading}
              size="lg"
              className="group"
            >
              <span className="text-body-large">Get Started</span>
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
