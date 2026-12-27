import {Text, Box} from 'ink';

export function FileSuggestions({matches, selected}: {matches: string[]; selected: number}) {
    return (
        <Box flexDirection="column" marginTop={1}>
            {matches.length > 0 && (
                <>
                    <Text>File suggestions (use arrow keys to navigate, enter/tab to select):</Text>
                    {matches.map((f, i) => (
                        <Text key={f} color={i === selected ? 'green' : undefined}>
                            {i === selected ? '>' : ' '} {f}
                        </Text>
                    ))}
                </>
            )}
        </Box>
    );
}
