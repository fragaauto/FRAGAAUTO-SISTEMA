import React, { useState, useMemo } from 'react';
import { Check, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { filtrarProdutos } from '@/lib/produtoSearch';

// Seletor pesquisável de mão de obra vinculada a uma peça.
// Usa busca inline (sem popover) para funcionar dentro da janela do cadastro.
// props: produtos (somente itens de mão de obra), value (produto_id), onChange(id)
export default function SeletorMaoDeObra({ produtos = [], value, onChange }) {
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(false);

  const selecionado = useMemo(
    () => produtos.find(p => p.id === value) || null,
    [produtos, value]
  );

  // mesma busca dos demais campos do sistema: nome, código, descrição, categoria e modelos compatíveis
  const filtrados = useMemo(
    () => (busca.trim() ? filtrarProdutos(produtos, busca) : produtos),
    [produtos, busca]
  );

  const escolher = (id) => {
    onChange(id);
    setBusca('');
    setAberto(false);
  };

  return (
    <div className="mt-1 space-y-1">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          value={busca}
          onChange={(e) => { setBusca(e.target.value); setAberto(true); }}
          onFocus={() => setAberto(true)}
          placeholder={selecionado ? `${selecionado.codigo ? selecionado.codigo + ' — ' : ''}${selecionado.nome}` : 'Buscar mão de obra por nome ou código...'}
          className="pl-9 pr-9 h-11 text-sm"
        />
        {(busca || selecionado) && (
          <button
            type="button"
            onClick={() => { setBusca(''); onChange(''); setAberto(false); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            title="Limpar"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {selecionado && !aberto && (
        <p className="text-xs text-slate-600 flex items-center gap-1">
          <Check className="w-3 h-3 text-green-600" />
          Vinculada: {selecionado.codigo ? `${selecionado.codigo} — ` : ''}{selecionado.nome}
        </p>
      )}

      {aberto && (
        <div className="border rounded-lg bg-white shadow-sm max-h-48 overflow-y-auto">
          {!busca.trim() && (
            <button
              type="button"
              onClick={() => escolher('')}
              className="w-full text-left px-3 py-2 text-sm hover:bg-purple-50 border-b flex items-center gap-2 text-slate-500"
            >
              <Check className={cn('h-4 w-4', !value ? 'opacity-100' : 'opacity-0')} />
              Nenhuma
            </button>
          )}
          {filtrados.length === 0 ? (
            <p className="px-3 py-2 text-sm text-slate-500">Nenhuma mão de obra encontrada.</p>
          ) : (
            filtrados.slice(0, 200).map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => escolher(p.id)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-purple-50 border-b last:border-b-0 flex items-center gap-2"
              >
                <Check className={cn('h-4 w-4 shrink-0', value === p.id ? 'opacity-100' : 'opacity-0')} />
                <span className="font-mono text-xs text-slate-500 min-w-[60px]">{p.codigo || '—'}</span>
                <span className="truncate">{p.nome}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}