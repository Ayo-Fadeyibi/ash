import {Text, Box} from 'ink';
import {diffLines} from 'diff';
import type {Edit} from './files';

export function EditPreview({edit}: {edit: Edit}) {
    const changes = diffLines(edit.before, edit.after).filter(part => part.added || part.removed);

    return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={1} marginBottom={1}>
            <Text bold>{edit.name}</Text>
            {changes.map((part, i) => (
                <Text key={i} color={part.added ? 'green' : 'red'}>
                    {part.value.replace(/\n$/, '').replace(/^/gm, part.added ? '+ ' : '- ')}
                </Text>
            ))}
        </Box>
    );
}
