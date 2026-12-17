import { garantiasDoRetorno } from '@/lib/retornoProducao';

// Cálculo da produção por técnico — mesmas regras do relatório de produção:
// considera apenas o que entrou no caixa, impostos/taxas, retornos/garantia,
// transferências de produção, execução de encomendas e rateio entre técnicos.

export function indexarAtendimentos(atendimentos = []) {
  const mapa = {};
  (atendimentos || []).forEach((a) => { if (a?.id) mapa[a.id] = a; });
  return mapa;
}

export function agruparTransferenciasPorAtendimento(transferencias = []) {
  const mapa = {};
  (transferencias || []).forEach((t) => {
    if (!t?.atendimento_id) return;
    if (!mapa[t.atendimento_id]) mapa[t.atendimento_id] = [];
    mapa[t.atendimento_id].push(t);
  });
  return mapa;
}

export function calcularProducaoPorTecnico(atendimentosFiltrados = [], opcoes = {}) {
  const {
    taxasMap = {},
    totalImpostos = 0,
    transferenciasPorAtendimento = {},
    atendimentoById = {},
  } = opcoes || {};

  const tecnicos = {};

  const resolverTechsOrigem = (a) => {
    const origem = a.atendimento_origem_id ? atendimentoById[a.atendimento_origem_id] : null;
    if (!origem) return [];
    if ((origem.tecnicos_responsaveis || []).length > 0) {
      return origem.tecnicos_responsaveis.map(t => ({ id: t.id || t.nome, nome: t.nome })).filter(t => t.nome);
    }
    if (origem.tecnico) {
      return origem.tecnico.split(',').map(s => s.trim()).filter(s => s).map(s => ({ id: s, nome: s }));
    }
    return [];
  };

  (atendimentosFiltrados || []).forEach(a => {
    // Técnicos responsáveis do atendimento (fallback legado)
    let tecnicosResponsaveis = a.tecnicos_responsaveis?.length > 0
      ? a.tecnicos_responsaveis
      : (a.tecnico ? a.tecnico.split(',').map(t => ({ nome: t.trim(), id: t.trim() })).filter(t => t.nome) : []);

    // Se não há técnicos no nível do atendimento, coleta dos itens (orçamento/queixa)
    if (tecnicosResponsaveis.length === 0) {
      const todosItensFallback = [...(a.itens_queixa || []), ...(a.itens_orcamento || [])];
      const nomesVistos = new Set();
      const tecnicosItens = [];
      todosItensFallback.forEach(item => {
        (item.tecnicos || []).forEach(tec => {
          if (tec.nome && !nomesVistos.has(tec.nome)) {
            nomesVistos.add(tec.nome);
            tecnicosItens.push({ nome: tec.nome, id: tec.id || tec.nome });
          }
        });
      });
      tecnicosResponsaveis = tecnicosItens;
    }

    if (tecnicosResponsaveis.length === 0) return;

    // Itens do atendimento com identificação de origem (para transferência entre técnicos)
    // Evita duplicação: se um serviço existe na queixa e no orçamento, contabiliza apenas no orçamento
    // Ignora itens de orçamento sem valor (fantasmas gerados do checklist não precificados) ou não aprovados
    const nomesOrcamento = new Set((a.itens_orcamento || []).map(i => i.nome).filter(Boolean));
    const itensComSource = [
      ...(a.itens_queixa || []).map((item, index) => ({ item, source: 'queixa', index }))
        .filter(e => !(e.item.nome && nomesOrcamento.has(e.item.nome))),
      ...(a.itens_orcamento || []).map((item, index) => ({ item, source: 'orcamento', index }))
        .filter(e => {
          const v = Number(e.item.valor_total) || 0;
          const st = e.item.status_aprovacao;
          return v > 0 && st !== 'reprovado' && st !== 'pendente';
        }),
    ];

    // Valor bruto total do atendimento para calcular % de taxa de pagamento
    const valorBrutoAtendimento = Number(a.valor_final) || Number(a.subtotal) ||
      itensComSource.reduce((s, e) => s + (Number(e.item.valor_total) || 0), 0);

    // Taxa de pagamento efetiva (percentual sobre o total)
    let percTaxaPagamento = 0;
    if (a.formas_pagamento_lancamento?.length > 0 && valorBrutoAtendimento > 0) {
      const totalTaxas = a.formas_pagamento_lancamento.reduce((s, fp) => {
        return s + (fp.valor || 0) * ((taxasMap[fp.forma] || 0) / 100);
      }, 0);
      percTaxaPagamento = (totalTaxas / valorBrutoAtendimento) * 100;
    }

    // Fator líquido: aplica impostos e taxas de pagamento
    const fatorLiquido = (1 - totalImpostos / 100) * (1 - percTaxaPagamento / 100);

    // Razão de pagamento: a produção só contabiliza o que efetivamente entrou no caixa
    const valorFinalPago = Number(a.valor_final_pago) || 0;
    const baseBrutaItens = itensComSource.length > 0
      ? itensComSource.reduce((s, e) => s + (Number(e.item.valor_total) || 0), 0)
      : valorBrutoAtendimento;
    let razaoPagamento;
    if (a.status_pagamento === 'pendente' || a.status_pagamento === 'rascunho' || !a.status_pagamento) {
      razaoPagamento = 0;
    } else if (valorFinalPago > 0 && baseBrutaItens > 0) {
      razaoPagamento = Math.min(1, valorFinalPago / baseBrutaItens);
    } else {
      razaoPagamento = 1;
    }

    // Acumulador por técnico para este atendimento
    const acumPorTecnico = {};
    const garantirTecnico = (nome) => {
      if (!acumPorTecnico[nome]) acumPorTecnico[nome] = { valorBruto: 0, servicos: [] };
    };

    // Retorno de serviço: deduz o valor dos serviços com garantia da produção dos técnicos originais
    if (a.retorno_servico) {
      const origem = a.atendimento_origem_id ? atendimentoById[a.atendimento_origem_id] : null;
      const origemFoiPago = origem && origem.status_pagamento && origem.status_pagamento !== 'pendente';
      if (!origemFoiPago) return;
      const garantias = garantiasDoRetorno(a, origem);
      const origemTechs = resolverTechsOrigem(a);
      garantias.forEach(g => {
        let techs = (g.tecnicos || []).filter(t => t.nome);
        if (techs.length === 0) techs = origemTechs;
        if (techs.length === 0) return;
        const valorGarantia = Number(g.valor_total) || 0;
        const valorPorTec = valorGarantia / techs.length;
        techs.forEach(tec => {
          garantirTecnico(tec.nome);
          acumPorTecnico[tec.nome].valorBruto -= valorPorTec;
          acumPorTecnico[tec.nome].servicos.push({
            atendimentoId: a.id,
            numeroOS: a.numero_os,
            placa: a.placa,
            cliente: a.cliente_nome,
            servico: `↩ Retorno/Garantia — ${g.nome || 'Serviço'} (OS origem #${a.atendimento_origem_numero || '?'})`,
            quantidade: 1,
            valorTotal: -valorGarantia,
            valorTecnico: -valorPorTec,
            data: a.data_entrada || a.created_date,
            dataExecucao: a.data_entrada || a.created_date,
            isGarantia: true,
            tecnicoId: tec.id || tec.nome,
            tecnicoNome: tec.nome,
          });
        });

        (transferenciasPorAtendimento[a.id] || [])
          .filter(tr => tr.servico_key === g.key)
          .forEach(tr => {
            const nomeDestino = tr.tecnico_destino_nome;
            const valorTransferido = Number(tr.valor) || 0;
            if (!nomeDestino || valorTransferido === 0) return;
            garantirTecnico(nomeDestino);
            acumPorTecnico[nomeDestino].valorBruto += valorTransferido;
            acumPorTecnico[nomeDestino].servicos.push({
              atendimentoId: a.id,
              numeroOS: a.numero_os,
              placa: a.placa,
              cliente: a.cliente_nome,
              servico: `🔄 Produção transferida — ${g.nome || 'Serviço'} (OS origem #${a.atendimento_origem_numero || '?'})`,
              quantidade: 1,
              valorTotal: valorTransferido,
              valorTecnico: valorTransferido,
              data: a.data_entrada || a.created_date,
              dataExecucao: a.data_entrada || a.created_date,
              isTransferencia: true,
              tecnicoId: tr.tecnico_destino_id || nomeDestino,
              tecnicoNome: nomeDestino,
              transferidoDe: tr.tecnico_origem_nome || '',
            });
          });
      });
      Object.entries(acumPorTecnico).forEach(([nome, dados]) => {
        if (!tecnicos[nome]) {
          tecnicos[nome] = { nome, qtdAtendimentos: 0, valorBrutoTotal: 0, valorLiquidoTotal: 0, atendimentosConcluidos: 0, servicos: [] };
        }
        tecnicos[nome].valorBrutoTotal += dados.valorBruto;
        tecnicos[nome].valorLiquidoTotal += dados.valorBruto * fatorLiquido;
        tecnicos[nome].servicos.push(...dados.servicos);
      });
      return;
    }

    // Execução de encomenda: o técnico que instala a peça encomendada recebe o valor da peça menos o custo
    if (a.execucao_encomenda) {
      (a.itens_encomenda || []).filter(it => it.nome).forEach(it => {
        const valorPeca = Number(it.valor_total) || 0;
        const custoPeca = Number(it.custo) || 0;
        const liquido = valorPeca - custoPeca;
        const techs = tecnicosResponsaveis;
        if (techs.length === 0) return;
        const valorPorTec = (liquido * razaoPagamento) / techs.length;
        techs.forEach(tec => {
          garantirTecnico(tec.nome);
          acumPorTecnico[tec.nome].valorBruto += valorPorTec;
          acumPorTecnico[tec.nome].servicos.push({
            atendimentoId: a.id,
            numeroOS: a.numero_os,
            placa: a.placa,
            cliente: a.cliente_nome,
            servico: `📦 Execução de encomenda — ${it.nome} (OS origem #${it.atendimento_origem_numero || '?'})`,
            quantidade: 1,
            valorTotal: liquido * razaoPagamento,
            valorTecnico: valorPorTec,
            data: a.data_entrada || a.created_date,
            dataExecucao: a.data_entrada || a.created_date,
            isEncomenda: true,
            tecnicoId: tec.id || tec.nome,
            tecnicoNome: tec.nome,
          });
        });
      });
      Object.entries(acumPorTecnico).forEach(([nome, dados]) => {
        if (!tecnicos[nome]) {
          tecnicos[nome] = { nome, qtdAtendimentos: 0, valorBrutoTotal: 0, valorLiquidoTotal: 0, atendimentosConcluidos: 0, servicos: [] };
        }
        tecnicos[nome].valorBrutoTotal += dados.valorBruto;
        tecnicos[nome].valorLiquidoTotal += dados.valorBruto * fatorLiquido;
        tecnicos[nome].servicos.push(...dados.servicos);
      });
      return;
    }

    if (itensComSource.length === 0) {
      const valorPorTec = (valorBrutoAtendimento * razaoPagamento) / tecnicosResponsaveis.length;
      tecnicosResponsaveis.forEach(t => {
        garantirTecnico(t.nome);
        acumPorTecnico[t.nome].valorBruto += valorPorTec;
        acumPorTecnico[t.nome].servicos.push({
          atendimentoId: a.id, numeroOS: a.numero_os, placa: a.placa,
          cliente: a.cliente_nome, servico: 'Atendimento geral',
          valorTecnico: valorPorTec, data: a.data_entrada || a.created_date,
          dataExecucao: a.data_entrada || a.created_date,
        });
      });
    } else {
      itensComSource.forEach(({ item, source, index }) => {
        const temTecnicosItem = item.tecnicos?.length > 0;
        const tecnicosItem = temTecnicosItem ? item.tecnicos : tecnicosResponsaveis;
        const valorItem = Number(item.valor_total) || 0;
        const valorPorTec = (valorItem * razaoPagamento) / tecnicosItem.length;
        const nomesTecnicosItem = tecnicosItem.map(t => t.nome);

        tecnicosItem.forEach(tec => {
          garantirTecnico(tec.nome);
          acumPorTecnico[tec.nome].valorBruto += valorPorTec;
          acumPorTecnico[tec.nome].servicos.push({
            atendimentoId: a.id,
            numeroOS: a.numero_os,
            placa: a.placa,
            cliente: a.cliente_nome,
            servico: item.nome,
            quantidade: item.quantidade || 1,
            valorTotal: valorItem * razaoPagamento,
            valorTecnico: valorPorTec,
            compartilhadoCom: tecnicosItem.length > 1
              ? nomesTecnicosItem.filter(n => n !== tec.nome).join(', ')
              : null,
            data: a.data_entrada || a.created_date,
            dataExecucao: item.data_execucao || a.data_entrada || a.created_date,
            dataExecucaoInput: item.data_execucao || '',
            itemSource: source,
            itemIndex: index,
            tecnicoId: tec.id || tec.nome,
            tecnicoNome: tec.nome,
          });
        });
      });
    }

    Object.entries(acumPorTecnico).forEach(([nome, dados]) => {
      if (!tecnicos[nome]) {
        tecnicos[nome] = { nome, qtdAtendimentos: 0, valorBrutoTotal: 0, valorLiquidoTotal: 0, atendimentosConcluidos: 0, servicos: [] };
      }
      tecnicos[nome].qtdAtendimentos++;
      tecnicos[nome].valorBrutoTotal += dados.valorBruto;
      tecnicos[nome].valorLiquidoTotal += dados.valorBruto * fatorLiquido;
      if (a.status === 'concluido') tecnicos[nome].atendimentosConcluidos++;
      tecnicos[nome].servicos.push(...dados.servicos);
    });
  });

  return Object.values(tecnicos).sort((a, b) => b.valorLiquidoTotal - a.valorLiquidoTotal);
}

