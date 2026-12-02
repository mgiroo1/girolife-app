import { useEffect, useState } from 'react';

// Revela el texto poco a poco (como si el Dictador lo fuese diciendo).
export function useTypewriter(text, charsPerTick = 5, tickMs = 25) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    if (!text) return undefined;
    let i = 0;
    const id = setInterval(() => {
      i += charsPerTick;
      setN(Math.min(i, text.length));
      if (i >= text.length) clearInterval(id);
    }, tickMs);
    return () => clearInterval(id);
  }, [text, charsPerTick, tickMs]);
  return { shown: text.slice(0, n), done: n >= text.length };
}
