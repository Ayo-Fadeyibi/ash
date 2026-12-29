import {Text, Box} from 'ink';
import type {Message} from './types';

export function MessageView({role, content}: Message) {
    const isUser = role === 'user';
    return (
        <Box flexDirection="column" marginBottom={1}>
            <Text bold color={isUser ? 'cyan' : 'magenta'}>{isUser ? '❯ you' : '● ash'}</Text>
            <Box paddingLeft={2}>
                <Text>{content}</Text>
            </Box>
        </Box>
    );
}
