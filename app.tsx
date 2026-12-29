import {render, Text, Box, Static, useInput} from 'ink';
import { useState } from 'react';
import {Spinner} from './Spinner';
import {Intro, animationFrames} from './Intro';
import {FileSuggestions} from './FileSuggestions';
import {askOllama, askClaude} from './ollama';
import {askForEdit, Edit, files, addFiles} from './files';
import type {Message} from './types';
import {MessageView} from './Message';
import {EditPreview} from './EditPreview';

const listOfCommands = `
Commands:
  ?                      Show this help message
  q                      Quit the application
  clear                  Clear the chat history
  edit @file <request>   Ask the model to change a file (press y to save)

Files:
  @file                  Attach a file to your message
  up/down, enter/tab     Choose from the file suggestions

Model Providers:
  local                  Use the local Ollama model (default)
  claude                 Use the Claude model (requires API key)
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
    const [provider, setProvider] = useState<'local' | 'claude'>('local');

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

        if (command === 'claude') {
            setProvider('claude');
            setShowCommands(false);
            setText('');
            return;
        }

        if (command === 'local') {
            setProvider('local');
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
            setMessages(next);
        try {
            const proposed = await askForEdit(name, request, provider);
            setMessages([...next, {role: 'assistant', content: `Proposed edit to ${name}`, edit: proposed}]);
            setEdit(proposed);
        } catch (error) {
            setMessages([...next, {role: 'assistant', content: `Error: ${error}`}]);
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
            if (provider === 'claude') {
                await askClaude(nextWithFiles, piece => {
                    reply += piece;
                    setStreaming(reply);
                });
            } else {
                await askOllama(nextWithFiles, piece => {
                    reply += piece;
                    setStreaming(reply);
                });
            }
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
            const outcome = input === 'y' ? `Saved ${edit.name}` : `Discarded the edit to ${edit.name}`;
            setMessages(m => [...m, {role: 'assistant', content: outcome}]);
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
    const width = (process.stdout.columns || 80) - 2; // replies are indented by 2
    const tail = streaming
        .split('\n')
        .flatMap(line => line.match(new RegExp(`.{1,${width}}`, 'g')) ?? [''])
        .slice(-Math.max(3, (process.stdout.rows || 24) - 16))
        .join('\n');

    // <Static> prints each item once and never redraws it.
    const history = messages.length === 0 ? [] : [null, ...messages]; // null is the owl

    const borderColor = edit ? 'yellow' : thinking ? 'gray' : 'cyan';

    return (
        <Box flexDirection="column">
            <Static key={session} items={history}>
                {(m, i) => !m
                    ? <Text key={i} color="yellow">{animationFrames.at(-1)}</Text>
                    : m.edit
                    ? <EditPreview key={i} edit={m.edit} />
                    : <MessageView provider={provider} key={i} {...m} />}
            </Static>
            {messages.length === 0 && <Intro />}
            {streaming && <MessageView provider={provider} role="assistant" content={tail} />}
            {statusContent}
            {showCommands && (
                <Box borderStyle="round" borderColor="gray" paddingX={1} alignSelf="flex-start">
                    <Text>{listOfCommands.trim()}</Text>
                </Box>
            )}
            {edit && <Text color="yellow">Save changes to {edit.name}? (y/n)</Text>}
            <Box borderStyle="round" borderColor={borderColor} paddingX={1} width="100%">
                <Text>
                    <Text bold color={borderColor}>❯ </Text>
                    {text}█
                    {!text && <Text dimColor> Ask anything, or edit @file</Text>}
                </Text>
            </Box>
            <FileSuggestions matches={matches} selected={selected} />
        </Box>
    );
}

render(<App />);