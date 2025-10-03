const { Pinecone } = require('@pinecone-database/pinecone');
const OpenAI = require('openai');

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function embed(text) {
	const res = await openai.embeddings.create({
		model: 'text-embedding-3-small',
		input: text,
	});
	return res.data[0].embedding;
}

function getIndex() {
	return pinecone.Index(process.env.PINECONE_INDEX_NAME);
}

async function upsertStoryVector({ id, userId, title, content, metadata = {} }) {
	const index = getIndex();
	const vector = await embed(`${title}\n\n${content}`);
	await index.upsert([
		{
			id: String(id),
			values: vector,
			metadata: { userId: String(userId), title, ...metadata },
		},
	]);
}

async function querySimilar({ userId, text, topK = 5 }) {
	const index = getIndex();
	const vector = await embed(text);
	const res = await index.query({
		topK,
		vector,
		filter: { userId: String(userId) },
		includeMetadata: true,
	});
	return res.matches || [];
}

module.exports = { upsertStoryVector, querySimilar }; 