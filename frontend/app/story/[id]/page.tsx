"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { api } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"
import { motion } from "framer-motion"
import { Edit, Save, X, ArrowLeft, MessageSquareText, Eye, Trash2, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import ConfirmDeleteDialog from "@/components/common/ConfirmDeleteDialog"
import StoryCapture from "@/components/story/StoryCapture"

export default function StoryDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()

  const storyId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string)

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)

  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [narrative, setNarrative] = useState("")
  const [images, setImages] = useState<{ url: string; caption?: string }[]>([])
  const [isUploadingImages, setIsUploadingImages] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)
  const [chatHistory, setChatHistory] = useState<{ role: string; content: string; timestamp?: string }[]>([])
  const [showChat, setShowChat] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)

  const [origTitle, setOrigTitle] = useState("")
  const [origContent, setOrigContent] = useState("")
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [viewImageUrl, setViewImageUrl] = useState<string | null>(null)
  const [deleteImageOpen, setDeleteImageOpen] = useState(false)
  const [imageToDelete, setImageToDelete] = useState<number | null>(null)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      if (!storyId) return
      setIsLoading(true)
      setError(null)
      try {
        const res = await api.getStory(storyId)
        if (!mounted) return
        if (res?.success && res.data?.story) {
          const s = res.data.story
          setTitle(s.title || "")
          setContent(s.content || "")
          setNarrative(s.narrative || "")
          try { setImages(Array.isArray(s?.media?.images) ? s.media.images.map((im: any) => ({ url: String(im.url || ''), caption: String(im.caption || '') })) : []) } catch {}
          setChatHistory(Array.isArray(s.chatHistory) ? s.chatHistory : [])
          setOrigTitle(s.title || "")
          setOrigContent(s.content || "")
        } else {
          setError(res?.message || "Story not found")
        }
      } catch (e: any) {
        setError(e?.message || "Failed to load story")
      } finally {
        setIsLoading(false)
      }
    }
    load()
    return () => { mounted = false }
  }, [storyId])

  const onSave = async () => {
    if (!storyId) return
    setIsSaving(true)
    try {
      const res = await api.updateStory(storyId, { title, narrative } as any)
      if (res?.success) {
        setOrigTitle(title)
        setEditing(false)
        toast({ title: "Saved", description: "Story updated successfully." })
      } else {
        toast({ title: "Save failed", description: res?.message || "" })
      }
    } catch (e: any) {
      toast({ title: "Save failed", description: e?.message || "Unable to save story." })
    } finally {
      setIsSaving(false)
    }
  }

  const onCancel = () => {
    setTitle(origTitle)
    setContent(origContent)
    setEditing(false)
  }

  const onDelete = async () => {
    if (!storyId) return
    setDeleting(true)
    try {
      await api.deleteStory(storyId)
      toast({ title: "Deleted", description: "Story deleted successfully." })
      router.push('/story')
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.message || "Could not delete the story." })
    } finally {
      setDeleting(false)
      setDeleteOpen(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-14">
      <div className="text-center pb-6 text-6xl md:text-7xl text-titleColor font-recoleta">
        LifeStories
      </div>
      <div className="max-w-2xl mx-auto px-4 mt-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="no-print bg-white rounded-2xl shadow-lg px-6 md:px-10 py-8"
        >
          {
            !captureOpen &&            
            <>
            {isLoading ? (
              <div className="text-gray-500">Loading story…</div>
            ) : error ? (
              <div className="text-red-500">{error}</div>
            ) : (
              <div className="space-y-6">
                {/* Header with back and actions */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => router.push('/story')}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-800"
                    >
                      <ArrowLeft className="w-4 h-4" /> Back
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCaptureOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-green-600 text-white hover:bg-green-700"
                    >
                      Capture More
                    </button>
                    {!editing ? (
                      <button
                        onClick={() => setEditing(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-800"
                      >
                        <Edit className="w-4 h-4" /> Edit
                      </button>
                    ) : null}
                    <button
                      onClick={() => setChatOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-800"
                    >
                      <MessageSquareText className="w-4 h-4" /> Chat History
                    </button>
                  </div>
                  {/* Save/Cancel moved to bottom when editing */}
                </div>

                {/* Title */}
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Title</label>
                  {!editing ? (
                    <div className="text-xl font-semibold text-gray-800">{title || "Untitled Story"}</div>
                  ) : (
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                  )}
                </div>

                {/* Add images */}
                {images.length < 3 && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={async () => {
                      if (!storyId) return
                      try {
                        const remaining = Math.max(0, 3 - images.length)
                        if (remaining <= 0) { 
                          try { toast({ title: "Limit reached", description: "You can add up to 3 images per story." }) } catch {}
                          return 
                        }
                        
                        // Safari-compatible file input creation
                        const input = document.createElement('input')
                        input.type = 'file'
                        input.accept = 'image/*'
                        input.multiple = true
                        input.style.display = 'none'
                        input.style.position = 'absolute'
                        input.style.left = '-9999px'
                        document.body.appendChild(input)
                        
                        // Safari debugging
                        console.log('Safari: File input created', {
                          type: input.type,
                          accept: input.accept,
                          multiple: input.multiple,
                          userAgent: navigator.userAgent
                        })
                        
                        input.onchange = async () => {
                          try {
                            console.log('Safari: File input changed', {
                              files: input.files,
                              fileCount: input.files?.length || 0,
                              fileNames: Array.from(input.files || []).map(f => f.name)
                            })
                            
                            const selected = Array.from(input.files || [])
                            if (selected.length === 0) {
                              console.log('Safari: No files selected')
                              document.body.removeChild(input)
                              return
                            }
                            
                            if (selected.length > remaining) { 
                              try { toast({ title: "Too many files", description: `Only ${remaining} more ${remaining === 1 ? 'image' : 'images'} can be added. Uploading the first ${remaining}.` }) } catch {} 
                            }
                            const files = selected.slice(0, remaining)
                            const uploads: { url: string }[] = []
                            
                            try { 
                              setIsUploadingImages(true)
                              setUploadingCount(files.length)
                              toast({ title: 'Uploading images…', description: `Uploading ${files.length} image${files.length>1?'s':''}…` }) 
                            } catch {}
                            
                            // Get Cloudinary signature
                            const sig = await api.getCloudinarySignature()
                            if (!sig?.success) {
                              try { toast({ title: 'Upload failed', description: 'Could not get upload signature. Please try again.' }) } catch {}
                              setIsUploadingImages(false)
                              setUploadingCount(0)
                              document.body.removeChild(input)
                              return
                            }
                            
                            const { cloudName, apiKey, timestamp, signature, folder } = sig.data as any
                            
                            // Upload files one by one for Safari compatibility
                            for (let i = 0; i < files.length; i++) {
                              const f = files[i]
                              try {
                                // Safari-compatible FormData
                                const form = new FormData()
                                form.append('file', f)
                                form.append('api_key', apiKey)
                                form.append('timestamp', String(timestamp))
                                form.append('signature', signature)
                                form.append('folder', folder)
                                
                                // Safari-compatible fetch with proper headers
                                const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { 
                                  method: 'POST', 
                                  body: form,
                                  // Safari requires these headers to be omitted for FormData
                                })
                                
                                if (!resp.ok) {
                                  console.error('Cloudinary upload failed:', resp.status, resp.statusText)
                                  continue
                                }
                                
                                const data = await resp.json()
                                if (data?.secure_url) {
                                  uploads.push({ url: data.secure_url })
                                }
                              } catch (error) {
                                console.error('Upload error for file:', f.name, error)
                              }
                              try { setUploadingCount(files.length - (i + 1)) } catch {}
                            }
                            
                            if (uploads.length > 0) {
                              const next = [...images, ...uploads].slice(0, 3)
                              setImages(next)
                              try { 
                                await api.updateStory(storyId, { media: { images: next } } as any) 
                                toast({ title: 'Images uploaded', description: 'Your images were added to the story.' })
                              } catch (error) {
                                console.error('Failed to save images:', error)
                                toast({ title: 'Upload failed', description: 'Images uploaded but failed to save. Please try again.' })
                              }
                            } else {
                              try { toast({ title: 'Upload failed', description: 'No images were uploaded successfully. Please try again.' }) } catch {}
                            }
                            
                            try { setIsUploadingImages(false); setUploadingCount(0) } catch {}
                          } catch (error) {
                            console.error('Upload process error:', error)
                            try { toast({ title: 'Upload failed', description: 'An error occurred during upload. Please try again.' }) } catch {}
                            try { setIsUploadingImages(false); setUploadingCount(0) } catch {}
                          } finally {
                            // Clean up input element
                            try { document.body.removeChild(input) } catch {}
                          }
                        }
                        
                        // Safari-compatible click trigger with fallback
                        try {
                          input.click()
                        } catch (error) {
                          console.error('Safari: Click failed, trying alternative method:', error)
                          // Fallback for Safari
                          const event = new MouseEvent('click', {
                            view: window,
                            bubbles: true,
                            cancelable: true
                          })
                          input.dispatchEvent(event)
                        }
                      } catch (error) {
                        console.error('Button click error:', error)
                        try { toast({ title: 'Error', description: 'Failed to open file selector. Please try again.' }) } catch {}
                      }
                    }}
                    disabled={isUploadingImages}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-800 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isUploadingImages ? (<><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</>) : 'Add images'}
                  </button>
                </div>
                )}

                {images.length > 0 && (
                  <div className="grid grid-cols-3 gap-3">
                    {images.slice(0,3).map((im, idx) => (
                      <div key={idx} className="group relative border rounded-lg overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={im.url} alt={im.caption || `image-${idx+1}`} className="w-full h-28 object-cover" />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                          <button
                            onClick={() => setViewImageUrl(im.url)}
                            className="p-2 rounded-full bg-white/90 hover:bg-white shadow"
                            title="View"
                          >
                            <Eye className="w-4 h-4 text-gray-800" />
                          </button>
                          <button
                            onClick={() => {
                              setImageToDelete(idx)
                              setDeleteImageOpen(true)
                            }}
                            className="p-2 rounded-full bg-white/90 hover:bg-white shadow"
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {isUploadingImages && images.length < 3 && Array.from({ length: Math.min(uploadingCount, 3 - images.length) }).map((_, i) => (
                      <div key={`s-${i}`} className="border rounded-lg overflow-hidden">
                        <div className="w-full h-28 bg-gray-200 animate-pulse" />
                      </div>
                    ))}
                  </div>
                )}

                {/* Content removed as requested */}

                {/* Narrative (editable) */}
                <div>
                  <label className="block text-sm text-gray-500 mb-1">Content</label>
                  {!editing ? (
                    <div className="prose max-w-none whitespace-pre-wrap text-gray-700">{narrative || ""}</div>
                  ) : (
                    <Textarea value={narrative} onChange={(e) => setNarrative(e.target.value)} rows={10} />
                  )}
                </div>

                {/* Chat History Modal */}
                <Dialog open={chatOpen} onOpenChange={setChatOpen}>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle>Chat History</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                      {chatHistory.length === 0 ? (
                        <div className="text-gray-400 text-sm">No chat history captured.</div>
                      ) : (
                        chatHistory.map((m, idx) => (
                          <div key={idx} className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                            <div className="text-xs uppercase tracking-wide text-gray-400 mb-1">{m.role}</div>
                            <div className="whitespace-pre-wrap text-gray-700">{m.content}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </DialogContent>
                </Dialog>

                {/* Bottom actions (right-bottom of box) */}
                {editing ? (
                  <div className="flex justify-between items-center gap-2 pt-4">
                    <button
                      disabled={isSaving || deleting}
                      onClick={() => setDeleteOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-red-200 text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                    <div className="flex gap-2">
                      <button
                        disabled={isSaving}
                        onClick={onSave}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-titleColor text-white hover:opacity-90 disabled:opacity-60"
                      >
                        <Save className="w-4 h-4" /> {isSaving ? "Saving…" : "Save"}
                      </button>
                      <button
                        disabled={isSaving}
                        onClick={onCancel}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-800"
                      >
                        <X className="w-4 h-4" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : null}

                <ConfirmDeleteDialog
                  open={deleteOpen}
                  onOpenChange={setDeleteOpen}
                  title="Delete this story?"
                  description="This action cannot be undone. This will permanently delete the story."
                  confirmLabel={deleting ? "Deleting…" : "Delete"}
                  onConfirm={onDelete}
                  confirming={deleting}
                />

              </div>
            )}
          </>
          }
          
          <StoryCapture
            open={captureOpen}
            mode="continue"
            continueStoryId={storyId}
            onClose={() => setCaptureOpen(false)}
            onFinished={async () => {
              try {
                const res = await api.getStory(storyId)
                if (res?.success && res.data?.story) {
                  const s = res.data.story
                  setTitle(s.title || "")
                  setContent(s.content || "")
                  setNarrative(s.narrative || "")
                  setChatHistory(Array.isArray(s.chatHistory) ? s.chatHistory : [])
                  setOrigTitle(s.title || "")
                  setOrigContent(s.content || "")
                }
              } catch {}
            }}
          />
          {/* Image viewer modal */}
          <Dialog open={!!viewImageUrl} onOpenChange={(o)=>{ if(!o) setViewImageUrl(null) }}>
            <DialogContent className="max-w-3xl">
              <div className="w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {viewImageUrl ? <img src={viewImageUrl} alt="story-image" className="w-full h-auto rounded" /> : null}
              </div>
            </DialogContent>
          </Dialog>

          {/* Image deletion confirmation modal */}
          <Dialog open={deleteImageOpen} onOpenChange={setDeleteImageOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Delete Image</DialogTitle>
              </DialogHeader>
              <div className="py-4">
                <p className="text-gray-600">
                  Are you sure you want to delete this image? This action cannot be undone.
                </p>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setDeleteImageOpen(false)
                    setImageToDelete(null)
                  }}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    if (imageToDelete !== null) {
                      const next = images.filter((_, i) => i !== imageToDelete)
                      setImages(next)
                      try { 
                        if (storyId) await api.updateStory(storyId, { media: { images: next } } as any) 
                        toast({ title: 'Image deleted', description: 'The image has been removed from your story.' })
                      } catch (error) {
                        console.error('Failed to delete image:', error)
                        toast({ title: 'Delete failed', description: 'Could not delete the image. Please try again.' })
                      }
                    }
                    setDeleteImageOpen(false)
                    setImageToDelete(null)
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </DialogContent>
          </Dialog>
        </motion.div>
      </div>      
    </div>
  )
}


