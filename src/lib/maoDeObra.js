export const TIPO_PECA = 'peca';
export const TIPO_MAO_DE_OBRA = 'mao_de_obra';

// Detecta nomes como "MO- TROCA...", "M.O.", "MÃO DE OBRA ...", "MAO DE OBRA ..."
export const nomePareceMaoDeObra = (nome) =>
  /(^|[^a-zà-ú])m\.?\s?o\.?([^a-zà-ú]|$)|m[ãa]o\s+de\s+obra/i.test(nome || '');

export const ehMaoDeObra = (produto) => produto?.tipo_item === TIPO_MAO_DE_OBRA;

// Valor configurado para 60 minutos de mão de obra
export const horaTecnicaDe = (config) => Number(config?.valor_hora_tecnica) || 0;

// tempo em MINUTOS: valor = (minutos / 60) x valor de 60 minutos, arredondado para cima de 5 em 5
export const calcularValorMaoDeObra = (tempoMinutos, valor60Min) => {
  const t = Number(tempoMinutos) || 0;
  const h = Number(valor60Min) || 0;
  const bruto = (t / 60) * h;
  if (bruto <= 0) return 0;
  return Math.ceil(bruto / 5) * 5;
};

// Preço unitário de um produto (considera variação, mão de obra por tempo x hora técnica e faixa de preço)
export const valorUnitarioProduto = (produto, variacao, valorHoraTecnica = 0) => {
  if (!produto) return 0;
  if (variacao) {
    return Number(variacao.usar_faixa_preco ? (variacao.valor_minimo ?? variacao.valor) : variacao.valor) || 0;
  }
  if (ehMaoDeObra(produto)) {
    const tempo = Number(produto.tempo_horas) || 0;
    if (!produto.valor_manual && tempo > 0 && Number(valorHoraTecnica) > 0) {
      return calcularValorMaoDeObra(tempo, valorHoraTecnica);
    }
    return Number(produto.valor) || 0;
  }
  return Number(produto.usar_faixa_preco ? (produto.valor_minimo ?? produto.valor) : produto.valor) || 0;
};

export const itemEhMaoDeObra = (item, produto) =>
  item?.tipo_item === TIPO_MAO_DE_OBRA || ehMaoDeObra(produto);

// Campos de tipo/tempo a gravar no item do atendimento
export const camposTempoItem = (produto) => ehMaoDeObra(produto)
  ? { tipo_item: TIPO_MAO_DE_OBRA, tempo_horas: Number(produto.tempo_horas) || 0 }
  : { tipo_item: TIPO_PECA };

// Mão de obra vinculada a uma peça (quando existir e estiver ativa)
export const maoDeObraVinculada = (produto, produtos = []) => {
  if (!produto?.mao_de_obra_id || ehMaoDeObra(produto)) return null;
  return (produtos || []).find((p) => p.id === produto.mao_de_obra_id && p.ativo !== false) || null;
};

export const montarSugestaoMaoDeObra = (produto, produtos, valorHoraTecnica) => {
  const labor = maoDeObraVinculada(produto, produtos);
  if (!labor) return null;
  return {
    pecaNome: produto.nome,
    labor,
    tempo: Number(labor.tempo_horas) || 0,
    valor: valorUnitarioProduto(labor, null, valorHoraTecnica),
  };
};