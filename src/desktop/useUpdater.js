import { useEffect, useState } from 'react';

// Estado de las actualizaciones del programa de PC (null si no estamos en el programa de escritorio)
export function useUpdater() {
  const api = typeof window !== 'undefined' ? window.giroDesktop?.update : null;
  const [s, setS] = useState(null);
  useEffect(() => {
    if (!api) return undefined;
    let alive = true;
    api.state().then((v) => alive && setS(v));
    const off = api.on((_name, payload) => payload?.state && setS(payload.state));
    return () => { alive = false; off(); };
  }, []); // eslint-disable-line
  return { api, s };
}
