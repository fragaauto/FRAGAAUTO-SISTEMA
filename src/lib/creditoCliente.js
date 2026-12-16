import { base44 } from '@/api/base44Client';

export const moeda = (v) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function creditoAplicavel(atendimento) {
  if (!atendimento?.credito_cliente_usado) return 0;
  return Math.max(0, Number(atendimento.credito_cliente_valor) || 0);
}

export function valorFinalAtendimento(atendimento, subtotal, desconto) {
  const s = Number(subtotal) || 0;
  const d = Number(desconto) || 0;
  const credito = Math.min(creditoAplicavel(atendimento), Math.max(0, s - d));
  return Math.max(0, s - d - credito);
}

export async function localizarClienteDoAtendimento(atendimento) {
  if (!atendimento) return null;
  if (atendimento.cliente_id) {
    try {
      const cliente = await base44.entities.Cliente.get(atendimento.cliente_id);
      if (cliente) return cliente;
    } catch {
      // cliente removido ou id inválido: tenta pelos dados da OS
    }
  }
  const tentativas = [];
  if (atendimento.cliente_cpf) tentativas.push({ cpf_cnpj: atendimento.cliente_cpf });
  if (atendimento.cliente_telefone) tentativas.push({ telefone: atendimento.cliente_telefone });
  if (atendimento.cliente_nome) tentativas.push({ nome: atendimento.cliente_nome });
  for (const filtro of tentativas) {
    try {
      const page = await base44.entities.Cliente.filter(filtro, { limit: 1 });
      const achado = (page?.items || [])[0];
      if (achado) return achado;
    } catch {
      // segue para a próxima tentativa
    }
  }
  return null;
}

export async function registrarMovimentoCredito({
  cliente,
  tipo,
  valor,
  descricao,
  origem = 'manual',
  atendimento_id = null,
  usuario = null,
}) {
  const v = Math.abs(Number(valor) || 0);
  if (!cliente?.id || v <= 0) throw new Error('Informe um valor válido');
  const saldoAtual = Number(cliente.credito) || 0;
  const novoSaldo = Math.max(0, tipo === 'credito' ? saldoAtual + v : saldoAtual - v);
  const efetivado = Math.abs(novoSaldo - saldoAtual);
  if (efetivado <= 0) throw new Error('Saldo insuficiente');

  await base44.entities.Cliente.update(cliente.id, { credito: novoSaldo });
  await base44.entities.MovimentoCredito.create({
    cliente_id: cliente.id,
    cliente_nome: cliente.nome || '',
    tipo,
    valor: efetivado,
    descricao,
    origem,
    atendimento_id,
    data: new Date().toISOString(),
    usuario,
  });
  return novoSaldo;
}

export async function cashbackDoCliente(cliente) {
  if (!cliente?.id || (cliente.tipo_pessoa || 'fisica') === 'juridica') {
    return { percentual: 0, grupo: null };
  }
  const page = await base44.entities.GrupoClientes.filter({ cashback_ativo: true }, { limit: 200 });
  const grupos = page?.items || [];
  const elegiveis = grupos.filter(
    (g) => (g.cliente_ids || []).includes(cliente.id) && Number(g.cashback_percentual) > 0
  );
  if (!elegiveis.length) return { percentual: 0, grupo: null };
  const grupo = elegiveis.reduce((a, b) =>
    Number(b.cashback_percentual) > Number(a.cashback_percentual) ? b : a
  );
  return { percentual: Number(grupo.cashback_percentual), grupo };
}