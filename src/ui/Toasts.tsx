import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useUi, type Toast } from '../state/store';

function Item({ t }: { t: Toast }) {
  const dismiss = useUi((s) => s.dismissToast);
  useEffect(() => { const id = setTimeout(() => dismiss(t.id), t.acao ? 7000 : 4500); return () => clearTimeout(id); }, [t.id, dismiss]);
  return (
    <motion.div className="eg-toast" data-tom={t.tone} onClick={() => dismiss(t.id)}
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}>
      <span><b>{t.title}</b>{t.text && <small>{t.text}</small>}</span>
      {t.acao && <button onClick={t.acao.fazer}>{t.acao.rotulo}</button>}
    </motion.div>
  );
}

export function Toasts() {
  // um por vez, para não cobrir a tela; o que dá para desfazer passa na frente
  const t = useUi((s) => s.toasts.find((x) => x.acao) ?? s.toasts[0]);
  const calma = useUi((s) => s.zenOpen || !!s.modal);
  if (calma) return null; // no modo zen e nos fechos nada interrompe: os avisos esperam
  return <div className="eg-toasts" role="status" aria-live="polite"><AnimatePresence mode="wait" initial={false}>{t && <Item key={t.id} t={t} />}</AnimatePresence></div>;
}