// ---------- Utilidades de período e análise ----------

export const fmtMoeda = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtPct = (v) => `${(Number(v) || 0) > 0 ? '+' : ''}${(Number(v) || 0).toFixed(1).replace('.', ',')}%`;

export const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const dataBR = (iso) => {
  if (!iso) return '';
  const [a, m, d] = String(iso).slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
};

const parseData = (valor) => {
  if (!valor) return null;
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return new Date(valor + 'T12:00:00');
  const d = new Date(valor);
  return isNaN(d) ? null : d;
};

export function filtrarAtendimentosPorPeriodo(atendimentos = [], inicioStr, fimStr) {
  if (!inicioStr || !fimStr) return [];
  const ini = new Date(inicioStr + 'T00:00:00');
  const fim = new Date(fimStr + 'T23:59:59');
  if (isNaN(ini) || isNaN(fim)) return [];
  return (atendimentos || []).filter((a) => {
    const d = parseData(a.data_entrada || a.created_date);
    if (!d) return false;
    return d >= ini && d <= fim;
  });
}

export function calcularPeriodoAnterior(inicioStr, fimStr) {
  if (!inicioStr || !fimStr) return { inicio: '', fim: '', dias: 0 };
  const ini = new Date(inicioStr + 'T12:00:00');
  const fim = new Date(fimStr + 'T12:00:00');
  if (isNaN(ini) || isNaN(fim) || fim < ini) return { inicio: '', fim: '', dias: 0 };
  const dias = Math.max(1, Math.round((fim - ini) / 86400000) + 1);
  const prevFim = new Date(ini);
  prevFim.setDate(prevFim.getDate() - 1);
  const prevIni = new Date(prevFim);
  prevIni.setDate(prevIni.getDate() - (dias - 1));
  return { inicio: isoLocal(prevIni), fim: isoLocal(prevFim), dias };
}

