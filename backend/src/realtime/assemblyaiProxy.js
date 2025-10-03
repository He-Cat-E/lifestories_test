const WebSocket = require('ws');
const url = require('url');
const jwt = require('jsonwebtoken');
const { chatCompletion, classifyEndOfStory, classifyContinueOrNew, generateTitleAndSynopsis, craftNarrativeFromTranscript } = require('../services/openai');
const { ttsGenerate } = require('../services/elevenlabs');
const Story = require('../models/Story');
const { upsertStoryVector } = require('../services/pinecone');

// Local VAD removed; rely on AssemblyAI Turn/end_of_turn only

function createAssemblyAIProxyServer(server) {
	const wss = new WebSocket.Server({ noServer: true });

	server.on('upgrade', (request, socket, head) => {
		const parsed = url.parse(request.url || '/');
		let pathname = parsed.pathname || '';
		pathname = pathname.replace(/\/+$/, ''); // trim trailing slashes
		const match = pathname.endsWith('/realtime-stt');
		if (!match) {
			try { socket.destroy(); } catch {}
			return;
		}
		console.log('[WS] Upgrade match for', pathname);
		wss.handleUpgrade(request, socket, head, (ws) => {
			wss.emit('connection', ws, request);
		});
	});

	wss.on('connection', async (clientWs, request) => {
		console.log('[WS] Client connected to /realtime-stt');
		let aaiWs;
		let aaiHeartbeat = null;
		let aaiLastPongAt = Date.now();
		let clientHeartbeat = null;
		let clientLastPongAt = Date.now();
		let aaiReconnectTimer = null;
		let aaiBackoffMs = 1000;
		let sessionEnded = false; // set true on finalize or client close to stop reconnects/heartbeats
		let lastIdleLogAt = 0; // throttle idle logs

		function clearAaiHeartbeat() {
			try { if (aaiHeartbeat) clearInterval(aaiHeartbeat); } catch {}
			aaiHeartbeat = null;
		}

		function notifyUpstreamStatus(status) {
			safeSend({ type: 'upstream_status', status });
		}

		function startUpstream() {
			if (sessionEnded) return;
			// Prevent duplicate connects
			if (aaiWs && (aaiWs.readyState === WebSocket.OPEN || aaiWs.readyState === WebSocket.CONNECTING)) return;
			try { if (aaiReconnectTimer) { clearTimeout(aaiReconnectTimer); aaiReconnectTimer = null; } } catch {}
			notifyUpstreamStatus('connecting');
			try {
			const aaiUrl = 'wss://streaming.assemblyai.com/v3/ws?sample_rate=16000&encoding=pcm_s16le&format_turns=false';
			console.log('[WS] Connecting to AssemblyAI v3:', aaiUrl);
			aaiWs = new WebSocket(aaiUrl, {
				headers: { Authorization: process.env.ASSEMBLYAI_API_KEY },
				perMessageDeflate: false
			});
		} catch (e) {
			console.error('[WS] Failed to init AssemblyAI WS:', e.message);
				// schedule reconnect
				if (!sessionEnded) aaiReconnectTimer = setTimeout(startUpstream, aaiBackoffMs);
				aaiBackoffMs = Math.min(aaiBackoffMs * 2, 10000);
			return;
		}

		aaiWs.on('open', () => {
			console.log('[WS] AssemblyAI connected');
			try { clientWs.send(JSON.stringify({ type: 'ready' })); } catch {}
				notifyUpstreamStatus('ready');
				// Upstream heartbeat keepalive (observational only)
				aaiLastPongAt = Date.now();
				clearAaiHeartbeat();
				aaiHeartbeat = setInterval(() => {
					if (sessionEnded) return;
					if (Date.now() - aaiLastPongAt > 180_000) {
						const now = Date.now();
						if (now - lastIdleLogAt > 180_000) {
							console.warn('[WS] AssemblyAI appears idle (>3m), keeping connection open');
							lastIdleLogAt = now;
						}
					}
				}, 20_000);
				// Reset backoff on successful connect
				aaiBackoffMs = 1000;
			});

			aaiWs.on('pong', () => { aaiLastPongAt = Date.now(); });

		aaiWs.on('message', (data, isBinary) => {
			// Upstream sends JSON; ensure we forward as text
			try {
				const text = typeof data === 'string' ? data : data.toString();
					let parsed = null;
					try { parsed = JSON.parse(text); } catch {}
					if (parsed && parsed.type) {
					if (parsed.type === 'PartialTranscript') {
						const transcript = String(parsed.transcript || '').trim();
						if (transcript && transcript.length > 0) {
							currentPartial = transcript;
							lastPartialTime = Date.now();
							consecutiveSilenceCount = 0;
							resetSilenceTimer();
						}
					}
						if (parsed.type === 'FinalTranscript') {
							const t = String(parsed.transcript || '').trim();
							if (t) currentFinals.push(t);
						}
						if (parsed.type === 'Turn') {
							console.log('[WS] Turn received');
							const t = String(parsed.transcript || '').trim();
							if (t) {
								currentPartial = t;
								if (parsed.turn_is_formatted === true) {
									currentFinals.push(t);
									currentPartial = '';
								}
							}
							if (parsed.end_of_turn === true) {
								console.log("---------------------AAI end_of_turn---------------")
								if (t) currentFinals.push(t);
								if (t) fullTranscriptSegments.push(t);
								currentPartial = '';
								beginAssistantIfReady('aai_turn');
								// Attempt to detect and save completed story
								(async () => {
									try {
										if (!connUserId) return;
										const windowText = fullTranscriptSegments.slice(-6).join(' ').trim();
										if (!windowText) return;
										const dec = await classifyEndOfStory(windowText);
										if (dec?.end_of_story === true && (dec.confidence || 0) >= 0.7) {
											const transcript = fullTranscriptSegments.join(' ').trim();
											if (transcript && transcript.length >= 40) {
												const { title, synopsis } = await generateTitleAndSynopsis(transcript);
												const narrative = await craftNarrativeFromTranscript(transcript);
												// DRAFT instead of auto-save
												lastDraft = { transcript, title: title || 'Untitled Story', synopsis: synopsis || '', narrative: narrative || '' };
												safeSend({ type: 'story_draft', draft: { title: lastDraft.title, synopsis: lastDraft.synopsis, narrative: lastDraft.narrative, transcript } });
												stopUpstream();
											}
										}
									} catch {}
								})();
							}
						}
				}
				clientWs.send(text);
			} catch (e) {
				console.error('[WS] Forward message error:', e.message);
			}
		});

		aaiWs.on('error', (err) => {
			console.error('[WS] AssemblyAI error:', err.message);
			try { clientWs.send(JSON.stringify({ type: 'error', error: `aai_error:${err.message}` })); } catch {}
				clearAaiHeartbeat();
				notifyUpstreamStatus('reconnecting');
				try { if (aaiReconnectTimer) clearTimeout(aaiReconnectTimer); } catch {}
				if (!sessionEnded) aaiReconnectTimer = setTimeout(startUpstream, aaiBackoffMs);
				aaiBackoffMs = Math.min(aaiBackoffMs * 2, 10000);
		});

		aaiWs.on('close', (code, reason) => {
			console.warn('[WS] AssemblyAI closed:', code, reason?.toString?.() || '');
				// Do NOT close the client; auto-reconnect instead
				clearAaiHeartbeat();
				notifyUpstreamStatus(sessionEnded ? 'closed' : 'reconnecting');
				try { if (aaiReconnectTimer) clearTimeout(aaiReconnectTimer); } catch {}
				if (!sessionEnded) aaiReconnectTimer = setTimeout(startUpstream, aaiBackoffMs);
				aaiBackoffMs = Math.min(aaiBackoffMs * 2, 10000);
			});
		}

		function stopUpstream() {
			try { if (aaiReconnectTimer) clearTimeout(aaiReconnectTimer); } catch {}
			aaiReconnectTimer = null;
			clearAaiHeartbeat();
			try { if (aaiWs && aaiWs.readyState === WebSocket.OPEN) aaiWs.close(); } catch {}
		}

		// Kick off initial upstream connection
		startUpstream();

		// Per-connection conversational state
		let connUserId = null;
		try {
			const parsed = url.parse(request.url || '', true);
			const token = parsed.query?.token;
			if (token) {
				const decoded = jwt.verify(token, process.env.JWT_SECRET);
				connUserId = decoded?.id || null;
			}
		} catch (e) {
			console.warn('[WS] JWT verification failed:', e?.message || e);
		}
		let currentFinals = [];
		let currentPartial = '';
		let fullTranscriptSegments = [];
		let conversation = [];
		let generationId = 0;
		let generationInFlight = false;
		// Track the last auto-saved story id to optionally continue
		let lastStoryId = null;
		let continuationWindowActive = false;
		// Track explicit continuation session origin
		let continuingFromStoryId = null;
		const defaultVoiceId = process.env.ELEVENLABS_DEFAULT_VOICE_ID;
		const defaultModelId = process.env.ELEVENLABS_DEFAULT_MODEL_ID || 'eleven_v3';
		let lastDraft = null; // pending draft for client review

		function safeSend(obj) {
			try { clientWs.send(JSON.stringify(obj)); } catch {}
		}

		async function runAssistantFlow(userText, localGenId) {
			generationInFlight = true;
			safeSend({ type: 'assistant_phase', phase: 'thinking' });
			
			// Build context-aware system message
			let storyContext = '';
			if (continuingFromStoryId && lastStoryId) {
				try {
					const story = await Story.findById(lastStoryId);
					if (story) {
						storyContext = `\n\nCURRENT STORY CONTEXT: The user is continuing to tell their own personal story titled "${story.title}". This is their own life experience. Previous content: "${(story.content || '').substring(0, 200)}..." Remember: This is the user's own story, always refer to them in first person.`;
					}
				} catch (e) {
					console.warn('[WS] Failed to load story context:', e?.message || e);
				}
			}
			
			// Build conversation summary for better context
			let conversationSummary = '';
			if (conversation.length > 0) {
				const recentTopics = conversation.slice(-6).map(msg => {
					if (msg.role === 'user') {
						// Extract key topics from user messages
						const text = msg.content.toLowerCase();
						if (text.includes('school') || text.includes('education')) return 'education/school';
						if (text.includes('work') || text.includes('job') || text.includes('career')) return 'work/career';
						if (text.includes('family') || text.includes('parent') || text.includes('child')) return 'family';
						if (text.includes('travel') || text.includes('trip') || text.includes('vacation')) return 'travel';
						if (text.includes('friend') || text.includes('relationship')) return 'relationships';
						return 'life experience';
					}
					return null;
				}).filter(Boolean);
				
				if (recentTopics.length > 0) {
					conversationSummary = `\n\nRECENT TOPICS DISCUSSED: ${[...new Set(recentTopics)].join(', ')}`;
				}
			}
			
			const systemMsg = { 
				role: 'system', 
				content: `You are a warm, empathetic interviewer helping someone capture their life story. You have excellent memory of what has been discussed.

				CURRENT SESSION: ${continuingFromStoryId ? 'Continuing an existing story' : 'Starting a new story'}${storyContext}${conversationSummary}

				BEHAVIOR RULES:
				1) REMEMBER what has been discussed - never repeat questions already asked
				2) If user asks a direct question, answer briefly (1-2 sentences) then ask ONE relevant follow-up
				3) Otherwise, ask ONE specific follow-up to deepen the story (who/what/when/where/why/how)
				4) Build on previous responses - reference what they've already shared
				5) Be supportive and encouraging - acknowledge their story is important
				6) Keep responses under 30 words when possible
				7) Never ask generic opening questions if conversation has already started
				8) If user goes quiet, gently encourage them to continue their story
				9) Respond in the same language the user is speaking
				10) Focus on the current topic being discussed - don't jump to unrelated topics
				11) CRITICAL: This is the storyteller's own personal story. ALWAYS refer to their experiences in first person (your story, your experience, what happened to you, your memories). NEVER use third person like "The Narrator", "The storyteller", "The person", "They", "He/She". Always use "you", "your", "yourself" when referring to the storyteller.

				SPECIAL WELCOME FLOW:
				- If this is a NEW story and conversation is empty, and user responds with "Yes" or similar affirmation to "Are you ready to get started?", respond with: "Great. Where would you like to begin—early years, work life, or somewhere in between?"
				- If user chooses "early years", ask about childhood memories
				- If user chooses "work life", ask about career experiences  
				- If user chooses "somewhere in between", ask about a specific life period or event

				CONVERSATION STATE: ${conversation.length > 0 ? 'Story in progress' : 'Beginning new story'}
				CONVERSATION LENGTH: ${conversation.length} exchanges` 
			};
			
			// Increase conversation history to maintain better context
			const history = conversation.slice(-10);
			const messages = [systemMsg, ...history, { role: 'user', content: userText }];
			console.log('messages', messages)
			let assistantText = '';
			try {
				assistantText = await chatCompletion(messages, { temperature: 0.6, max_tokens: 64 });
			} catch (e) {
				if (localGenId !== generationId) return; // aborted
				console.error('[WS] chatCompletion error', e?.message || e);
				generationInFlight = false;
				safeSend({ type: 'assistant_phase', phase: 'listening' });
				// Start silence timer after AI response
				startSilenceTimer();
				return;
			}
			try {
				if (localGenId !== generationId) return;
				const audioBuf = await ttsGenerate({ text: assistantText, voiceId: defaultVoiceId, modelId: defaultModelId });
				if (localGenId !== generationId) return; // aborted
				const b64 = Buffer.from(audioBuf).toString('base64');
				conversation = [...conversation, { role: 'user', content: userText }, { role: 'assistant', content: assistantText }];
				conversationStarted = true; // Mark conversation as started
				safeSend({ type: 'assistant_audio', audio: b64, mime: 'audio/mpeg', text: assistantText });
				safeSend({ type: 'assistant_phase', phase: 'speaking' });
				currentFinals = [];
				// Start silence timer after AI response
				startSilenceTimer();
			} catch (e) {
				if (localGenId !== generationId) return; // aborted
				console.error('[WS] TTS error', e?.message || e);
			}
			generationInFlight = false;
		}

		async function beginAssistantIfReady(reason) {
			const text = (currentFinals.join(' ') + ' ' + (currentPartial || '')).trim();
			if (!text) return;
			
			// Only proceed if we have meaningful content and haven't been too quiet
			const timeSinceLastPartial = Date.now() - lastPartialTime;
			if (timeSinceLastPartial < PARTIAL_DEBOUNCE_MS && reason === 'aai_turn') {
				consecutiveSilenceCount++;
				if (consecutiveSilenceCount < 3) {
					return; // Wait for more substantial input
				}
			}
			
			// Reset silence timer on user speech
			resetSilenceTimer();
			
			// Decide whether to append to lastStory or treat as new turn
			if (continuationWindowActive && lastStoryId) {
				try {
					const dec = await classifyContinueOrNew(text);
					if (dec?.intent === 'continue' && (dec.confidence || 0) >= 0.6) {
						// Append this text to the last saved story content and narrative will be regenerated on explicit finalize/edit later
						try {
							const story = await Story.findById(lastStoryId);
							if (story) {
								const appended = (story.content || '').trim() + (story.content ? ' ' : '') + text;
								story.content = appended;
								story.chatHistory = [...(story.chatHistory || []), { role: 'user', content: text }];
								await story.save();
								try { await upsertStoryVector({ id: story._id, userId: connUserId, title: story.title, content: story.content }); } catch {}
							}
						} catch (e) { console.warn('[WS] Continue append failed:', e?.message || e); }
						// Do not run assistant follow-up to avoid over-talking while user is continuing
						currentFinals = [];
						currentPartial = '';
						// Start silence timer after user continues story
						startSilenceTimer();
						return;
					}
			} catch {}
			}
			// Normal assistant flow
			currentPartial = '';
			const localId = ++generationId;
			console.log('generationId', localId)
			runAssistantFlow(text, localId).catch(() => {});
		}

		// Send an initial ready a moment after connect to avoid race conditions
		setTimeout(() => {
			try { clientWs.send(JSON.stringify({ type: 'ready' })); } catch {}
		}, 50);

		// Silence handling and conversation state management
		let silenceStartTime = null;
		let lastUserActivity = Date.now();
		let conversationStarted = false;
		let silenceTimeout = null;
		let lastPartialTime = Date.now();
		let consecutiveSilenceCount = 0;
		
		const SILENCE_THRESHOLD = 15000; // 15 seconds of silence
		const MAX_SILENCE_BEFORE_PROMPT = 30000; // 30 seconds before gentle prompt
		const PARTIAL_DEBOUNCE_MS = 3000; // 3 seconds before considering silence
		
		function resetSilenceTimer() {
			lastUserActivity = Date.now();
			lastPartialTime = Date.now();
			silenceStartTime = null;
			consecutiveSilenceCount = 0;
			if (silenceTimeout) {
				clearTimeout(silenceTimeout);
				silenceTimeout = null;
			}
		}
		
		function startSilenceTimer() {
			if (silenceStartTime) return; // Already tracking silence
			silenceStartTime = Date.now();
			
			silenceTimeout = setTimeout(async () => {
				if (conversationStarted && conversation.length > 0) {
					// Gentle prompt to continue the story
					const gentlePrompt = "I'm here when you're ready to continue your story. Take your time.";
					try {
						const audioBuf = await ttsGenerate({ text: gentlePrompt, voiceId: defaultVoiceId, modelId: defaultModelId });
						const b64 = Buffer.from(audioBuf).toString('base64');
						safeSend({ type: 'assistant_audio', audio: b64, mime: 'audio/mpeg', text: gentlePrompt });
						safeSend({ type: 'assistant_phase', phase: 'speaking' });
					} catch (e) {
						console.warn('[WS] Failed to send silence prompt:', e?.message || e);
					}
				}
			}, MAX_SILENCE_BEFORE_PROMPT);
		}

		clientWs.on('message', (msg, isBinary) => {
			try {
				if (isBinary) {
					// Reset silence timer on any audio input
					resetSilenceTimer();
					// No local VAD; just forward
					// Forward raw PCM16 binary frames directly
					if (aaiWs && aaiWs.readyState === WebSocket.OPEN) aaiWs.send(msg, { binary: true });
					return;
				}
				// Backward compatibility: JSON {audio: base64}
				const parsed = JSON.parse(msg.toString());
				if (parsed.type === 'audio' && parsed.audio) {
					const buf = Buffer.from(parsed.audio, 'base64');
					if (aaiWs && aaiWs.readyState === WebSocket.OPEN) aaiWs.send(buf, { binary: true });
				} else if (parsed.type === 'continue_story' && parsed.storyId) {
					// Enable continuation mode for a specific story id
					(async () => {
						try {
							if (!connUserId) return;
							const sid = String(parsed.storyId);
							const story = await Story.findOne({ _id: sid, author: connUserId });
							if (!story) return;
							lastStoryId = story._id;
							continuationWindowActive = true;
							continuingFromStoryId = story._id;
							// Preload prior chat history for assistant context (cap to last 10 turns)
							try {
								const prior = Array.isArray(story.chatHistory) ? story.chatHistory : [];
								const sliced = prior.slice(-10);
								conversation = sliced.map((m) => ({ role: (m.role === 'assistant' ? 'assistant' : 'user'), content: String(m.content || '') })).filter((m) => m.content);
							} catch {}
							// Warm prompt to user already handled on client via recap TTS
						} catch {}
					})();
				} else if (parsed.type === 'finalize') {
					// Finalize: save current transcript as story directly (skip review overlay)
					(async () => {
						try {
							if (!connUserId) return;
							const finalsText = currentFinals.join(' ');
							const combined = [
								...fullTranscriptSegments,
								finalsText,
								currentPartial
							].join(' ').replace(/\s+/g, ' ').trim();
							if (!combined || combined.length < 10) { safeSend({ type: 'end_story', story: { id: "", title: "" } }); return; }
							
							if (continuingFromStoryId) {
								// Continue existing story - append new content
								try {
									const existing = await Story.findOne({ _id: continuingFromStoryId, author: connUserId });
									if (existing) {
										const priorContent = String(existing.content || '');
										const full = (priorContent + ' ' + combined).replace(/\s+/g, ' ').trim();
										// Add explicit instruction for first-person conversion
										const fullWithInstruction = `This is the storyteller's own personal story. Convert any third-person references to first-person. Story content: ${full}`;
										const gen = await generateTitleAndSynopsis(fullWithInstruction);
										const narrative = await craftNarrativeFromTranscript(fullWithInstruction);
										
										await Story.updateOne(
											{ _id: continuingFromStoryId, author: connUserId },
											{ 
												$set: { 
													title: gen?.title || existing.title,
													content: full,
													narrative: narrative || existing.narrative,
													summary: gen?.synopsis || existing.summary,
													updatedAt: new Date()
												},
												$push: { chatHistory: { $each: conversation.map(m => ({ role: m.role, content: m.content })) } }
											}
										);
										try { await upsertStoryVector({ id: continuingFromStoryId, userId: connUserId, title: gen?.title || existing.title, content: full }); } catch {}
										safeSend({ type: 'end_story', story: { id: String(continuingFromStoryId), title: gen?.title || existing.title } });
									}
								} catch (e) {
									console.error('[WS] Continue story save failed:', e?.message || e);
									safeSend({ type: 'end_story', story: { id: "", title: "" } });
								}
							} else {
								// Create new story
								// Add explicit instruction for first-person conversion
								const combinedWithInstruction = `This is the storyteller's own personal story. Convert any third-person references to first-person. Story content: ${combined}`;
								const gen = await generateTitleAndSynopsis(combinedWithInstruction);
								const narrative = await craftNarrativeFromTranscript(combinedWithInstruction);
								
								const story = await Story.create({
									author: connUserId,
									title: gen?.title || 'Untitled Story',
									content: combined,
									narrative: narrative || '',
									summary: gen?.synopsis || '',
									chatHistory: conversation.map(m => ({ role: m.role, content: m.content })),
									category: 'other',
									date: new Date(),
									privacy: 'private',
									mood: 'other',
									isPublished: true,
									isArchived: false,
								});
								try { await upsertStoryVector({ id: story._id, userId: connUserId, title: story.title, content: story.content }); } catch {}
								safeSend({ type: 'end_story', story: { id: String(story._id), title: story.title } });
							}
							// Close after save
							sessionEnded = true;
							try { if (clientHeartbeat) clearInterval(clientHeartbeat); } catch {}
							setTimeout(() => { try { clientWs.close(); } catch {} }, 250);
						} catch (e) {
							console.error('[WS] Finalize save failed:', e?.message || e);
							safeSend({ type: 'error', error: 'save_failed' });
						}
					})();
				}
			} catch {}
		});

		clientWs.on('close', () => {
			console.log('[WS] Client disconnected');
			sessionEnded = true;
			stopUpstream();
			try { if (clientHeartbeat) clearInterval(clientHeartbeat); } catch {}
			// Clean up silence timer
			if (silenceTimeout) {
				clearTimeout(silenceTimeout);
				silenceTimeout = null;
			}
		});

		// Downstream heartbeat keepalive (browser replies to ping automatically)
		try { if (clientHeartbeat) clearInterval(clientHeartbeat); } catch {}
		clientLastPongAt = Date.now();
		clientHeartbeat = setInterval(() => {
			// Avoid aggressive termination; browsers might pause pongs on background tabs
			try { if (clientWs && clientWs.readyState === WebSocket.OPEN) {/* no-op */} } catch {}
			if (Date.now() - clientLastPongAt > 300_000) {
				console.warn('[WS] Client appears idle (>5m), keeping connection open');
			}
		}, 30_000);
		clientWs.on('pong', () => { clientLastPongAt = Date.now(); });
	});

	return wss;
}

module.exports = { createAssemblyAIProxyServer }; 