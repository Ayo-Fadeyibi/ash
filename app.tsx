import {render, Text, Box, useInput} from 'ink';
import { useState } from 'react';

function App() {
    const [text, setText] = useState('');
    const [messages, setMessages] = useState<string[]>([]);

    useInput((input, key) => {
        if (key.return) {
            setMessages(m => [...m, text]);
            setText('');
        } else if (key.backspace || key.delete) {
            setText(t => t.slice(0, -1));
        } else if (!key.ctrl && !key.meta) {
            setText(t => t + input);
        }
    });

    return (
        <Box flexDirection="column">
            {messages.map((m, i) => <Text key={i}>{m}</Text>)}
            <Box borderStyle="round" paddingX={1}>
            <Text>&gt; {text}█</Text>
            </Box>
        </Box>
    );
}

render(<App />);