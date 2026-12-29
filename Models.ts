import type {Message} from './types';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

const CLAUDE_MODEL = 'claude-opus-5-6';

async function askClaude(messages: Message[], onText: (piece: string) => void) {
  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: 64000,
    messages: messages.map(({role, content}) => ({role, content})),
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  stream.on('text', onText);
  const final = await stream.finalMessage();
  if (final.stop_reason === 'refusal') throw new Error('Claude declined this request');
}

const MODEL = 'ornith-1.5:9b';

const SYSTEM = {
  role: 'system',
  content: `You are ash, a coding assistant in the terminal. You run locally through Ollama using the model ${MODEL}. You are not Claude and were not made by Anthropic.`,
};

async function askOllama(messages: Message[], onText: (piece: string) => void) {
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    body: JSON.stringify({model: MODEL, messages: [SYSTEM, ...messages.map(({role, content}) => ({role, content}))], stream: true}),
  });
  if (!res.ok || !res.body) throw new Error(await res.text());

  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, {stream: true});
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const data = JSON.parse(line) as {message?: Message; error?: string};
      if (data.error) throw new Error(data.error);
      if (data.message?.content) onText(data.message.content);
    }
  }
}

const OPENAI_MODEL = 'gpt-6.2-sol';

async function askOpenAI(messages: Message[], onText: (piece: string) => void) {
  const client = new OpenAI();
  const stream = client.responses.stream({model: OPENAI_MODEL, input: messages.map(({role, content}) => ({role, content})), store: false});
  stream.on('response.output_text.delta', event => onText(event.delta));
  const final = await stream.finalResponse();
  if (final.status !== 'completed') throw new Error(`OpenAI didn't finish (${final.status})`);
  if (!final.output_text) throw new Error('OpenAI declined this request');
}

export async function askModel(messages: Message[], provider: 'local' | 'claude' | 'openai', onText: (piece: string) => void) {
  if (provider === 'claude') {
    await askClaude(messages, onText);
  } else if (provider === 'openai') {
    await askOpenAI(messages, onText);
  } else {
    await askOllama(messages, onText);
  }
}