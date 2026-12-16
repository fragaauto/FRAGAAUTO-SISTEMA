import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Wallet, Loader2, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { toast } from 'sonner';
import { registrarMovimentoCredito, moeda } from '@/lib/creditoCliente';

export default function BancoCreditoCliente({ cliente }) {
  const queryClient = useQueryClient();
  const [saldo, setSaldo] = useState(Number(cliente?.credito) || 0);
  const [tipo, setTipo] = useState('credito');
  const [valor, setValor] = useState('');
  const [descricao, setDescricao] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setSaldo(Number(cliente?.credito) || 0);
  }, [cliente?.id, cliente?.credito]);

  const { data: movimentos = [] } = useQuery({
    queryKey: ['creditos-cliente', cliente?.id],
    queryFn: async () => {
      const page = await base44.entities.MovimentoCredito.filter(
        { cliente_id: cliente.id },
        { sort: '-created_date', limit: 50 }
      );
      return page?.items || [];
    },
    enabled: !!cliente?.id,
  });

  const lancar = async () => {
    const v = parseFloat(String(valor).replace(',', '.'));
    if (!v || v <= 0) return toast.error('Informe um valor válido');
    if (tipo === 'debito' && v > saldo) return toast.error('Saldo insuficiente');
    setSalvando(true);
    try {
      const novo = await registrarMovimentoCredito({
        cliente: { ...cliente, credito: saldo },
        tipo,
        valor: v,
        descricao: descricao.trim() || (tipo === 'credito' ? 'Crédito manual' : 'Débito manual'),
        origem: 'manual',
      });
      setSaldo(novo);
      setValor('');
      setDescricao('');
      queryClient.invalidateQueries(['clientes']);
      queryClient.invalidateQueries(['creditos-cliente', cliente.id]);
      toast.success(tipo === 'credito' ? 'Crédito adicionado!' : 'Débito lançado!');
    } catch (e) {
      toast.error(e?.message || 'Erro ao lançar movimento');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="border border-emerald-200 bg-emerald-50/50 rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-emerald-800 flex items-center gap-1.5">
          <Wallet className="w-4 h-4" /> Banco de Crédito
        </p>
        <span className="text-base font-bold text-emerald-700">R$ {moeda(saldo)}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTipo('credito')}
          className={`py-1.5 rounded-md border text-xs font-medium transition-all ${tipo === 'credito' ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-emerald-200 text-emerald-700 bg-white'}`}
        >
          Adicionar crédito
        </button>
        <button
          type="button"
          onClick={() => setTipo('debito')}
          className={`py-1.5 rounded-md border text-xs font-medium transition-all ${tipo === 'debito' ? 'border-red-500 bg-red-500 text-white' : 'border-emerald-200 text-emerald-700 bg-white'}`}
        >
          Debitar crédito
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 items-end">
        <div>
          <Label className="text-xs">Valor (R$)</Label>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="0,00"
            className="h-9 bg-white"
          />
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Descrição</Label>
          <Input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex: bônus, ajuste, troca..."
            className="h-9 bg-white"
          />
        </div>
      </div>

      <Button type="button" size="sm" onClick={lancar} disabled={salvando} className="w-full bg-emerald-600 hover:bg-emerald-700">
        {salvando ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : null}
        Lançar no banco de crédito
      </Button>

      {movimentos.length > 0 && (
        <div className="max-h-40 overflow-y-auto divide-y divide-emerald-100 border-t border-emerald-200 pt-1">
          {movimentos.map((m) => (
            <div key={m.id} className="flex items-start justify-between gap-2 py-1.5 text-xs">
              <div className="flex items-start gap-1.5 min-w-0">
                {m.tipo === 'credito' ? (
                  <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                ) : (
                  <ArrowDownCircle className="w-3.5 h-3.5 text-red-500 mt-0.5 flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-slate-700 truncate">{m.descricao || 'Movimento'}</p>
                  <p className="text-[11px] text-slate-400">
                    {m.data ? new Date(m.data).toLocaleDateString('pt-BR') : ''}
                    {m.origem ? ` · ${m.origem === 'uso_os' ? 'uso em OS' : m.origem}` : ''}
                  </p>
                </div>
              </div>
              <span className={`font-semibold whitespace-nowrap ${m.tipo === 'credito' ? 'text-emerald-700' : 'text-red-600'}`}>
                {m.tipo === 'credito' ? '+' : '-'} R$ {moeda(m.valor)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}