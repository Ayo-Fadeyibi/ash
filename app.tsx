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

const files = [...new Bun.Glob('**/*').scanSync('.')]
  .filter(f => !f.startsWith('node_modules/') && !f.includes(' '));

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

async function addFiles(message: Message): Promise<Message> {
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
    const [selected, setSelected] = useState(0);

    const query = text.match(/@(\S*)$/)?.[1];
    const matches = query === undefined
    ? []
    : files.filter(f => f.toLowerCase().includes(query.toLowerCase())).slice(0, 5);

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
            const nextWithFiles = await Promise.all(next.map(addFiles));
            let reply = '';
            await askOllama(nextWithFiles, piece => {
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
        if (matches.length > 0 && key.upArrow) {
            setSelected(s => Math.max(0, s - 1));
        } else if (matches.length > 0 && key.downArrow) {
            setSelected(s => Math.min(4, s + 1));
        } else if (matches.length > 0 && (key.return || key.tab)) {
            const chosenFile = matches[selected];
            setText(t => t.replace(/@\S*$/, `@${chosenFile}`));
            setSelected(0);
        } else if (key.return) {
            send();
        } else if (key.backspace || key.delete) {
            setSelected(0);
            setText(t => t.slice(0, -1));
        } else if (!key.ctrl && !key.meta) {
            setSelected(0);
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
            <Box flexDirection="column" marginTop={1}>
                <Text> {matches.length > 0 ? 'File suggestions (use arrow keys to navigate, enter/tab to select):' : ' '}</Text>
                {matches.map((f, i) => (
                    <Text key={f} color={i === selected ? 'green' : undefined}>
                        {i === selected ? '>' : ' '} {f}
                    </Text>
                ))}
            </Box>
        </Box>
    );
}

render(<App />);