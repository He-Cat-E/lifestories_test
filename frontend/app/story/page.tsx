"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Lock,
  Plus,
  Edit,
  LogOut,
  Mic,
  MicOff,
  LockIcon,
  Loader2,
} from "lucide-react";
import StoryHeader from "@/components/story/StoryHeader";
import StoriesList from "@/components/story/StoriesList";
import TTSLoading from "@/components/story/TTSLoading";
import TTSTypedText from "@/components/story/TTSTypedText";
import CaptureControls from "@/components/story/CaptureControls";
import StoryCapture from "@/components/story/StoryCapture";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { isAuthError } from "@/lib/auth-utils";
import {
  connectRealtimeSTT,
  startMicStreaming,
  STTEvent,
} from "@/lib/realtime";
import { api } from "@/lib/api";

interface Story {
  _id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

// Global singleton to prevent multiple API calls across component instances
let globalStoriesPromise: Promise<any> | null = null;
let globalStoriesData: any = null;

export default function StoryDashboardPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const [isTTSLoading, setIsTTSLoading] = useState(false);
  const [isTTSPlaying, setIsTTSPlaying] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [ttsText, setTtsText] = useState("");
  const [displayedText, setDisplayedText] = useState("");
  const [phase, setPhase] = useState<
    "idle" | "listening" | "thinking" | "speaking"
  >("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);
  const callIdRef = useRef(0);
  const cleanupRef = useRef<null | {
    stop: () => void;
    setMicMuted: (muted: boolean) => void;
  }>(null);
  const captureInitRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const endRequestedRef = useRef(false);
  const silenceConfirmTimerRef = useRef<number | null>(null);
  const controllersRef = useRef<{
    chat?: AbortController;
    tts?: AbortController;
  }>({});
  const conversationRef = useRef<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [ending, setEnding] = useState(false);
  const [continueId, setContinueId] = useState<string | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const pendingAudioUrlRef = useRef<string | null>(null);

  // Listening indicator timer
  const [listeningSeconds, setListeningSeconds] = useState(0);
  const listeningTimerRef = useRef<number | null>(null);
  const listeningStartRef = useRef<number | null>(null);

  const router = useRouter();
  const { toast } = useToast();

  // Handle API responses
  const handleStoriesSuccess = (response: any) => {
    if (response && response.success) {
      const storiesData = response.data?.stories || [];
      setStories(storiesData);
      setHasLoaded(true);
      setIsLoading(false);
    } else {
      toast({ title: "Error", description: "Failed to load stories" });
      setHasLoaded(true);
      setIsLoading(false);
    }
  };


  const handleStoriesError = (error: any) => {
    console.error("Error loading stories:", error);
    setHasLoaded(true);
    setIsLoading(false);
    toast({ title: "Error", description: "Failed to load stories" });
  };

  const handleStoriesAuthError = () => {
    toast({
      title: "Session Expired",
      description: "Your session has expired. Please log in again.",
      variant: "destructive",
    });
  };

  useEffect(() => {
    const callId = ++callIdRef.current;

    loadStoriesData();

    // Cleanup function
    return () => {
      mountedRef.current = false;
    };
  }, []); // Empty dependency array - only run on mount

  const loadStoriesData = async () => {
    try {
      // If there's already a promise in progress, wait for it
      if (globalStoriesPromise) {
        try {
          const response = await globalStoriesPromise;
          handleStoriesSuccess(response);
        } catch (error) {
          if (isAuthError(error)) {
            handleStoriesAuthError();
            api.removeAuthToken();
            setTimeout(() => {
              router.push("/login");
            }, 1000);
          } else {
            handleStoriesError(error);
          }
        }
        return;
      }

      // Create new promise and store it globally
      globalStoriesPromise = api.getStories();

      const response = await globalStoriesPromise;

      // Store the result globally
      globalStoriesData = response;

      handleStoriesSuccess(response);

      // Clear the promise after processing
      globalStoriesPromise = null;
    } catch (error: any) {
      if (isAuthError(error)) {
        handleStoriesAuthError();
        api.removeAuthToken();
        setTimeout(() => {
          router.push("/login");
        }, 1000);
      } else {
        handleStoriesError(error);
      }

      // Clear the promise after processing
      globalStoriesPromise = null;
    }
  };

  const handleCaptureNewStory = () => {
    setContinueId(null);
    setCaptureOpen(true);
  };

  const handleEditStory = (storyId: string) => {
    router.push(`/story/${storyId}`);
  };

  // Function to refresh stories data (useful for after creating/editing stories)
  const refreshStories = () => {
    // Clear global cache to force fresh API call
    globalStoriesPromise = null;
    globalStoriesData = null;
    setIsLoading(true);
    setHasLoaded(false);

    // Trigger a new API call
    const callId = ++callIdRef.current;

    const loadStoriesData = async () => {
      try {
        globalStoriesPromise = api.getStories();
        const response = await globalStoriesPromise;
        globalStoriesData = response;

        handleStoriesSuccess(response);

        // Clear the promise after processing
        globalStoriesPromise = null;
      } catch (error: any) {
        if (isAuthError(error)) {
          handleStoriesAuthError();
          api.removeAuthToken();
          setTimeout(() => {
            router.push("/login");
          }, 1000);
        } else {
          handleStoriesError(error);
        }

        // Clear the promise after processing
        globalStoriesPromise = null;
      }
    };

    loadStoriesData();
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);

    // Clear global cache on logout
    globalStoriesPromise = null;
    globalStoriesData = null;

    try {
      await api.logout();
      api.removeAuthToken();
      toast({
        title: "Logged out successfully",
        description: "You have been signed out of LifeStories.",
        variant: "default",
      });
      setTimeout(() => {
        router.push("/login");
      }, 1000);
    } catch (error) {
      console.error("Logout error:", error);
      api.removeAuthToken();
      toast({
        title: "Logged out",
        description: "You have been signed out of LifeStories.",
        variant: "default",
      });
      setTimeout(() => {
        router.push("/login");
      }, 1000);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Realtime STT helpers (moved from record page)
  const resolveWsUrl = () => {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "";
    const token = api.getAuthToken?.() || null;
    if (apiBase) {
      try {
        const url = new URL(apiBase);
        url.protocol = url.protocol.replace("http", "ws");
        const base = url.toString().replace(/\/?api\/?$/, "");
        const q = token ? `?token=${encodeURIComponent(token)}` : "";
        return `${base}/realtime-stt${q}`;
      } catch {}
    }
    const origin = window.location.origin.replace("http", "ws");
    const q = token ? `?token=${encodeURIComponent(token)}` : "";
    return `${origin}/realtime-stt${q}`;
  };

  const endConversation = () => {
    if (ending) return;
    setEnding(true);
    // Request server to finalize and save transcript before teardown
    endRequestedRef.current = true;
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "finalize" }));
      }
    } catch {}
  };

  // --- Welcome TTS then start STT ---
  const welcomeText = `To get started, I'll ask you a simple question or a specific memory or story. You can share your story in as much detail as you'd like, and you'll have the option to elaborate with more detail later. Are you ready to get started?`;

  type WelcomeTTSCache = {
    started: boolean;
    promise: Promise<string> | null;
    url: string | null;
  };
  const __g = globalThis as any;
  if (!__g.__ls_welcome_tts__) {
    __g.__ls_welcome_tts__ = {
      started: false,
      promise: null,
      url: null,
    } as WelcomeTTSCache;
  }
  const welcomeTTSCache: WelcomeTTSCache =
    __g.__ls_welcome_tts__ as WelcomeTTSCache;

  // Prefer env-provided defaults, else fall back to the user-provided voice ID and V3 model
  const defaultVoiceId =
    process.env.NEXT_PUBLIC_ELEVENLABS_DEFAULT_VOICE_ID ||
    "RILOU7YmBhvwJGDGjNmP";
  const defaultModelId =
    process.env.NEXT_PUBLIC_ELEVENLABS_DEFAULT_MODEL_ID || "eleven_v3";

  const getWelcomeTTSUrl = async (): Promise<string> => {
    if (welcomeTTSCache.url) return welcomeTTSCache.url;
    if (welcomeTTSCache.promise) return welcomeTTSCache.promise;
    const p = (async () => {
      const audioBuffer = await api.aiTTS(
        welcomeText,
        defaultVoiceId,
        defaultModelId
      );
      const blob = new Blob([audioBuffer], { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      welcomeTTSCache.url = url;
      return url;
    })();
    welcomeTTSCache.promise = p;
    try {
      const url = await p;
      welcomeTTSCache.promise = null;
      return url;
    } catch (e) {
      welcomeTTSCache.promise = null;
      throw e;
    }
  };

  // Prefetch welcome TTS on page load to reduce perceived latency
  useEffect(() => {
    void getWelcomeTTSUrl().catch(() => {});
  }, []);

  // Manage listening seconds counter
  useEffect(() => {
    const shouldRun = isRecording && phase === "listening" && !isMicMuted;
    if (shouldRun) {
      if (listeningTimerRef.current == null) {
        listeningStartRef.current = Date.now();
        setListeningSeconds(0);
        listeningTimerRef.current = window.setInterval(() => {
          const start = listeningStartRef.current || Date.now();
          const secs = Math.max(0, Math.floor((Date.now() - start) / 1000));
          setListeningSeconds(secs);
        }, 1000) as unknown as number;
      }
    } else {
      if (listeningTimerRef.current != null) {
        try {
          clearInterval(listeningTimerRef.current);
        } catch {}
        listeningTimerRef.current = null;
      }
      setListeningSeconds(0);
      listeningStartRef.current = null;
    }
    return () => {
      if (listeningTimerRef.current != null) {
        try {
          clearInterval(listeningTimerRef.current);
        } catch {}
        listeningTimerRef.current = null;
      }
    };
  }, [isRecording, phase, isMicMuted]);

  const tryUnmuteWithFade = (fadeMs: number = 500) => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.muted = false;
      const steps = 10;
      const stepTime = Math.max(16, Math.floor(fadeMs / steps));
      audio.volume = 0;
      let i = 0;
      const stepUp = () => {
        i += 1;
        audio.volume = Math.min(1, i / steps);
        if (i < steps) setTimeout(stepUp, stepTime);
      };
      stepUp();
    } catch {
      // ignore
    }
  };

  // Typed text animation synced to audio currentTime/duration
  const textAnimationRafRef = useRef<number | null>(null);
  const startTextAnimationSynced = (audio: HTMLAudioElement, text: string) => {
    const sanitized = String(text ?? "")
      .replace(/\s+/g, " ")
      .trim();
    const words = sanitized
      .split(" ")
      .filter((w) => !!w && w.toLowerCase() !== "undefined");
    if (words.length === 0) {
      setDisplayedText("");
      return;
    }
    const estimatedDuration = Math.max(3, words.length * 0.35);
    const step = () => {
      const dur =
        audio.duration && isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : estimatedDuration;
      const progress =
        dur > 0 ? Math.min(1, (audio.currentTime || 0) / dur) : 0;
      const target = Math.max(1, Math.ceil(progress * words.length));
      setDisplayedText(words.slice(0, target).join(" "));
      if (!audio.ended && target < words.length) {
        textAnimationRafRef.current = requestAnimationFrame(step);
      } else {
        setDisplayedText(words.join(" "));
        textAnimationRafRef.current = null;
      }
    };
    // Start
    setDisplayedText(words[0]);
    if (textAnimationRafRef.current)
      cancelAnimationFrame(textAnimationRafRef.current);
    textAnimationRafRef.current = requestAnimationFrame(step);
  };
  const stopTextAnimation = () => {
    if (textAnimationRafRef.current) {
      cancelAnimationFrame(textAnimationRafRef.current);
      textAnimationRafRef.current = null;
    }
  };

  const playWelcomeThenStartSTT = async () => {
    try {
      setIsTTSLoading(true);
      setTtsText(welcomeText);
      const url = await getWelcomeTTSUrl();
      // Prepare DOM audio element
      let audio = audioRef.current;
      if (!audio) {
        audio = document.createElement("audio");
        audioRef.current = audio as HTMLAudioElement;
        audio.style.display = "none";
        document.body.appendChild(audio);
      }
      audio.setAttribute("playsinline", "");
      audio.setAttribute("autoplay", "");
      audio.muted = true;
      audio.src = url;
      audio.preload = "auto";

      audio.onplay = () => {
        setIsTTSPlaying(true);
        setIsTTSLoading(false);
        setPhase("speaking");
        // Start typed text animation synced to audio
        startTextAnimationSynced(audio, welcomeText);
        // Unmute with a slight fade
        setTimeout(() => {
          if (audioRef.current) tryUnmuteWithFade(400);
        }, 250);
        // No playback progress bar (per request)
      };
      audio.onended = () => {
        void startRealtime();
        setIsTTSPlaying(false);
        stopTextAnimation();
        setPhase("listening");
      };
      audio.onerror = (e) => {
        console.error("Welcome TTS play error:", e);
        void startRealtime();
        setIsTTSLoading(false);
        setIsTTSPlaying(false);
        stopTextAnimation();
        setPhase("listening");

        // Still proceed to STT to keep flow alive
      };
      await audio.play().catch((err) => {
        void startRealtime();
        console.log(
          "Autoplay blocked, showing text only:",
          err?.message || err
        );
        setIsTTSLoading(false);
        setIsTTSPlaying(false);
        // Proceed to STT regardless
      });
    } catch (e) {
      void startRealtime();
      console.error("Welcome TTS generation error:", e);
      setIsTTSLoading(false);
      setIsTTSPlaying(false);
      // Proceed to STT regardless
    }
  };

  const startRealtime = async () => {
    if (isRecording) return;
    try {
      const wsUrl = resolveWsUrl();
      const ws = await (async () => {
        const inner = await connectRealtimeSTT({ wsUrl: wsUrl });
        let gotReady = false;
        const onMsg = (evt: MessageEvent) => {
          try {
            const m = JSON.parse(evt.data);
            if (m.type === "ready") gotReady = true;
          } catch {}
        };
        inner.addEventListener("message", onMsg);
        await new Promise<void>((resolve, reject) =>
          setTimeout(
            () => (gotReady ? resolve() : reject(new Error("no_ready"))),
            400
          )
        );
        inner.removeEventListener("message", onMsg);
        return inner;
      })();
      wsRef.current = ws;

      const cleanup = await startMicStreaming(ws, (e: STTEvent) => {
        if (e.type === "partial") {
          if (e.text && phase !== "speaking") setPhase("listening");
          // Any new speech cancels thinking or speaking
          if (e.text) {
            // cancel silence confirmation
            if (silenceConfirmTimerRef.current) {
              try {
                clearTimeout(silenceConfirmTimerRef.current);
              } catch {}
              silenceConfirmTimerRef.current = null;
            }
            // cancel in-flight chat/tts
            try {
              controllersRef.current.chat?.abort();
            } catch {}
            try {
              controllersRef.current.tts?.abort();
            } catch {}
            // stop any TTS audio
            if (audioRef.current && !audioRef.current.paused) {
              try {
                audioRef.current.pause();
              } catch {}
            }
            setIsTTSPlaying(false);
            setIsTTSLoading(false);
            stopTextAnimation();
            setPhase("listening");
          }
        }

        if (e.type === "vad_end_of_utterance" || e.type === "end_of_turn") {
          // Rely on server turn handling
          setPhase("thinking");
        }
        if (e.type === "assistant_phase") {
          setPhase(e.phase);
        }
        if (e.type === "assistant_text") {
          setTtsText(e.text);
          // Clear displayed text; the synced animation starts on audio play
          setDisplayedText("");
        }
        if (e.type === "assistant_audio") {
          setTtsText(e.text);
          // play received audio
          try {
            let audio = audioRef.current;
            if (!audio) {
              audio = document.createElement("audio");
              audioRef.current = audio as HTMLAudioElement;
              audio.style.display = "none";
              document.body.appendChild(audio);
            }
            if (pendingAudioUrlRef.current) {
              try {
                URL.revokeObjectURL(pendingAudioUrlRef.current);
              } catch {}
              pendingAudioUrlRef.current = null;
            }
            const blob = new Blob([e.audio], { type: e.mime || "audio/mpeg" });
            const url = URL.createObjectURL(blob);
            pendingAudioUrlRef.current = url;
            audio.setAttribute("playsinline", "");
            audio.muted = false;
            audio.src = url;
            audio.preload = "auto";
            const spokenText = e.text || ttsText;
            audio.onplay = () => {
              setIsTTSPlaying(true);
              setIsTTSLoading(false);
              setPhase("speaking");
              startTextAnimationSynced(audio!, spokenText);
            };
            audio.onended = () => {
              setIsTTSPlaying(false);
              stopTextAnimation();
              setPhase("listening");
            };
            audio.onerror = () => {
              setIsTTSPlaying(false);
              setIsTTSLoading(false);
              stopTextAnimation();
              setPhase("listening");
            };
            audio.play().catch(() => {
              setIsTTSLoading(false);
              setPhase("listening");
            });
          } catch {}
        }
        if (e.type === "assistant_cancel") {
          if (audioRef.current && !audioRef.current.paused) {
            try {
              audioRef.current.pause();
            } catch {}
          }
          setIsTTSPlaying(false);
          setIsTTSLoading(false);
          stopTextAnimation();
          setPhase("listening");
        }
        if (e.type === "end_story") {
          void (async () => {
            // Cleanup and return to list after save (from modal) or explicit end.
            try {
              cleanupRef.current?.stop();
            } catch {}
            try {
              await refreshStories();
            } catch {}
            cleanupRef.current = null;
            if (audioRef.current) {
              try {
                audioRef.current.pause();
              } catch {}
              try {
                if (audioRef.current.parentNode)
                  audioRef.current.parentNode.removeChild(audioRef.current);
              } catch {}
              audioRef.current = null;
            }
            setIsRecording(false);
            setIsCapturing(false);
            setEnding(false);
            setPhase("idle");
            conversationRef.current = [];
            endRequestedRef.current = false;
          })();
        }
        if (e.type === "story_saved") {
          // Notify and cleanup. If user explicitly ended, go back to list without auto-restart.
          try {
            toast({
              title: "Story saved",
              description: e.story.title || "Your story has been saved.",
            });
          } catch {}
          try {
            cleanupRef.current?.stop();
          } catch {}
          try {
            if (audioRef.current && !audioRef.current.paused) {
              audioRef.current.pause();
            }
          } catch {}
          setIsTTSPlaying(false);
          setIsTTSLoading(false);
          setDisplayedText("");
          stopTextAnimation();
          setPhase("idle");
          refreshStories();
          if (endRequestedRef.current) {
            // End session, show refreshed list
            setIsRecording(false);
            setIsCapturing(false);
            refreshStories();
            try {
              router.push("/story");
            } catch {}
            endRequestedRef.current = false;
          } else {
            // Auto-start next story flow
            setTimeout(() => {
              void playWelcomeThenStartSTT();
            }, 400);
          }
        }
        if (e.type === "error")
          toast({ title: "Finished recording", description: "Finished recording" });
      });
      cleanupRef.current = cleanup;
      // Apply pending mic mute state immediately
      try {
        cleanupRef.current.setMicMuted(isMicMuted);
      } catch {}
      setIsRecording(true);
      setPhase("listening");
    } catch (err) {
      console.error(err);
      toast({
        title: "Finished recording",
        description: "Finished recording",
      });
    }
  };

  // Detect continue query param and open capture in continue mode
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const cid = params.get("continue");
    if (cid) {
      setContinueId(cid);
      setCaptureOpen(true);
    }
  }, []);

  // Remove mock data - we want to show actual user stories or empty state

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-14">
      <div className="text-center pb-6 text-7xl md:text-8xl text-titleColor font-recoleta">
        LifeStories
      </div>
      <div className="max-w-2xl mx-auto px-4 mt-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="bg-white rounded-2xl shadow-lg px-24 py-12 max-md:px-4 max-md:py-8 text-center space-y-8"
        >
          {/* Capture Mode vs Stories List */}
          {!captureOpen && <>
            {!isCapturing ? (
              <div>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1 }}
                >
                  <StoryHeader onCapture={handleCaptureNewStory} />
                </motion.div>
                <StoriesList
                  isLoading={isLoading}
                  hasLoaded={hasLoaded}
                  stories={stories}
                  onEdit={handleEditStory}
                  onDelete={async (id: string) => {
                    try {
                      await api.deleteStory(id);
                      refreshStories();
                      toast({
                        title: "Deleted",
                        description: "Story deleted successfully.",
                      });
                    } catch (e) {
                      console.error(e);
                      toast({
                        title: "Delete failed",
                        description: "Could not delete the story.",
                      });
                    }
                  }}
                />
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-center">
                  <Mic size={100} className="text-titleColor animate-pulse" />
                </div>

                {/* TTS generation / playback visuals */}
                {isTTSLoading && <TTSLoading />}

                {displayedText && <TTSTypedText text={displayedText} />}

                {isRecording && !ending && (
                  <div className="text-center text-gray-500 text-sm text-titleColor py-6 flex items-center justify-center gap-2">
                    {!isMicMuted ? (
                      <>
                        <Mic className="w-5 h-5 animate-pulse text-titleColor" />
                        {phase === "listening" && (
                          <span className="font-bold text-green-600">
                            Listening • {listeningSeconds}s
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <MicOff className="w-5 h-5 text-gray-500" />
                        <span className="font-bold text-gray-600">
                          Microphone muted
                        </span>
                      </>
                    )}
                    {phase === "thinking" && (
                      <span className="font-bold">
                        Thinking — I’ll respond shortly
                      </span>
                    )}
                    {phase === "speaking" && (
                      <span className="font-bold">Speaking...</span>
                    )}
                    {phase === "idle" && (
                      <span className="font-bold">Start talking</span>
                    )}
                  </div>
                )}

                {/* Recording Controls - simplified: mute/unmute mic and end */}
                <CaptureControls
                  isMicMuted={isMicMuted}
                  onToggleMic={() => {
                    const next = !isMicMuted;
                    setIsMicMuted(next);
                    if (cleanupRef.current) {
                      try {
                        cleanupRef.current.setMicMuted(next);
                      } catch {}
                    }
                  }}
                  onEnd={endConversation}
                  ending={ending}
                />

                {/* Transcript removed per request */}

                <div className="flex justify-center pt-8">
                  <p className="text-gray-500 text-body-large leading-relaxed max-w-lg mx-auto flex items-center gap-2">
                    <LockIcon className="w-4 h-4 text-titleColor" /> Your
                    stories are private and securely stored.
                  </p>
                </div>
              </motion.div>
            )}

            {/* Secure Logout Button */}
            {!isCapturing && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="pt-4"
              >
                <button
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="py-3 px-8 rounded-[25px] font-semibold bg-gray-200 text-gray-900 hover:bg-gray-300 transition-all duration-200 flex items-center justify-center gap-2 mx-auto disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <LogOut className="w-4 h-4" />
                  {isLoggingOut ? "Logging out..." : "Secure Logout"}
                </button>
              </motion.div>
            )}

            {/* Privacy Message */}
            {!isCapturing && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.6 }}
                className="flex items-center justify-center gap-2 text-gray-500 text-sm"
              >
                <Lock className="w-4 h-4 text-red-500" />
                Your stories are private and securely stored.
              </motion.div>
            )}
          </>}
          {/* Shared capture overlay */}
          <StoryCapture
            open={captureOpen}
            mode={continueId ? "continue" : "new"}
            continueStoryId={continueId}
            onClose={() => setCaptureOpen(false)}
            onFinished={async () => {
              // refresh list after capture completes
              await refreshStories();
              setCaptureOpen(false);
            }}
          />
        </motion.div>
      </div>
    </div>
  );
}