const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function gerarBuckets(inicioStr, fimStr) {
  if (!inicioStr || !fimStr) return [];
  const ini = new Date(inicioStr + 'T12:00:00');
  const fim = new Date(fimStr + 'T12:00:00');
  if (isNaN(ini) || isNaN(fim) || fim < ini) return [];
  const dias = Math.max(1, Math.round((fim - ini) / 86400000) + 1);
  const buckets = [];
  const add = (start, end, label) => buckets.push({ inicio: start, fim: end, label });

  if (dias <= 14) {
    const d = new Date(ini);
    d.setHours(0, 0, 0, 0);
    while (d <= fim) {
      const start = new Date(d); start.setHours(0, 0, 0, 0);
      const end = new Date(d); end.setHours(23, 59, 59, 999);
      add(start, end, `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
      d.setDate(d.getDate() + 1);
    }
  } else if (dias <= 120) {
    let start = new Date(ini);
    start.setHours(0, 0, 0, 0);
    while (start <= fim) {
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      const endReal = end > fim ? new Date(fim) : end;
      add(new Date(start), endReal, `${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')}`);
      const next = new Date(start);
      next.setDate(next.getDate() + 7);
      next.setHours(0, 0, 0, 0);
      start = next;
    }
  } else {
    let cursor = new Date(ini.getFullYear(), ini.getMonth(), 1, 12);
    while (cursor <= fim) {
      const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1, 0, 0, 0);
      const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);
      add(start, end, `${MESES_ABREV[cursor.getMonth()]}/${String(cursor.getFullYear()).slice(2)}`);
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1, 12);
    }
  }
  return buckets;
}

