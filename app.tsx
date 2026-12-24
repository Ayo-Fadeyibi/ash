import {render, Text, Box, useInput} from 'ink';
import { useState, useEffect } from 'react';
import {Spinner} from './Spinner';

type Message = {role: 'user' | 'assistant'; content: string};
const MODEL = 'ornith-1.5:9b';

const animationFrames = [
    `
   ,___,
   (-,-)     ash — agentic shell
   /)  )     press ? for commands
   -"-"-
`,
    `
   ,___,
   (o,o)     ash — agentic shell
   /)  )     press ? for commands
   -"-"-
`,
    `
   ,___,
   (O,O)     ash — agentic shell
   /)  )     press ? for commands
   -"-"-
`,
]

const listOfCommands = `
Commands:
  ? - Show this help message
  q - Quit the application
  clear - Clear the chat history
`

async function askOllama(messages: Message[], onText: (piece: string) => void) {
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

function Intro() {
    const [frameIndex, setFrameIndex] = useState(0);

    useEffect(() => {
        if (frameIndex === animationFrames.length - 1) return; // last frame: stop

        //This runs once which is better than setInterval which runs continously.
        const timeout = setTimeout(() => {
            setFrameIndex(prevIndex => prevIndex + 1);
        }, 1000);

        return () => clearTimeout(timeout);
    }, [frameIndex]);

    return <Text>{animationFrames[frameIndex]}</Text>;
}

function App() {
    const [text, setText] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [thinking, setThinking] = useState(false);
    const [showCommands, setShowCommands] = useState(false);

    async function send() {
        const command = text.trim();
        if (command === 'q') process.exit(0);
        if (!command || thinking) return;
        if (command === '?') {
            setShowCommands(true);
            setText('');
            return;
        }
        if (command === 'clear') {
            process.stdout.write('\x1b[2J\x1b[3J\x1b[H'); 
            setMessages([]);
            setShowCommands(false);
            setText('');
            return;
        }
        const next: Message[] = [...messages, {role: 'user', content: text}];
        setMessages(next);
        setText('');
        setShowCommands(false);
        setThinking(true);
        try {
            let reply = '';
            await askOllama(next, piece => {
                reply += piece;
                setMessages([...next, {role: 'assistant', content: reply}]);
            });
            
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
            <Intro />
            {messages.map((m, i) => <Text key={i}>{m.role}: {m.content}</Text>)}
            {thinking && <Spinner />}
            {showCommands && <Text>{listOfCommands}</Text>}
            <Box borderStyle="round" paddingX={1} width="100%">
            <Text>User &gt; {text}█</Text>
            </Box>
        </Box>
    );
}

render(<App />);