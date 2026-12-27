import type {Message} from './types';

const MODEL = 'ornith-1.5:9b';

export async function askOllama(messages: Message[], onText: (piece: string) => void) {
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    body: JSON.stringify({model: MODEL, messages, stream: true}),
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
