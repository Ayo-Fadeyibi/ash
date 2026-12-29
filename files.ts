import type {Message} from './types';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

export const files = [...new Bun.Glob('**/*').scanSync('.')]
  .filter(f => !f.startsWith('node_modules/') && !f.includes(' '));

export async function addFiles(message: Message): Promise<Message> {
  if (message.role !== 'user') return message;
  let content = message.content;
  for (const tag of message.content.match(/@\S+/g) ?? []) {
    const name = tag.slice(1);
    const file = Bun.file(name);
    if (await file.exists()) {
      const fileContent = await file.text();
      content += `\n\n${name}:\n${fileContent}`;
    }
  }
  return {...message, content};
}

const editSchema = {
  type: 'object',
  properties: {content: {type: 'string'}},
  required: ['content'],
  additionalProperties: false,
};

export type Edit = {name: string; before: string; after: string};

const CLAUDE_MODEL = 'claude-opus-5-6';
const OPENAI_MODEL = 'gpt-6.2-sol';

async function editPrompt(fileName: string, request: string) {
  const before = await Bun.file(fileName).text();
  const prompt = `Edit ${fileName}. Request: ${request}\nReturn the complete updated file.\n\n${before}`;
  return {before, prompt};
}

 async function editWithClaude(fileName: string, request: string): Promise<Edit> {
  const {before, prompt} = await editPrompt(fileName, request);
  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: CLAUDE_MODEL,
    max_tokens: 64000,
    messages: [{role: 'user', content: prompt}],
    output_config: {format: {type: 'json_schema', schema: editSchema}},
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  const final = await stream.finalMessage();
  if (final.stop_reason !== 'end_turn') {
    throw new Error(`Claude didn't finish the edit (${final.stop_reason})`);
  }
  const json = final.content.map(b => (b.type === 'text' ? b.text : '')).join('');
  const after = (JSON.parse(json) as {content: string}).content;
  return {name: fileName, before, after};
}

const MODEL = 'ornith-1.5:9b';

async function editWithOllama(fileName: string, request: string): Promise<Edit> {
  const {before, prompt} = await editPrompt(fileName, request);
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [{role: 'user', content: prompt}],
      format: editSchema,
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as {message: Message};
  const after = (JSON.parse(data.message.content) as {content: string}).content;
  return {name: fileName, before, after};
}

async function editWithOpenAI(fileName: string, request: string): Promise<Edit> {
  const {before, prompt} = await editPrompt(fileName, request);
  const client = new OpenAI();
  const response = await client.responses.create({
    model: OPENAI_MODEL,
    input: prompt,
    store: false,
    text: {format: {type: 'json_schema', name: 'file_edit', strict: true, schema: editSchema}},
  });
  if (response.status !== 'completed') throw new Error(`OpenAI didn't finish the edit (${response.status})`);
  if (!response.output_text) throw new Error('OpenAI declined this request');
  const after = (JSON.parse(response.output_text) as {content: string}).content;
  return {name: fileName, before, after};
}

export async function askForEdit(fileName: string, request: string, provider: 'local' | 'claude' | 'openai'): Promise<Edit> {
  if (provider === 'claude') {
    return editWithClaude(fileName, request);
  } else if (provider === 'openai') {
    return editWithOpenAI(fileName, request);
  } else {
    return editWithOllama(fileName, request);
  }
}