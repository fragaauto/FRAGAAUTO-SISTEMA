import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Wallet } from 'lucide-react';
import { localizarClienteDoAtendimento, moeda } from '@/lib/creditoCliente';

export default function CardCreditoCliente({ atendimento, pagamentoLancado, onToggle }) {
  const { data: cliente } = useQuery({
    queryKey: ['credito-cliente-os', atendimento.id, atendimento.cliente_id, atendimento.cliente_telefone, atendimento.cliente_nome],
    queryFn: () => localizarClienteDoAtendimento(atendimento),
    staleTime: 30 * 1000,
  });

  if (!cliente) return null;

  const credito = Number(cliente.credito) || 0;
  const aplicado = atendimento.credito_cliente_usado ? Number(atendimento.credito_cliente_valor) || 0 : 0;
  if (credito <= 0 && aplicado <= 0) return null;

  const base = Math.max(0, (Number(atendimento.subtotal) || 0) - (Number(atendimento.desconto) || 0));
  const disponivelParaAplicar = Math.min(credito, base);
  const semSaldoParaAplicar = disponivelParaAplicar <= 0 && !atendimento.credito_cliente_usado;

  return (
    <Card className="border-emerald-300 bg-emerald-50">
      <CardContent className="pt-4 pb-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-semibold text-emerald-800">
            <Wallet className="w-5 h-5" />
            Crédito do cliente
          </p>
          <span className="font-bold text-emerald-700">R$ {moeda(credito)}</span>
        </div>
        <p className="text-xs text-emerald-700">
          {cliente.nome} possui crédito disponível (cashback). Marque a opção para abater no valor desta OS.
        </p>
        <label className={`flex items-start gap-2 ${pagamentoLancado || semSaldoParaAplicar ? 'cursor-default' : 'cursor-pointer'}`}>
          <Checkbox
            checked={!!atendimento.credito_cliente_usado}
            disabled={pagamentoLancado || semSaldoParaAplicar}
            onCheckedChange={(checked) => onToggle(!!checked, disponivelParaAplicar)}
            className="mt-0.5"
          />
          <span className="text-sm text-emerald-900">
            Aplicar crédito nesta OS
            {disponivelParaAplicar > 0 ? ` — abater R$ ${moeda(disponivelParaAplicar)}` : ''}
          </span>
        </label>
        {aplicado > 0 && (
          <p className="text-xs font-semibold text-emerald-800">
            Crédito aplicado: - R$ {moeda(aplicado)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}