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
