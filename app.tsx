import {render, Text, Box, Static, useInput} from 'ink';
import { useState } from 'react';
import {Spinner} from './Spinner';
import {Intro, animationFrames} from './Intro';
import {FileSuggestions} from './FileSuggestions';
import {askOllama} from './ollama';
import {askForEdit, Edit, files, addFiles} from './files';
import type {Message} from './types';

import {diffLines} from 'diff';

const listOfCommands = `
Commands:
  ?                      Show this help message
  q                      Quit the application
  clear                  Clear the chat history
  edit @file <request>   Ask the model to change a file (press y to save)

Files:
  @file                  Attach a file to your message
  up/down, enter/tab     Choose from the file suggestions
`

function App() {
    const [text, setText] = useState('');
    const [messages, setMessages] = useState<Message[]>([]); // finished messages only
    const [streaming, setStreaming] = useState(''); // reply that is still arriving
    const [session, setSession] = useState(0); // bumped by clear to reset <Static>
    const [thinking, setThinking] = useState(false);
    const [showCommands, setShowCommands] = useState(false);
    const [selected, setSelected] = useState(0);
    const [edit, setEdit] = useState<Edit | null>(null);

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
            setSession(n => n + 1);
            setShowCommands(false);
            setText('');
            return;
        }
        const next: Message[] = [...messages, {role: 'user', content: text}];
        const [, name = '', request = ''] = command.match(/^edit @(\S+) (.+)/) ?? [];
        if (files.includes(name)) {
            setText('');
            setShowCommands(false);
            setThinking(true);
        try {
            setEdit(await askForEdit(name, request));
        } catch (error) {
            setMessages([...messages, {role: 'assistant', content: `Error: ${error}`}]);
        } finally {
            setThinking(false);
        }
            return;
        }
        setMessages(next);
        setText('');
        setShowCommands(false);
        setThinking(true);
        try {
            const nextWithFiles = await Promise.all(next.map(addFiles));
            let reply = '';
            await askOllama(nextWithFiles, piece => {
                reply += piece;
                setStreaming(reply);
            });
            setMessages([...next, {role: 'assistant', content: reply}]);
        } catch (error) {
            setMessages([...next, {role: 'assistant', content: `Error: ${error}`}]);
        } finally {
            setStreaming('');
            setThinking(false);
        }
    }

    useInput((input, key) => {
        if (edit) {
            if (input === 'y') {
                Bun.write(edit.name, edit.after);
            }
            setEdit(null);
            return;
        }

        if (matches.length > 0 && key.upArrow) {
            setSelected(s => Math.max(0, s - 1));
        } else if (matches.length > 0 && key.downArrow) {
            setSelected(s => Math.min(matches.length - 1, s + 1));
        } else if (matches.length > 0 && (key.return || key.tab)) {
            const chosenFile = matches[selected];
            setText(t => t.replace(/@\S*$/, `@${chosenFile} `));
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

    let statusContent = null;

    if (thinking) {
        statusContent = <Spinner status='thinking'/>;
    } else if (edit) {
        statusContent = <Spinner status='approval'/>; // waiting for y/n
    }

    // Ink can only redraw what is on screen, so show just the end of a reply while it arrives.
    const width = process.stdout.columns || 80;
    const tail = `assistant: ${streaming}`
        .split('\n')
        .flatMap(line => line.match(new RegExp(`.{1,${width}}`, 'g')) ?? [''])
        .slice(-Math.max(3, (process.stdout.rows || 24) - 14))
        .join('\n');

    // <Static> prints each item once and never redraws it.
    const history = messages.length === 0 ? [] : [null, ...messages]; // null is the owl

    return (
        <Box flexDirection="column">
            <Static key={session} items={history}>
                {(m, i) => m
                    ? <Text key={i}>{m.role}: {m.content}</Text>
                    : <Text key={i}>{animationFrames.at(-1)}</Text>}
            </Static>
            {messages.length === 0 && <Intro />}
            {streaming && <Text>{tail}</Text>}
            {statusContent}
            {showCommands && <Text>{listOfCommands}</Text>}
            <Box borderStyle="round" paddingX={1} width="100%">
            <Text>User &gt; {text}█</Text>
            </Box>
            {edit && (
                <Box flexDirection="column">
                    <Text bold>{edit.name}</Text>
                    {diffLines(edit.before, edit.after)
                    .filter(part => part.added || part.removed)
                    .map((part, i) => (
                        <Text key={i} color={part.added ? 'green' : 'red'}>{part.value}</Text>
                    ))}
                    <Text>Save this change? (y/n)</Text>
                </Box>
            )}
            <FileSuggestions matches={matches} selected={selected} />
        </Box>
    );
}

render(<App />);