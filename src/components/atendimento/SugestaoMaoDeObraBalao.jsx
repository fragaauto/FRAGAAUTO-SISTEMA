import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wrench, X } from 'lucide-react';

// Balão chamativo de sugestão de mão de obra vinculada à peça.
// Clicar no balão adiciona o item de mão de obra automaticamente.
// O contêiner externo não intercepta cliques (pointer-events-none), então os
// campos do formulário continuam clicáveis mesmo com o balão visível.
export default function SugestaoMaoDeObraBalao({ sugestao, onConfirm, onClose }) {
  const { pecaNome, labor, tempo, valor } = sugestao || {};

  return (
    <AnimatePresence>
      {sugestao && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="fixed bottom-4 left-0 right-0 z-[80] flex justify-center px-4 pointer-events-none"
        >
          <div className="relative w-full max-w-md pointer-events-auto">
            <div
              role="button"
              tabIndex={0}
              onClick={onConfirm}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onConfirm(); } }}
              className="cursor-pointer rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-2xl ring-4 ring-orange-300/70 p-3 pr-9 hover:from-orange-600 hover:to-amber-600 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold leading-tight">Adicione também!</p>
                  <p className="text-sm font-semibold break-words leading-tight">{labor?.nome}</p>
                  <p className="text-[11px] opacity-90 mt-0.5">
                    Mão de obra de {pecaNome}
                    {tempo > 0 ? ` • ${tempo}h` : ''}
                    {` • R$ ${(valor || 0).toFixed(2)}`}
                  </p>
                </div>
                <span className="shrink-0 bg-white text-orange-600 text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                  Clique para adicionar
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              aria-label="Fechar"
              className="absolute top-1.5 right-1.5 text-white/90 hover:text-white bg-black/20 rounded-full p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}