import {Text, Box} from 'ink';

export function FileSuggestions({matches, selected}: {matches: string[]; selected: number}) {
    return (
        <Box flexDirection="column" paddingX={2}>
            {matches.length > 0 && (
                <>
                    {matches.map((f, i) => (
                        <Text key={f} color={i === selected ? 'cyan' : undefined} dimColor={i !== selected}>
                            {i === selected ? '❯' : ' '} {f}
                        </Text>
                    ))}
                    <Text dimColor>↑/↓ move · enter/tab select</Text>
                </>
            )}
        </Box>
    );
}
