import {render, Text} from 'ink';
import { useState, useEffect } from 'react';

const frames = ['⠋', '⠙', '⠹', '⠸'];

function Spinner() {
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(()=> {

    const intervalID = setInterval(() => {
      setFrameIndex(f => f + 1);
    }, 80);

    return () => clearInterval(intervalID);

  }, [])

  return <Text>{
    frames[frameIndex % frames.length]
  }</Text>;
}

render(<Spinner />);