import {Text} from 'ink';
import { useState, useEffect } from 'react';

export const animationFrames = [
    `
   ,___,
   (-,-)     ash — agentic shell
   /)  )     press ? for commands
   -"-"-
`,
    `
   ,___,
   (o,o)     ash — agentic shell
   /)  )     press ? for commands
   -"-"-
`,
    `
   ,___,
   (O,O)     ash — agentic shell
   /)  )     press ? for commands
   -"-"-
`,
]

export function Intro() {
    const [frameIndex, setFrameIndex] = useState(0);

    useEffect(() => {
        if (frameIndex === animationFrames.length - 1) return; // last frame: stop

        //This runs once which is better than setInterval which runs continously.
        const timeout = setTimeout(() => {
            setFrameIndex(prevIndex => prevIndex + 1);
        }, 1000);

        return () => clearTimeout(timeout);
    }, [frameIndex]);

    return <Text color="yellow">{animationFrames[frameIndex]}</Text>;
}
