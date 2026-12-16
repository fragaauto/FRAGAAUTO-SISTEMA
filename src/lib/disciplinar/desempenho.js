export const NOTAS_DESEMPENHO = [
  { valor: '1', label: 'Insatisfatório' },
  { valor: '2', label: 'Regular' },
  { valor: '3', label: 'Bom' },
  { valor: '4', label: 'Muito Bom' },
  { valor: '5', label: 'Excelente' },
];

export const CRITERIOS_DESEMPENHO = [
  {
    grupo: 'Pontualidade e Assiduidade',
    itens: [
      { key: 'frequencia', label: 'Frequência ao trabalho (ausências no período)' },
      { key: 'pontualidade', label: 'Pontualidade no horário de entrada e retorno' },
    ],
  },
  {
    grupo: 'Desempenho Técnico',
    itens: [
      { key: 'qualidade', label: 'Qualidade técnica dos serviços executados' },
      { key: 'produtividade', label: 'Agilidade e produtividade' },
      { key: 'conhecimento', label: 'Conhecimento técnico aplicado à função' },
      { key: 'organizacao', label: 'Organização do posto de trabalho' },
    ],
  },
  {
    grupo: 'Conduta e Disciplina',
    itens: [
      { key: 'normas', label: 'Cumprimento das normas do regulamento interno' },
      { key: 'epi', label: 'Uso correto de EPIs e uniforme' },
      { key: 'relacionamento', label: 'Relacionamento com colegas e superiores' },
      { key: 'clientes', label: 'Atendimento e postura com clientes' },
    ],
  },
  {
    grupo: 'Desenvolvimento e Aprendizado',
    itens: [
      { key: 'treinamentos', label: 'Participação em treinamentos internos' },
      { key: 'iniciativa', label: 'Iniciativa e proatividade' },
      { key: 'evolucao', label: 'Capacidade de evolução e aprendizado' },
    ],
  },
];

export const ITENS_DESEMPENHO = CRITERIOS_DESEMPENHO.flatMap((g) => g.itens);

export const RESULTADOS_DESEMPENHO = ['Insatisfatório', 'Regular', 'Bom', 'Muito Bom', 'Excelente'];

export const OPCOES_PROMOCAO = ['Sim', 'Não', 'Em avaliação'];

export function calcularDesempenho(criterios = {}) {
  const total = ITENS_DESEMPENHO.reduce((soma, item) => soma + (Number(criterios?.[item.key]?.nota) || 0), 0);
  const maximo = ITENS_DESEMPENHO.length * 5;
  const percentual = maximo ? Math.round((total / maximo) * 100) : 0;
  let classificacao = '';
  if (total > 0) {
    if (percentual < 50) classificacao = 'Insatisfatório';
    else if (percentual < 65) classificacao = 'Regular';
    else if (percentual < 80) classificacao = 'Bom';
    else if (percentual <= 90) classificacao = 'Muito Bom';
    else classificacao = 'Excelente';
  }
  return { total, maximo, percentual, classificacao };
}