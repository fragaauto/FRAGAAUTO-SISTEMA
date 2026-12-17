import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Users, Loader2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useUnidade } from '@/lib/UnidadeContext';

export function useGruposClientes(ativo = true) {
  const { unidadeAtual } = useUnidade();
  return useQuery({
    queryKey: ['grupos-clientes', unidadeAtual?.id],
    queryFn: () => (unidadeAtual?.id
      ? base44.entities.GrupoClientes.filter({ unidade_id: unidadeAtual.id })
      : base44.entities.GrupoClientes.list()),
    enabled: ativo,
    staleTime: 60 * 1000,
  });
}

export default function SeletorGruposCliente({ tipoPessoa, selecionados = [], onChange }) {
  const { data: grupos = [], isLoading } = useGruposClientes();

  const toggle = (id) => {
    onChange(selecionados.includes(id) ? selecionados.filter((g) => g !== id) : [...selecionados, id]);
  };

  return (
    <div className="border border-slate-200 rounded-lg p-3 space-y-2">
      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
        <Users className="w-3.5 h-3.5" />Grupos de clientes
      </p>
      {isLoading ? (
        <p className="text-xs text-slate-400 flex items-center gap-1">
          <Loader2 className="w-3 h-3 animate-spin" />Carregando grupos...
        </p>
      ) : grupos.length === 0 ? (
        <p className="text-xs text-slate-400">Nenhum grupo de clientes cadastrado.</p>
      ) : (
        <div className="space-y-1.5">
          {grupos.map((g) => {
            const bloqueado = g.cashback_ativo && tipoPessoa === 'juridica';
            const marcado = selecionados.includes(g.id);
            return (
              <label key={g.id} className={`flex items-center gap-2 text-sm ${bloqueado ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <Checkbox checked={marcado} disabled={bloqueado} onCheckedChange={() => !bloqueado && toggle(g.id)} />
                <span className="text-slate-700">{g.nome}</span>
                {g.cashback_ativo && (
                  <Badge variant="outline" className="text-[10px] border-green-200 text-green-700 bg-green-50">
                    Cashback {Number(g.cashback_percentual) || 0}%
                  </Badge>
                )}
                {bloqueado && <span className="text-[10px] text-slate-400">somente Pessoa Física</span>}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}