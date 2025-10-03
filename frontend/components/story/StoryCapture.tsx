"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { connectRealtimeSTT, startMicStreaming, STTEvent } from "@/lib/realtime";
import TTSLoading from "@/components/story/TTSLoading";
import TTSTypedText from "@/components/story/TTSTypedText";
import CaptureControls from "@/components/story/CaptureControls";
import { getRandomWelcomePrompt } from "@/config/prompts";

type Props = {
  mode?: "new" | "continue";
  continueStoryId?: string | null;
  open: boolean;
  onClose?: () => void;
  onFinished?: (storyId?: string) => void;
};

export default function StoryCapture({ mode = "new", continueStoryId = null, open, onClose, onFinished }: Props) {
  const [isTTSLoading, setIsTTSLoading] = useState(false);
  const [isTTSPlaying, setIsTTSPlaying] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>("idle");
  const [ttsText, setTtsText] = useState("");
  const [displayedText, setDisplayedText] = useState("");
  const [ending, setEnding] = useState(false);
  const [listeningSeconds, setListeningSeconds] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const cleanupRef = useRef<null | { stop: () => void; setMicMuted: (muted: boolean) => void }>(null);
  const listeningTimerRef = useRef<number | null>(null);
  const listeningStartRef = useRef<number | null>(null);
  const pendingAudioUrlRef = useRef<string | null>(null);
  const endRequestedRef = useRef(false);
  const textAnimationRafRef = useRef<number | null>(null);
  const lastPartialTimeRef = useRef<number>(0);
  const phaseTimeoutRef = useRef<number | null>(null);
  const { toast } = useToast();

  const defaultVoiceId = process.env.NEXT_PUBLIC_ELEVENLABS_DEFAULT_VOICE_ID || 'RILOU7YmBhvwJGDGjNmP';
  const defaultModelId = process.env.NEXT_PUBLIC_ELEVENLABS_DEFAULT_MODEL_ID || 'eleven_v3';

  // Debounced phase management to prevent rapid switching
  const setPhaseDebounced = (newPhase: 'idle' | 'listening' | 'thinking' | 'speaking', delay: number = 0) => {
    if (phaseTimeoutRef.current) {
      clearTimeout(phaseTimeoutRef.current);
    }
    
    if (delay > 0) {
      phaseTimeoutRef.current = window.setTimeout(() => {
        setPhase(newPhase);
        phaseTimeoutRef.current = null;
      }, delay);
    } else {
      setPhase(newPhase);
    }
  };

  useEffect(() => {
    if (!open) return;
    // Start flow depending on mode
    if (mode === 'continue' && continueStoryId) {
      void speakRecapThenStart(continueStoryId);
    } else {
      void playWelcomeThenStartSTT();
    }
    return () => {
      // cleanup on close/unmount
      try { cleanupRef.current?.stop() } catch {}
      cleanupRef.current = null;
      if (audioRef.current) {
        try { audioRef.current.pause() } catch {}
        try { if (audioRef.current.parentNode) audioRef.current.parentNode.removeChild(audioRef.current) } catch {}
        audioRef.current = null;
      }
      if (phaseTimeoutRef.current) {
        clearTimeout(phaseTimeoutRef.current);
        phaseTimeoutRef.current = null;
      }
      setDisplayedText("");
      setPhase('idle');
    };
  }, [open]);

  // Manage listening seconds counter
  useEffect(() => {
    const shouldRun = open && phase === 'listening' && !isMicMuted;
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
        try { clearInterval(listeningTimerRef.current) } catch {}
        listeningTimerRef.current = null;
      }
      setListeningSeconds(0);
      listeningStartRef.current = null;
    }
    return () => {
      if (listeningTimerRef.current != null) {
        try { clearInterval(listeningTimerRef.current) } catch {}
        listeningTimerRef.current = null;
      }
    }
  }, [open, phase, isMicMuted]);

  // Handle mute state changes
  useEffect(() => {
    if (isMicMuted) {
      // Clear any pending phase changes when muted
      if (phaseTimeoutRef.current) {
        clearTimeout(phaseTimeoutRef.current);
        phaseTimeoutRef.current = null;
      }
      // Reset to idle state when muted
      setPhase('idle');
    }
  }, [isMicMuted]);

  const resolveWsUrl = () => {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || '';
    const token = api.getAuthToken?.() || null;
    if (apiBase) {
      try {
        const url = new URL(apiBase);
        url.protocol = url.protocol.replace('http', 'ws');
        const base = url.toString().replace(/\/?api\/?$/, '');
        const q = token ? `?token=${encodeURIComponent(token)}` : '';
        return `${base}/realtime-stt${q}`;
      } catch {}
    }
    const origin = window.location.origin.replace('http', 'ws');
    const q = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${origin}/realtime-stt${q}`;
  }

  const tryUnmuteWithFade = (fadeMs: number = 400) => {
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
    } catch {}
  };

  const startTextAnimationSynced = (audio: HTMLAudioElement, text: string) => {
    const sanitized = String(text ?? "").replace(/\s+/g, " ").trim();
    const words = sanitized.split(" ").filter((w) => !!w && w.toLowerCase() !== "undefined");
    if (words.length === 0) {
      setDisplayedText("");
      return;
    }
    const estimatedDuration = Math.max(3, words.length * 0.35);
    const step = () => {
      const dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0) ? audio.duration : estimatedDuration;
      const progress = dur > 0 ? Math.min(1, (audio.currentTime || 0) / dur) : 0;
      const target = Math.max(1, Math.ceil(progress * words.length));
      setDisplayedText(words.slice(0, target).join(" "));
      if (!audio.ended && target < words.length) {
        textAnimationRafRef.current = requestAnimationFrame(step);
      } else {
        setDisplayedText(words.join(" "));
        textAnimationRafRef.current = null;
      }
    };
    setDisplayedText(words[0]);
    if (textAnimationRafRef.current) cancelAnimationFrame(textAnimationRafRef.current);
    textAnimationRafRef.current = requestAnimationFrame(step);
  };

  const stopTextAnimation = () => {
    if (textAnimationRafRef.current) {
      cancelAnimationFrame(textAnimationRafRef.current);
      textAnimationRafRef.current = null;
    }
  };

  const playAudioFromBlob = async (blob: Blob, text: string) => {
    try {
      let audio = audioRef.current;
      if (!audio) {
        audio = document.createElement('audio');
        audioRef.current = audio as HTMLAudioElement;
        audio.style.display = 'none';
        document.body.appendChild(audio);
      }
      if (pendingAudioUrlRef.current) {
        try { URL.revokeObjectURL(pendingAudioUrlRef.current) } catch {}
        pendingAudioUrlRef.current = null;
      }
      const url = URL.createObjectURL(blob);
      pendingAudioUrlRef.current = url;
      audio.setAttribute('playsinline', '');
      audio.muted = false;
      audio.src = url;
      audio.preload = 'auto';
      audio.onplay = () => {
        setIsTTSPlaying(true);
        setIsTTSLoading(false);
        setPhase('speaking');
        startTextAnimationSynced(audio!, text);
      };
      audio.onended = () => {
        setIsTTSPlaying(false);
        stopTextAnimation();
        setPhase('listening');
      };
      audio.onerror = () => {
        setIsTTSPlaying(false);
        setIsTTSLoading(false);
        stopTextAnimation();
        setPhase('listening');
      };
      await audio.play().catch(() => {
        setIsTTSLoading(false);
        setPhase('listening');
      });
    } catch {}
  };

  const speakRecapThenStart = async (storyId: string) => {
    try {
      setIsTTSLoading(true);
      // Fetch story details
      const res = await api.getStory(storyId);
      const s = res?.data?.story || {};
      const title = String(s.title || '');
      const summary = String(s.summary || '');
      const narrative = String(s.narrative || '');
      const content = String(s.content || '');
      const base = (summary || narrative || content || '').replace(/\s+/g, ' ').trim();
      const sentences = base.split(/(?<=[.!?])\s+/).filter(Boolean);
      let snippet = sentences.slice(0, 2).join(' ').trim();
      if (snippet.length > 220) {
        snippet = (snippet.slice(0, 217).replace(/[,;:\s]+$/,'')).trim() + '…';
      }
      // Convert first person to second person for the recap
      const snippetInSecondPerson = snippet
        .replace(/\bI\b/g, 'you')
        .replace(/\bmy\b/g, 'your')
        .replace(/\bme\b/g, 'you')
        .replace(/\bmyself\b/g, 'yourself')
        .replace(/\bmine\b/g, 'yours');
      
      const recap = snippet
        ? `Let's continue. So far: ${snippetInSecondPerson} What would you like to add or update next?`
        : `Let's continue. What would you like to add or update next?`;
      setTtsText(recap);
      const audioBuffer = await api.aiTTS(recap, defaultVoiceId, defaultModelId);
      const blob = new Blob([audioBuffer], { type: 'audio/mpeg' });
      await playAudioFromBlob(blob, recap);
    } catch (e) {
      // ignore recap failures; proceed
    } finally {
      await startRealtime(continueStoryId || undefined);
    }
  };

  const playWelcomeThenStartSTT = async () => {
    const welcomeText = getRandomWelcomePrompt();
    try {
      setIsTTSLoading(true);
      setTtsText(welcomeText);
      const audioBuffer = await api.aiTTS(welcomeText, defaultVoiceId, defaultModelId);
      const blob = new Blob([audioBuffer], { type: 'audio/mpeg' });
      await playAudioFromBlob(blob, welcomeText);
    } catch (e) {
      // proceed anyway
    } finally {
      await startRealtime();
    }
  };

  const endConversation = () => {
    if (ending) return;
    setEnding(true);
    endRequestedRef.current = true;
    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'finalize' }));
      }
    } catch {}
  };

  const startRealtime = async (continueId?: string) => {
    try {
      const wsUrl = resolveWsUrl();
      const ws = await (async () => {
        const inner = await connectRealtimeSTT({ wsUrl });
        let gotReady = false;
        const onMsg = (evt: MessageEvent) => { try { const m = JSON.parse(evt.data); if (m.type === 'ready') gotReady = true } catch {} };
        inner.addEventListener('message', onMsg);
        await new Promise<void>((resolve, reject) => setTimeout(() => (gotReady ? resolve() : reject(new Error('no_ready'))), 400));
        inner.removeEventListener('message', onMsg);
        return inner;
      })();
      wsRef.current = ws;

      // If continuing a story, notify backend immediately
      if (continueId) {
        try { ws.send(JSON.stringify({ type: 'continue_story', storyId: continueId })); } catch {}
      }

      const cleanup = await startMicStreaming(ws, (e: STTEvent) => {
        // Don't process audio events when microphone is muted
        if (isMicMuted) {
          return;
        }
        
        if (e.type === 'partial') {
          // Ignore partials while AI is speaking to avoid status flicker
          if (isTTSPlaying || phase === 'speaking') {
            return;
          }
          if (e.text && e.text.trim().length > 0) {
            lastPartialTimeRef.current = Date.now();
            // Only set listening if we're not already in thinking phase
            if (phase !== 'thinking') {
              setPhaseDebounced('listening', 0);
            }
          }
        }
        if (e.type === 'vad_end_of_utterance' || e.type === 'end_of_turn') {
          // Add a delay before switching to thinking to prevent rapid switching
          setPhaseDebounced('thinking', 1500);
        }
        if (e.type === 'assistant_phase') {
          // Clear any pending phase changes when assistant takes control
          if (phaseTimeoutRef.current) {
            clearTimeout(phaseTimeoutRef.current);
            phaseTimeoutRef.current = null;
          }
          setPhase(e.phase);
        }
        if (e.type === 'assistant_text') {
          setTtsText(e.text);
          setDisplayedText("");
        }
        if (e.type === 'assistant_audio') {
          setTtsText(e.text);
          try {
            const blob = new Blob([e.audio], { type: e.mime || 'audio/mpeg' });
            void playAudioFromBlob(blob, e.text || ttsText);
          } catch {}
        }
        if (e.type === 'assistant_cancel') {
          if (audioRef.current && !audioRef.current.paused) { try { audioRef.current.pause() } catch {} }
          setIsTTSPlaying(false);
          setIsTTSLoading(false);
          stopTextAnimation();
          setPhaseDebounced('listening', 500);
        }
        if (e.type === 'end_story') {
          try { cleanupRef.current?.stop() } catch {}
          cleanupRef.current = null;
          setIsTTSPlaying(false);
          setIsTTSLoading(false);
          setDisplayedText("");
          stopTextAnimation();
          setPhase('idle');
          setEnding(false);
          if (onFinished) onFinished(e.story?.id);
          if (onClose) onClose();
        }
        if (e.type === 'error') toast({ title: 'Recording finished', description: "Recording finished" });
      });
      cleanupRef.current = cleanup;
      try { cleanupRef.current.setMicMuted(isMicMuted) } catch {}
      // setPhase('listening');
    } catch (err) {
      console.error(err);
      toast({ title: 'Recording finished', description: "Recording finished" });
    }
  };

  if (!open) return null;

  return (
    <div className="inset-0 z-50 bg-white/95 backdrop-blur-sm overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
          <div className="flex items-center justify-center">
            <Mic size={100} className="text-titleColor animate-pulse" />
          </div>

          {isTTSLoading && (<TTSLoading />)}
          {displayedText && (<TTSTypedText text={displayedText} />)}

          <div className="text-center text-gray-500 text-sm text-titleColor py-6 flex items-center justify-center gap-2">
            {!isMicMuted ? (
              <>
                <Mic className="w-5 h-5 animate-pulse text-titleColor" />
                {phase === 'listening' && (
                  <span className="font-bold text-green-600">Listening • {listeningSeconds}s</span>
                )}
                {phase === 'thinking' && (<span className="font-bold">Thinking — I'll respond shortly</span>)}
                {phase === 'speaking' && (<span className="font-bold">Speaking...</span>)}
                {phase === 'idle' && (<span className="font-bold">Start talking</span>)}
              </>
            ) : (
              <>
                <MicOff className="w-5 h-5 text-gray-500" />
                <span className="font-bold text-gray-600">Microphone muted</span>
              </>
            )}
          </div>

          <CaptureControls
            isMicMuted={isMicMuted}
            onToggleMic={() => {
              const next = !isMicMuted;
              setIsMicMuted(next);
              if (cleanupRef.current) {
                try { cleanupRef.current.setMicMuted(next) } catch {}
              }
              
              // Clear any pending phase changes when muting
              if (phaseTimeoutRef.current) {
                clearTimeout(phaseTimeoutRef.current);
                phaseTimeoutRef.current = null;
              }
              
              // Reset phase when muting to prevent stuck states
              if (next) {
                setPhase('idle');
              }
            }}
            onEnd={endConversation}
            ending={ending}
          />

        </motion.div>
      </div>
    </div>
  );
}


