"use client"

import { motion } from "framer-motion"
import OnboardingLayout from "./onboarding-layout"
import AnimatedButton from "@/components/ui/animated-button"
import { Check, LockIcon } from 'lucide-react'

interface AboutStepProps {
  onNext: () => void
  isLoading?: boolean
}

export default function AboutStep({ onNext, isLoading = false }: AboutStepProps) {
  const features = [
    "LifeStories Captures & Writes Your Story for You",
    "Receive a Printed Book & Matching Audio Stories",
    "Reflect Through Conversation at Your Own Pace",
  ]

  return (
    <OnboardingLayout>
      <div className="text-center space-y-8">
        <motion.h3
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-display-small text-gray-600 font-normal mb-8 font-recoleta"
        >
          What is LifeStories?
        </motion.h3>

        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-display-small font-normal text-gray-900 leading-tight max-w-xl mx-auto leading-16 font-recoleta"
        >
          LifeStories is the easiest way to capture your life in a way your loved ones will treasure for generations.
        </motion.h2>

        <div className="space-y-4 pt-4">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.4 + index * 0.1 }}
              className="flex items-center gap-4 text-left mx-auto group text-title-md"
            >
              <motion.div
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                className="w-4 h-4 bg-coral-500 rounded-full flex bg-titleColor items-center justify-center flex-shrink-0 shadow-lg"
              >
                <Check className="w-3 h-3 text-white" />
              </motion.div>
              <span className="text-gray-800 font-medium group-hover:text-gray-900 transition-colors">
                {feature}
              </span>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.8, type: "spring" }}
          className="pt-8"
        >
          <AnimatedButton
            onClick={onNext}
            loading={isLoading}
            size="lg"
          >
            <span className="text-body-large">Continue</span>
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
