"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Edit, Trash } from "lucide-react"
import ConfirmDeleteDialog from "@/components/common/ConfirmDeleteDialog"

export type Story = { _id: string; title: string; content: string; createdAt: string; updatedAt: string }

export default function StoriesList({
  isLoading,
  hasLoaded,
  stories,
  onEdit,
  onDelete,
}: {
  isLoading: boolean
  hasLoaded: boolean
  stories: Story[]
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [toDeleteId, setToDeleteId] = useState<string | null>(null)

  const requestDelete = (id: string) => {
    setToDeleteId(id)
    setConfirmOpen(true)
  }

  const confirmDelete = async () => {
    if (!toDeleteId) return
    try { await onDelete(toDeleteId) } finally {
      setConfirmOpen(false)
      setToDeleteId(null)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2 }}
      className="space-y-2 max-h-[350px] overflow-y-auto py-4 mt-4"
    >
      {isLoading ? (
        <div className="text-gray-500 mt-8">Loading your stories...</div>
      ) : !isLoading && hasLoaded && stories.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="text-center py-8 mt-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-200"
        >
          <div className="text-gray-400 text-3xl mb-3">📖</div>
          <div className="text-gray-600 font-medium mb-2">No stories yet</div>
          <div className="text-gray-500 text-sm px-4">
            You haven't captured any life stories yet. Start your journey by clicking "Capture New Story" above.
          </div>
        </motion.div>
      ) : !isLoading && hasLoaded && stories.length > 0 ? (
        <>
          {stories.map((story, index) => (
            <motion.div
              key={story._id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.3 + index * 0.1 }}
              className="flex items-center justify-between py-4 px-4 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors duration-200 cursor-pointer"
            >
              <span className="text-gray-600 font-medium" onClick={() => onEdit(story._id)}>{story.title}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onEdit(story._id)}
                  className="text-gray-600 hover:text-gray-800 transition-colors duration-200"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  onClick={() => requestDelete(story._id)}
                  className="text-gray-600 hover:text-gray-800 transition-colors duration-200"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
          <ConfirmDeleteDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Delete this story?"
            description="This action cannot be undone. This will permanently delete the story."
            confirmLabel="Delete"
            cancelLabel="Cancel"
            onConfirm={confirmDelete}
          />
        </>
      ) : null}
    </motion.div>
  )
}


