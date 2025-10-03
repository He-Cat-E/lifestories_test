export type STTEvent =
  | { type: 'ready' }
  | { type: 'vad_end_of_utterance' }
  | { type: 'end_of_turn' }
  | { type: 'partial'; text: string }
  | { type: 'final'; text: string }
  | { type: 'assistant_phase'; phase: 'thinking' | 'speaking' | 'listening' }
  | { type: 'assistant_text'; text: string }
  | { type: 'assistant_audio'; audio: ArrayBuffer; mime: string, text: string }
  | { type: 'assistant_cancel' }
  | { type: 'story_saved'; story: { id: string; title: string } }
  | { type: 'end_story'; story: { id: string; title: string } }
  | { type: 'story_draft'; draft: { title: string; synopsis: string; narrative: string; transcript: string } }
  | { type: 'error'; error: string };

export async function connectRealtimeSTT({ wsUrl }: { wsUrl: string }) {
  const ws = new WebSocket(wsUrl);
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error('WebSocket connection failed'));
  });
  return ws;
}

export async function startMicStreaming(ws: WebSocket, onEvent: (e: STTEvent) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1
    } as any
  });
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ latencyHint: 'interactive' } as any);
  try { await audioCtx.resume(); } catch {}
  const source = audioCtx.createMediaStreamSource(stream);
  // Use a smaller buffer for lower latency processing
  const processor = audioCtx.createScriptProcessor(512, 1, 1);
  source.connect(processor);
  processor.connect(audioCtx.destination);

  const sourceSampleRate = audioCtx.sampleRate; // often 48000 on browsers

  let stopped = false;
  let isMuted = false; // Track mute state
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try { clearInterval(sendTimer); } catch {}
    try { processor.disconnect(); } catch {}
    try { source.disconnect(); } catch {}
    try { stream.getTracks().forEach((t) => t.stop()); } catch {}
    try { if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close(); } catch {}
  };

  // Mic mute/unmute via track.enabled
  const micTrack = stream.getTracks()[0];
  const setMicMuted = (muted: boolean) => {
    isMuted = muted;
    try { micTrack.enabled = !muted; } catch {}
    
    // Clear pending audio data when muting to prevent delayed transmission
    if (muted) {
      pending.length = 0;
    }
  };

  let lastPartial = '';
  let lastFinal = '';

  ws.onmessage = (evt) => {
    try {
      const msg = JSON.parse(evt.data);
      if (msg.type === 'error') onEvent({ type: 'error', error: msg.error });
      if (msg.type === 'ready') onEvent({ type: 'ready' });
      if (msg.type === 'vad_end_of_utterance') onEvent({ type: 'vad_end_of_utterance' });
      if (msg.type === 'assistant_phase' && (msg.phase === 'thinking' || msg.phase === 'speaking' || msg.phase === 'listening')) {
        onEvent({ type: 'assistant_phase', phase: msg.phase });
        return;
      }
      if (msg.type === 'assistant_text' && typeof msg.text === 'string') {
        onEvent({ type: 'assistant_text', text: msg.text });
        return;
      }
      if (msg.type === 'assistant_audio' && typeof msg.audio === 'string') {
        const buffer = base64ToArrayBuffer(msg.audio);
        onEvent({ type: 'assistant_audio', audio: buffer, mime: msg.mime || 'audio/mpeg', text: msg.text });
        return;
      }
      if (msg.type === 'assistant_cancel') {
        onEvent({ type: 'assistant_cancel' });
        return;
      }
      if (msg.type === 'story_saved' && msg.story) {
        onEvent({ type: 'story_saved', story: { id: String(msg.story.id || msg.story._id || ''), title: String(msg.story.title || '') } });
        return;
      }
      if (msg.type === 'end_story' && msg.story) {
        onEvent({ type: 'end_story', story: { id: String(msg.story.id || msg.story._id || ''), title: String(msg.story.title || '') } });
        return;
      }
      if (msg.type === 'story_draft' && msg.draft) {
        const d = msg.draft || {};
        onEvent({ type: 'story_draft', draft: { title: String(d.title || ''), synopsis: String(d.synopsis || ''), narrative: String(d.narrative || ''), transcript: String(d.transcript || '') } });
        return;
      }

      // AssemblyAI v3 message types
      if (msg.type === 'PartialTranscript') {
        const text = (msg.transcript || '').trim();
        if (text && text !== lastPartial) {
          lastPartial = text;
          onEvent({ type: 'partial', text });
        }
        return;
      }
      if (msg.type === 'FinalTranscript') {
        const text = (msg.transcript || '').trim();
        if (text && text !== lastFinal) {
          lastFinal = text;
          onEvent({ type: 'final', text });
        }
        return;
      }

      if (msg.type === 'Turn') {
        const text = (msg.transcript || '').trim();
        if (!text) return;
        // Prefer formatted finals; suppress unformatted end_of_turn
        if (msg.turn_is_formatted === true) {
          if (text !== lastFinal) {
            lastFinal = text;
            onEvent({ type: 'final', text });
          }
          return;
        }
        if (msg.end_of_turn === true) {
          onEvent({ type: 'end_of_turn' });
          return;
        }
        if (text !== lastPartial) {
          lastPartial = text;
          onEvent({ type: 'partial', text });
        }
        return;
      }

      // Legacy keys (v2)
      if (msg.message_type === 'partial_transcript') {
        const text = (msg.text || '').trim();
        if (text && text !== lastPartial) {
          lastPartial = text;
          onEvent({ type: 'partial', text });
        }
      }
      if (msg.message_type === 'final_transcript') {
        const text = (msg.text || '').trim();
        if (text && text !== lastFinal) {
          lastFinal = text;
          onEvent({ type: 'final', text });
        }
      }
    } catch {
      // non-JSON; ignore
    }
  };

  ws.onclose = () => {
    onEvent({ type: 'error', error: 'ws_closed' });
    stop();
  };
  ws.onerror = () => {
    onEvent({ type: 'error', error: 'ws_error' });
    stop();
  };

  // 50 ms sender @16k for lower latency
  const TARGET_SAMPLES = 800; // 50 ms at 16 kHz
  const pending: number[] = [];
  let lastSendAt = performance.now();

  processor.onaudioprocess = (e) => {
    if (stopped) return;
    
    // Skip audio processing if muted
    if (isMuted) return;
    
    const input = e.inputBuffer.getChannelData(0);
    const downsampled = downsampleTo16k(input, sourceSampleRate);

    for (let i = 0; i < downsampled.length; i++) pending.push(downsampled[i]);

    // Flush immediately when we have >= 50ms ready to reduce jitter
    while (pending.length >= TARGET_SAMPLES) {
      const frame = pending.splice(0, TARGET_SAMPLES);
      const pcm16 = floatTo16BitPCM(new Float32Array(frame));
      try { if (ws.readyState === WebSocket.OPEN) ws.send(pcm16.buffer); } catch {}
      lastSendAt = performance.now();
    }
  };

  const sendTimer = setInterval(() => {
    if (stopped) return;
    if (ws.readyState !== WebSocket.OPEN) return;
    
    // Skip sending audio data if muted
    if (isMuted) return;

    const now = performance.now();
    if (now - lastSendAt >= 55) {
      // Prepare exact 800-sample chunk, padding with zeros if needed
      const chunk: number[] = [];
      while (chunk.length < TARGET_SAMPLES && pending.length > 0) {
        chunk.push(pending.shift() as number);
      }
      if (chunk.length === 0) {
        // No data yet, send silence keepalive
        chunk.length = TARGET_SAMPLES;
        chunk.fill(0);
      } else if (chunk.length < TARGET_SAMPLES) {
        const pad = TARGET_SAMPLES - chunk.length;
        for (let i = 0; i < pad; i++) chunk.push(0);
      }

      const pcm16 = floatTo16BitPCM(new Float32Array(chunk));
      try { ws.send(pcm16.buffer); } catch {}
      lastSendAt = now;
    }
  }, 50);

  // Resume AudioContext promptly when the tab becomes visible
  try {
    const onVis = async () => {
      if (document.visibilityState === 'visible' && audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch {}
      }
    };
    document.addEventListener('visibilitychange', onVis);
  } catch {}

  return { stop, setMicMuted };
}

function isSpeech(chunk: Float32Array) {
  // Deprecated: local VAD removed; keep placeholder for compatibility
  return false;
}

function base64ToArrayBuffer(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

function downsampleTo16k(buffer: Float32Array, sourceRate: number) {
  const targetRate = 16000;
  if (sourceRate === targetRate) return buffer;
  const ratio = sourceRate / targetRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function floatTo16BitPCM(float32: Float32Array) {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  let offset = 0;
  for (let i = 0; i < float32.length; i++, offset += 2) {
    let s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Int16Array(buffer);
} 