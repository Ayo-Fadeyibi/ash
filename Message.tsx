import {Text, Box} from 'ink';
import type {Message} from './types';

export function MessageView({provider, role, content}: Message & {provider: 'local' | 'claude' | 'chatgpt'}) {
    const isUser = role === 'user';
    let providerLabel = '';
    if (provider === 'local') {
        providerLabel = 'local';
    } else if (provider === 'claude') {
        providerLabel = 'Claude';
    } else {
        providerLabel = 'OpenAI';
    }

    let color = '';
    if (isUser) {
        color = 'cyan';
    } else if (provider === 'local') {
        color = 'magenta';
    } else if (provider === 'claude') {
        color = '#D97757';
    } else {
        color = '#10B981';
    }

    return (
        <Box flexDirection="column" marginBottom={1}>
            <Text bold color={color}>{isUser ? '❯ you' : `● ${providerLabel}`}</Text>
            <Box paddingLeft={2}>
                <Text>{content}</Text>
            </Box>
        </Box>
    );
}
