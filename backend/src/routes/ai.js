const express = require('express');
const router = express.Router();
const { chatCompletion, generateTitleAndSynopsis } = require('../services/openai');
const { ttsGenerate } = require('../services/elevenlabs');
const { upsertStoryVector, querySimilar } = require('../services/pinecone');
const { protect } = require('../middleware/auth');
const Story = require('../models/Story');

router.post('/chat', protect, async (req, res, next) => {
	try {
		const { messages, options } = req.body;
		const content = await chatCompletion(messages, options);
		res.json({ success: true, message: 'ok', data: { content } });
	} catch (e) { next(e); }
});

router.post('/title-synopsis', protect, async (req, res, next) => {
	try {
		const { text } = req.body;
		const data = await generateTitleAndSynopsis(text);
		res.json({ success: true, message: 'ok', data });
	} catch (e) { next(e); }
});

router.post('/tts', protect, async (req, res, next) => {
	try {
		const { text, voiceId, modelId } = req.body;
		
		// Validate required fields
		if (!text || typeof text !== 'string' || text.trim().length === 0) {
			return res.status(400).json({ 
				success: false, 
				message: 'Text is required and must be a non-empty string' 
			});
		}
		
		// Check if ElevenLabs API key is configured
		if (!process.env.ELEVENLABS_API_KEY) {
			console.error('ELEVENLABS_API_KEY is not configured');
			return res.status(500).json({ 
				success: false, 
				message: 'TTS service is not properly configured' 
			});
		}
		
		console.log('TTS request:', { 
			textLength: text.length, 
			voiceId: voiceId || 'default',
			modelId: modelId || 'default',
			userId: req.user._id 
		});
		
		const audio = await ttsGenerate({ text, voiceId, modelId });
		res.setHeader('Content-Type', 'audio/mpeg');
		// Cache small welcome prompts on client/CDN; users' personalized text remains short-lived
		// 1 hour public cache is safe for identical inputs due to auth on route; downstream caches likely private
		res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=300');
		res.send(audio);
	} catch (e) { 
		console.error('TTS error:', e);
		next(e); 
	}
});

router.post('/vectors/upsert', async (req, res, next) => {
	try {
		const { id, userId, title, content, metadata } = req.body;
		await upsertStoryVector({ id, userId, title, content, metadata });
		res.json({ success: true, message: 'upserted' });
	} catch (e) { next(e); }
});

router.post('/vectors/query', async (req, res, next) => {
	try {
		const { userId, text, topK } = req.body;
		const matches = await querySimilar({ userId, text, topK });
		res.json({ success: true, message: 'ok', data: { matches } });
	} catch (e) { next(e); }
});

router.post('/finalize-story', protect, async (req, res, next) => {
	try {
		const { transcript, date, category = 'other', privacy = 'private', mood = 'other' } = req.body;
		if (!transcript || typeof transcript !== 'string' || transcript.trim().length < 1) {
			return res.status(400).json({ success: false, message: 'Transcript required' });
		}
		const { title, synopsis } = await generateTitleAndSynopsis(transcript);
		const story = await Story.create({
			author: req.user._id,
			title: title || 'Untitled Story',
			content: transcript,
			summary: synopsis || '',
			category,
			tags: [],
			date: date ? new Date(date) : new Date(),
			privacy,
			mood,
			isPublished: true,
			isArchived: false,
		});
		await upsertStoryVector({ id: story._id, userId: req.user._id, title: story.title, content: story.content });
		res.status(201).json({ success: true, message: 'story_created', data: { story } });
	} catch (e) { next(e); }
});

module.exports = router; 