export function evolucaoPorBuckets(servicosAtuais = [], servicosAnteriores = [], bucketsAtuais = [], bucketsAnteriores = []) {
  const somar = (servicos, buckets) => {
    const valores = buckets.map(() => 0);
    (servicos || []).forEach((srv) => {
      const d = parseData(srv.dataExecucao || srv.data || srv.dataExecucaoInput);
      if (!d) return;
      const idx = buckets.findIndex((b) => d >= b.inicio && d <= b.fim);
      if (idx >= 0) valores[idx] += Number(srv.valorTecnico) || 0;
    });
    return valores;
  };
  const atuais = somar(servicosAtuais, bucketsAtuais);
  const anteriores = somar(servicosAnteriores, bucketsAnteriores);
  return bucketsAtuais.map((b, i) => ({
    name: b.label,
    Atual: Number((atuais[i] || 0).toFixed(2)),
    Anterior: Number((anteriores[i] || 0).toFixed(2)),
  }));
}

export function classificarVariacao({ variacao, temAtual, temAnterior }) {
  if (!temAtual && !temAnterior) return { chave: 'sem_producao', label: 'Sem produção', cor: 'slate' };
  if (!temAnterior && temAtual) return { chave: 'sem_base', label: 'Sem base anterior', cor: 'blue' };
  if (!temAtual && temAnterior) return { chave: 'queda_forte', label: 'Queda significativa', cor: 'red' };
  const v = Number(variacao) || 0;
  if (v <= -20) return { chave: 'queda_forte', label: 'Queda significativa', cor: 'red' };
  if (v < -5) return { chave: 'queda_moderada', label: 'Queda moderada', cor: 'orange' };
  if (v <= 5) return { chave: 'estavel', label: 'Estável', cor: 'slate' };
  if (v < 20) return { chave: 'crescimento_moderado', label: 'Crescimento moderado', cor: 'green' };
  return { chave: 'crescimento_forte', label: 'Crescimento significativo', cor: 'green' };
}

