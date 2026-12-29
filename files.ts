import type {Message} from './types';
import Anthropic from '@anthropic-ai/sdk';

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

export async function askForEdit(fileName: string, request: string, provider: 'local' | 'claude'): Promise<Edit> {
  if (provider === 'claude') {
    return editWithClaude(fileName, request);
  } else {
    return editWithOllama(fileName, request);
  }
}