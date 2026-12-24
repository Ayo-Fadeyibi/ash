import {Text} from 'ink';
import { useState, useEffect } from 'react';

const owl = (eyes: string, body = '/)  )') =>
  [' ,___,', ` ${eyes}`, ` ${body}`, ' -"-"-'].join('\n');

const animations = {
  idle: [owl('(O,O)'), owl('(O,O)'), owl('(O,O)'), owl('(-,-)')],
  thinking: [owl('(O,o) *'), owl('(O,o)')],
  tool: [owl('(O,O)', '/) [≡]')],
  approval: [owl('(o,O)?')],
};

export type SpinnerStatus = keyof typeof animations;

export function Spinner({status = 'thinking'}: {status?: SpinnerStatus}) {
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(()=> {

    const intervalID = setInterval(() => {
      setFrameIndex(f => f + 1);
    }, 500);

    return () => clearInterval(intervalID);

  }, [])

  const frames = animations[status];

  return <Text>{frames[frameIndex % frames.length]}</Text>;
}