export function gerarLaudo({ nome, atual = {}, anterior = {}, variacao = null, mediaEquipe = 0, posicao = null, totalTecnicos = 0, totalEquipe = 0, labelPeriodo = '', labelAnterior = '' }) {
  const valorAtual = Number(atual.valorLiquidoTotal) || 0;
  const valorAnterior = Number(anterior.valorLiquidoTotal) || 0;
  const atendsAtual = Number(atual.qtdAtendimentos) || 0;
  const atendsAnterior = Number(anterior.qtdAtendimentos) || 0;
  const temAtual = valorAtual > 0 || atendsAtual > 0;
  const temAnterior = valorAnterior > 0 || atendsAnterior > 0;
  const classificacao = classificarVariacao({ variacao, temAtual, temAnterior });
  const paragrafos = [];
  const ticketAtual = atendsAtual > 0 ? valorAtual / atendsAtual : 0;
  const ticketAnterior = atendsAnterior > 0 ? valorAnterior / atendsAnterior : 0;

  if (temAtual) {
    const servicos = Array.isArray(atual.servicos) ? atual.servicos.length : 0;
    paragrafos.push(`No período de ${labelPeriodo}, ${nome} realizou ${atendsAtual} atendimento(s) (${Number(atual.atendimentosConcluidos) || 0} concluído(s)) e ${servicos} lançamento(s) de serviço, com produção líquida de ${fmtMoeda(valorAtual)} (bruta de ${fmtMoeda(atual.valorBrutoTotal)}) e ticket médio de ${fmtMoeda(ticketAtual)} por atendimento.`);
  } else {
    paragrafos.push(`No período de ${labelPeriodo}, ${nome} não registrou produção.`);
  }

  if (temAtual && temAnterior) {
    const delta = valorAtual - valorAnterior;
    const variacaoTexto = Math.abs(Number(variacao) || 0) <= 5
      ? `a produção ficou estável, com variação de ${fmtPct(variacao)}`
      : (Number(variacao) || 0) < 0
        ? `houve uma queda de produtividade de ${Math.abs(Number(variacao)).toFixed(1).replace('.', ',')}%`
        : `houve um crescimento de produtividade de ${Number(variacao).toFixed(1).replace('.', ',')}%`;
    paragrafos.push(`Em comparação ao período anterior (${labelAnterior}), quando a produção líquida foi de ${fmtMoeda(valorAnterior)}, ${variacaoTexto} (${fmtMoeda(Math.abs(delta))} ${delta < 0 ? 'a menos' : delta > 0 ? 'a mais' : 'de diferença'}).`);
    if (atendsAnterior !== atendsAtual) {
      const varAtend = atendsAnterior > 0 ? ((atendsAtual - atendsAnterior) / atendsAnterior) * 100 : null;
      paragrafos.push(`O número de atendimentos passou de ${atendsAnterior} para ${atendsAtual}${varAtend == null ? '' : ` (${fmtPct(varAtend)})`}.`);
    }
    if (ticketAnterior > 0) {
      const varTicket = ((ticketAtual - ticketAnterior) / ticketAnterior) * 100;
      if (Math.abs(varTicket) >= 5) {
        paragrafos.push(`O ticket médio por atendimento passou de ${fmtMoeda(ticketAnterior)} para ${fmtMoeda(ticketAtual)} (${fmtPct(varTicket)}).`);
      }
    }
  } else if (temAtual && !temAnterior) {
    paragrafos.push(`Não havia produção registrada no período anterior (${labelAnterior}), portanto não há base para calcular variação percentual; o volume atual representa o início do acompanhamento deste colaborador.`);
  } else if (!temAtual && temAnterior) {
    paragrafos.push(`O colaborador registrou produção líquida de ${fmtMoeda(valorAnterior)} no período anterior (${labelAnterior}), mas não registrou produção no período atual, o que caracteriza queda de 100% da produtividade.`);
  } else {
    paragrafos.push('Não há produção registrada em nenhum dos dois períodos analisados.');
  }

  if (temAtual && totalEquipe > 0 && mediaEquipe > 0) {
    const participacao = (valorAtual / totalEquipe) * 100;
    const diferencaMedia = ((valorAtual - mediaEquipe) / mediaEquipe) * 100;
    const comparacaoMedia = Math.abs(diferencaMedia) < 1
      ? `está em linha com a média da equipe (${fmtMoeda(mediaEquipe)})`
      : `está ${diferencaMedia > 0 ? 'acima' : 'abaixo'} da média da equipe (${fmtMoeda(mediaEquipe)}) em ${Math.abs(diferencaMedia).toFixed(1).replace('.', ',')}%`;
    const posicaoTexto = posicao && totalTecnicos > 0 ? ` Ocupa a ${posicao}ª posição entre ${totalTecnicos} colaborador(es) com produção no período.` : '';
    paragrafos.push(`A produção representa ${participacao.toFixed(1).replace('.', ',')}% do total da equipe no período (${fmtMoeda(totalEquipe)}) e ${comparacaoMedia}.${posicaoTexto}`);
  }

  const conclusoes = {
    queda_forte: 'Conclusão: o colaborador apresentou queda significativa de produtividade no período. Recomenda-se acompanhamento individual, revisão da distribuição de serviços e identificação das causas (afastamentos, faltas, dificuldade técnica ou baixa demanda).',
    queda_moderada: 'Conclusão: houve retração moderada da produtividade. Recomenda-se acompanhamento preventivo e verificação da distribuição de serviços no período.',
    estavel: 'Conclusão: o desempenho se manteve estável em relação ao período anterior.',
    crescimento_moderado: 'Conclusão: o colaborador apresentou evolução positiva de produtividade no período.',
    crescimento_forte: 'Conclusão: o colaborador apresentou crescimento significativo de produtividade, destacando-se em relação ao período anterior.',
    sem_base: 'Conclusão: colaborador com produção no período sem base comparativa anterior; recomenda-se acompanhar a evolução nos próximos períodos.',
    sem_producao: 'Conclusão: não há produção a analisar nos períodos selecionados.',
  };
  paragrafos.push(conclusoes[classificacao.chave]);
  return { classificacao, paragrafos };
}