import {Text, Box} from 'ink';
import type {Message} from './types';

export function MessageView({provider, role, content}: Message & {provider: 'local' | 'claude'}) {
    const isUser = role === 'user';
    const providerLabel = provider === 'local' ? 'ash' : 'claude';
    const color = isUser ? 'cyan' : provider === 'local' ? 'magenta' : '#D97757';
    return (
        <Box flexDirection="column" marginBottom={1}>
            <Text bold color={color}>{isUser ? '❯ you' : `● ${providerLabel}`}</Text>
            <Box paddingLeft={2}>
                <Text>{content}</Text>
            </Box>
        </Box>
    );
}
