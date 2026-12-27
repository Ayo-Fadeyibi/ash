import {render, Text, Box, useInput} from 'ink';
import { useState } from 'react';
import {Spinner} from './Spinner';
import {Intro} from './Intro';
import {FileSuggestions} from './FileSuggestions';
import {askOllama} from './ollama';
import {files, addFiles} from './files';
import type {Message} from './types';

const listOfCommands = `
Commands:
  ? - Show this help message
  q - Quit the application
  clear - Clear the chat history
`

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
            <FileSuggestions matches={matches} selected={selected} />
        </Box>
    );
}

render(<App />);