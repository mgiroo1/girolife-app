import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../store/StoreProvider.jsx';
import { TOPIC_PROMPT_EVENT } from '../lib/events.js';

// Aviso discreto (5 s) al completar un bloque de estudio de un tema que ya estaba «Estudiando».
// El evento lo lanza StoreProvider; no se guarda nada en los datos.

export default function TopicToast() {
  const { topics, actions } = useStore();
  const [topicId, setTopicId] = useState(null);

  useEffect(() => {
    const on = (e) => setTopicId(e.detail?.topicId || null);
    window.addEventListener(TOPIC_PROMPT_EVENT, on);
    return () => window.removeEventListener(TOPIC_PROMPT_EVENT, on);
  }, []);

  useEffect(() => {
    if (!topicId) return undefined;
    const t = setTimeout(() => setTopicId(null), 5000);
    return () => clearTimeout(t);
  }, [topicId]);

  const topic = topics.find((t) => t.id === topicId);
  if (!topic || topic.level !== 1) return null;
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 z-[60] max-w-[92vw]">
      <button
        onClick={() => { actions.setTopic(topic.id, { level: 2 }); setTopicId(null); }}
        className="pop-in flex items-center gap-2 rounded-full border border-emerald-500/50 bg-surface/95 backdrop-blur px-4 py-2 text-sm text-ink shadow-lg shadow-black/50 hover:border-emerald-500"
      >
        <Check size={14} className="text-emerald-500 shrink-0" />
        <span className="truncate">¿Terminaste {topic.name}? → <b className="text-emerald-500">Marcar como Estudiado</b></span>
      </button>
    </div>
  );
}
