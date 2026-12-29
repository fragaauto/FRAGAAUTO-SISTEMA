import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wrench, X } from 'lucide-react';

// Balão chamativo de sugestão de mão de obra vinculada à peça.
// Clicar no balão adiciona o item de mão de obra automaticamente.
export default function SugestaoMaoDeObraBalao({ sugestao, onConfirm, onClose }) {
  const { pecaNome, labor, tempo, valor } = sugestao || {};

  return (
    <AnimatePresence>
      {sugestao && (
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.95 }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-2rem)] max-w-md"
        >
          <div
            role="button"
            tabIndex={0}
            onClick={onConfirm}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onConfirm(); } }}
            className="relative cursor-pointer rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-2xl ring-4 ring-orange-300/70 p-4 pr-10 animate-pulse hover:animate-none hover:from-orange-600 hover:to-amber-600 transition-colors"
          >
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-extrabold leading-tight">Adicione também!</p>
                <p className="text-sm font-semibold mt-0.5 break-words">{labor?.nome}</p>
                <p className="text-xs opacity-90 mt-1">
                  Mão de obra vinculada a {pecaNome}
                  {tempo > 0 ? ` • ${tempo}h` : ''}
                  {` • R$ ${(valor || 0).toFixed(2)}`}
                </p>
                <span className="inline-block mt-2 bg-white text-orange-600 text-xs font-bold px-3 py-1 rounded-full">
                  Clique para adicionar
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              aria-label="Fechar"
              className="absolute top-2 right-2 text-white/90 hover:text-white bg-black/20 rounded-full p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}