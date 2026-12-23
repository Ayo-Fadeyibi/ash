import {render, Text, Box, useInput} from 'ink';
import { useState } from 'react';
import {Spinner} from './Spinner';

type Message = {role: 'user' | 'assistant'; content: string};
const MODEL = 'ornith-1.5:9b';

async function askOllama(messages: Message[]): Promise<string> {
  const res = await fetch('http://localhost:11434/api/chat', {
    method: 'POST',
    body: JSON.stringify({model: MODEL, messages, stream: false}),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as {message: Message};
  return data.message.content;
}

function App() {
    const [text, setText] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [thinking, setThinking] = useState(false);

    async function send() {
        if (!text.trim() || thinking) return;
        const next: Message[] = [...messages, {role: 'user', content: text}];
        setMessages(next);
        setText('');
        setThinking(true);
        try {
            const reply = await askOllama(next);
            // your turn: add the reply to the messages, with role 'assistant'
            setMessages(m => [...m, {role: 'assistant', content: reply}]);
        } catch (error) {
            setMessages([...next, {role: 'assistant', content: `Error: ${error}`}]);
        } finally {
            setThinking(false);
        }
    }

    useInput((input, key) => {
        if (key.return) {
            send();
        } else if (key.backspace || key.delete) {
            setText(t => t.slice(0, -1));
        } else if (!key.ctrl && !key.meta) {
            setText(t => t + input);
        }
    });

    return (
        <Box flexDirection="column">
            {messages.map((m, i) => <Text key={i}>{m.role}: {m.content}</Text>)}
            {thinking && <Spinner />}
            <Box borderStyle="round" paddingX={1}>
            <Text>User &gt; {text}█</Text>
            </Box>
        </Box>
    );
}

render(<App />);