import type {Message} from './types';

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

export type Edit = {name: string; before: string; after: string};

const MODEL = 'ornith-1.5:9b';

export async function askForEdit(name: string, request: string): Promise<Edit> {
  const before = await Bun.file(name).text();
  const prompt = `Edit ${name}. Request: ${request}\nReturn the complete updated file.\n\n${before}`;
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [{role: 'user', content: prompt}],
      format: {type: 'object', properties: {content: {type: 'string'}}, required: ['content']},
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as {message: Message};
  const after = (JSON.parse(data.message.content) as {content: string}).content;
  return {name, before, after};
}