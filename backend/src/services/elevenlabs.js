const axios = require('axios');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

const ELEVEN_API = 'https://api.elevenlabs.io/v1/text-to-speech';
const FORCE_DEFAULTS = process.env.ELEVENLABS_FORCE_DEFAULTS === 'true';

// Keep-alive HTTP agents to reduce TLS/socket setup latency
const keepAliveHttpAgent = new http.Agent({ keepAlive: true, keepAliveMsecs: 60_000, maxSockets: 64 });
const keepAliveHttpsAgent = new https.Agent({ keepAlive: true, keepAliveMsecs: 60_000, maxSockets: 64 });

// Axios client with keep-alive and sensible defaults
const axiosClient = axios.create({
	httpAgent: keepAliveHttpAgent,
	httpsAgent: keepAliveHttpsAgent,
	responseType: 'arraybuffer',
	timeout: 20_000,
	validateStatus: () => true,
});

// Lightweight in-memory LRU+TTL cache for TTS audio buffers
const TTS_CACHE_MAX = parseInt(process.env.TTS_CACHE_MAX || '50', 10);
const TTS_CACHE_TTL_MS = parseInt(process.env.TTS_CACHE_TTL_MS || String(6 * 60 * 60 * 1000), 10); // 6h default
const ttsCache = new Map(); // key -> { buffer: Buffer, storedAt: number }

function makeCacheKey({ text, voiceId, modelId, voiceSettings }) {
	const payload = JSON.stringify({ text, voiceId, modelId, voiceSettings });
	return crypto.createHash('sha1').update(payload).digest('hex');
}

function getFromCache(key) {
	const entry = ttsCache.get(key);
	if (!entry) return null;
	if (Date.now() - entry.storedAt > TTS_CACHE_TTL_MS) {
		ttsCache.delete(key);
		return null;
	}
	return entry.buffer;
}

function setCache(key, buffer) {
	ttsCache.set(key, { buffer, storedAt: Date.now() });
	if (ttsCache.size > TTS_CACHE_MAX) {
		const firstKey = ttsCache.keys().next().value;
		if (firstKey) ttsCache.delete(firstKey);
	}
}

async function ttsGenerate({ text, voiceId = process.env.ELEVENLABS_DEFAULT_VOICE_ID, modelId = (process.env.ELEVENLABS_DEFAULT_MODEL_ID || 'eleven_v3'), voiceSettings }) {
	// Validate inputs
	if (!text || typeof text !== 'string' || text.trim().length === 0) {
		throw new Error('Text is required and must be a non-empty string');
	}
	
	if (!process.env.ELEVENLABS_API_KEY) {
		throw new Error('ELEVENLABS_API_KEY is not configured');
	}
	
	const defaultModel = (process.env.ELEVENLABS_DEFAULT_MODEL_ID || 'eleven_v3');
	let effectiveVoiceId = voiceId || process.env.ELEVENLABS_DEFAULT_VOICE_ID;
	let effectiveModelId = modelId || defaultModel;
	if (FORCE_DEFAULTS) {
		effectiveVoiceId = process.env.ELEVENLABS_DEFAULT_VOICE_ID;
		effectiveModelId = defaultModel;
	}

	if (!effectiveVoiceId) {
		throw new Error('Voice ID is required. Please set ELEVENLABS_DEFAULT_VOICE_ID or provide voiceId parameter');
	}
	
	const url = `${ELEVEN_API}/${effectiveVoiceId}`;

	// Cache check (helps a lot for the welcome prompt)
	const cacheKey = makeCacheKey({ text, voiceId: effectiveVoiceId, modelId: effectiveModelId, voiceSettings });
	const cached = getFromCache(cacheKey);
	if (cached) {
		return cached;
	}

	// Helper to perform the request with optional overrides
	const doRequest = async (override = {}) => {
		const effectiveModel = FORCE_DEFAULTS
			? effectiveModelId
			: (override.model_id !== undefined ? override.model_id : effectiveModelId);
		// Normalize stability for v3 models to allowed discrete values [0.0, 0.5, 1.0]
		const requestedStability = (
			(voiceSettings && typeof voiceSettings.stability === 'number')
				? voiceSettings.stability
				: (process.env.ELEVENLABS_STABILITY ? parseFloat(process.env.ELEVENLABS_STABILITY) : 0.5)
		);
		const allowedStabilities = [0.0, 0.5, 1.0];
		const normalizedStability = allowedStabilities.reduce((prev, curr) => (
			Math.abs(curr - requestedStability) < Math.abs(prev - requestedStability) ? curr : prev
		), allowedStabilities[1]);

		try {
			console.log('TTS request:', { textLength: text.length, voiceId: effectiveVoiceId, modelId: effectiveModel, stability: normalizedStability });
		} catch {}

		const payload = {
			text,
			model_id: effectiveModel,
			voice_settings: effectiveModel.includes('eleven_v3')
				? { stability: normalizedStability }
				: (voiceSettings || {
						stability: requestedStability,
						similarity_boost: parseFloat(process.env.ELEVENLABS_SIMILARITY || '0.9'),
						...(process.env.ELEVENLABS_STYLE ? { style: parseFloat(process.env.ELEVENLABS_STYLE) } : {}),
						...(process.env.ELEVENLABS_SPEAKER_BOOST ? { use_speaker_boost: process.env.ELEVENLABS_SPEAKER_BOOST === 'true' } : {})
				})
		};
		const perRequestTimeout = parseInt(process.env.ELEVENLABS_TIMEOUT_MS || '30000', 10);
		const resp = await axiosClient.post(url, payload, {
			headers: {
				'xi-api-key': process.env.ELEVENLABS_API_KEY,
				'Accept': 'audio/mpeg',
				'Content-Type': 'application/json'
			},
			// lower TCP/TLS overhead further
			maxRedirects: 0,
			timeout: perRequestTimeout,
		});
		return resp;
	};

	// Try with simple retry for transient failures/timeouts
	const maxAttempts = parseInt(process.env.TTS_RETRY_ATTEMPTS || '2', 10);
	const baseDelayMs = parseInt(process.env.TTS_RETRY_BASE_DELAY_MS || '350', 10);
	let attempt = 0;
	let lastError = null;
	let resp;
	while (attempt <= maxAttempts) {
		try {
			const start = Date.now();
			resp = await doRequest();
			const dur = Date.now() - start;
			try { console.log('TTS response:', { status: resp.status, durationMs: dur }); } catch {}
			break;
		} catch (err) {
			lastError = err;
			const msg = (err && err.message) ? String(err.message) : '';
			const isTimeout = msg.includes('timeout') || (err && err.code === 'ECONNABORTED');
			if (isTimeout && attempt < maxAttempts) {
				const delay = baseDelayMs * Math.pow(2, attempt);
				try { await new Promise((r) => setTimeout(r, delay)); } catch {}
				attempt += 1;
				continue;
			}
			break;
		}
	}

	if (!resp) {
		throw lastError || new Error('ElevenLabs TTS failed: no response');
	}
	if (resp.status === 200) {
		const buf = Buffer.from(resp.data);
		setCache(cacheKey, buf);
		return buf;
	}

	// If forbidden, do not change model/voice automatically; surface a clear error
	if (resp.status === 403) {
		throw new Error('Forbidden: Verify ELEVENLABS_API_KEY permission/credits and that the configured voice/model are accessible. No fallback performed to keep voice consistent.');
	}

	// Decode error body if possible
	const contentType = resp.headers?.['content-type'] || '';
	let errorBody = null;
	try {
		if (resp.data && resp.data.byteLength) {
			const asText = Buffer.from(resp.data).toString('utf8');
			try { errorBody = JSON.parse(asText); } catch { errorBody = asText; }
		}
	} catch {}

	console.error('ElevenLabs TTS error final:', {
		status: resp.status,
		statusText: resp.statusText,
		contentType,
		body: errorBody,
	});

	if (resp.status === 401) {
		throw new Error('ElevenLabs API key is invalid or expired');
	} else if (resp.status === 403) {
		throw new Error('Forbidden: API key lacks permission or the voice is not accessible. Verify ELEVENLABS_API_KEY, subscription/credits, and ELEVENLABS_DEFAULT_VOICE_ID ownership/visibility.');
	} else if (resp.status === 404) {
		throw new Error(`Voice ID '${effectiveVoiceId}' not found`);
	} else if (resp.status === 422) {
		throw new Error('Invalid text or voice settings');
	} else if (resp.status >= 500) {
		throw new Error('ElevenLabs service is temporarily unavailable');
	} else {
		throw new Error(`ElevenLabs TTS failed: ${resp.status} ${resp.statusText}`);
	}
}

function approximateWordTimings(text, durationSec) {
	const words = text.split(/\s+/).filter(Boolean);
	const perWord = durationSec / Math.max(1, words.length);
	let t = 0;
	return words.map((w) => ({ word: w, start: (t += perWord) - perWord, end: t }));
}

module.exports = { ttsGenerate, approximateWordTimings }; 