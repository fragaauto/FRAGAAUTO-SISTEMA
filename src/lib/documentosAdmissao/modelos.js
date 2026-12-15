import { EMPRESA } from '@/lib/disciplinar/tipos';
import {
  esc, v, fill, linha, sec, par, clausula, dataFmt, moeda, localData, cargo,
} from './html';

const qualificacao = (f, d) => `
  <p class="par"><b>EMPREGADOR:</b> ${EMPRESA.razao}, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${EMPRESA.cnpj}, com sede na ${EMPRESA.endereco}.</p>
  ${linha('EMPREGADO (nome completo)', f?.nome_completo)}
  <div class="grid2">${linha('RG', d.rg)}${linha('CPF', d.cpf)}</div>
  <div class="grid2">${linha('Data de nascimento', dataFmt(d.nascimento))}${linha('Cargo', cargo(f, d))}</div>
  <div class="grid2">${linha('Setor', d.setor)}${linha('Admissão', dataFmt(f?.data_admissao))}</div>
  ${linha('Endereço completo', d.endereco)}
`;

const ASSINANTES_CONTRATO = [
  { key: 'empregador', label: 'EMPREGADOR – AUTO PORTAS MONLEVADE LTDA' },
  { key: 'empregado', label: 'EMPREGADO – Nome legível e assinatura' },
  { key: 'testemunha1', label: 'TESTEMUNHA 1 – Nome legível e assinatura' },
  { key: 'testemunha2', label: 'TESTEMUNHA 2 – Nome legível e assinatura' },
];

const CAMPOS_IDENTIFICACAO = [
  { name: 'rg', label: 'RG' },
  { name: 'cpf', label: 'CPF' },
  { name: 'nascimento', label: 'Data de nascimento', type: 'date' },
  { name: 'cargo', label: 'Cargo / função' },
  { name: 'setor', label: 'Setor' },
  { name: 'endereco', label: 'Endereço completo', span: 2 },
];

const CAMPOS_CONTRATO = [
  { name: 'data_documento', label: 'Data do documento', type: 'date' },
  { name: 'inicio', label: 'Início do contrato', type: 'date' },
  { name: 'salario', label: 'Salário (R$)', type: 'money' },
  { name: 'salario_extenso', label: 'Salário por extenso' },
  ...CAMPOS_IDENTIFICACAO,
];

const ITENS_INTEGRACAO = [
  'Contrato de trabalho (via do colaborador)',
  'Regulamento Interno de Conduta e Procedimentos',
  'Plano de Cargos, Carreira e Salários (PCCS)',
  'Política de Privacidade e LGPD',
  'Ficha de Entrega de EPI (itens entregues e instruções de uso)',
  'Ficha de Entrega de Uniforme',
  'Orientação sobre controle de ponto e jornada de trabalho',
  'Treinamento de segurança no trabalho (NR-1 – básico)',
  'Apresentação das instalações e equipe',
  'Orientação sobre o sistema de ordens de serviço',
  'Informação sobre o canal de denúncia anônimo',
  'Orientação sobre postura com clientes e hierarquia',
  'Orientação Sobre Escala de Trabalho, Horários e Folgas',
];

const ITENS_EPI = [
  'Calçado de segurança (bico de aço) – Par',
  'Luvas de proteção mecânica – Par',
  'Óculos de segurança transparente',
  'Protetor auricular tipo plug',
  'Máscara PFF2 / Respirador',
  'Luvas isolantes elétricas (instaladores)',
  'Outros: ______________________________',
  'Outros: ______________________________',
];

const ITENS_UNIFORME = [
  'Camiseta/Camisa polo com logo',
  'Calça de trabalho',
  'Jaleco / Macacão',
  'Boné / Touca',
  'Crachá de identificação',
  'Outros: ______________________________',
];

const tabelaEntregas = (colunas, linhas, larguras) => `
  <table class="itens">
    <tr>${colunas.map((c, i) => `<th style="width:${larguras[i]}">${c}</th>`).join('')}</tr>
    ${linhas.map((l) => `<tr>${l.map((celula) => `<td>${celula}</td>`).join('')}</tr>`).join('')}
  </table>
`;

const assinaturaColaborador = (labelColaborador, labelResponsavel) => [
  { key: 'colaborador', label: labelColaborador },
  { key: 'responsavel', label: labelResponsavel },
];

export const MODELOS = {
  contrato_indeterminado: {
    key: 'contrato_indeterminado',
    titulo: 'CONTRATO INDIVIDUAL DE TRABALHO',
    subtitulo: 'Por prazo indeterminado',
    assinantes: ASSINANTES_CONTRATO,
    campos: CAMPOS_CONTRATO,
    corpo: (f, d) => `
      ${sec('', 'Qualificação das partes', qualificacao(f, d))}
      ${sec('', 'Cláusulas e condições', `
        ${clausula(1, 'OBJETO', `O EMPREGADOR contrata o EMPREGADO para exercer a função de ${fill(cargo(f, d))}, conforme Plano de Cargos, Carreira e Salários da empresa.`)}
        ${clausula(2, 'VIGÊNCIA', `O presente contrato tem início em ${fill(dataFmt(d.inicio), '___/___/______')}, por prazo indeterminado, nos termos do art. 443 da CLT.`)}
        ${clausula(3, 'REMUNERAÇÃO', `O EMPREGADO receberá salário mensal de R$ ${fill(moeda(d.salario), '________________')} (${fill(d.salario_extenso, '______________________________________')}), pago em duas parcelas: um adiantamento ao final do mês e o pagamento no início do mês.`)}
        ${clausula(4, 'JORNADA DE TRABALHO', 'A jornada será de 42 horas semanais, distribuídas conforme escala definida pela empresa, respeitado o intervalo intrajornada de no mínimo 1 hora.')}
        ${clausula(5, 'LOCAL DE TRABALHO', 'O trabalho será prestado na sede da empresa ou em locais indicados pelo EMPREGADOR em decorrência de diferentes demandas, podendo haver alteração mediante acordo.')}
        ${clausula(6, 'FÉRIAS', 'O EMPREGADO terá direito a férias anuais de 30 dias, conforme arts. 129 a 153 da CLT, com acréscimo de 1/3 constitucional.')}
        ${clausula(7, '13º SALÁRIO', 'O EMPREGADO fará jus ao 13º salário, nos termos da Lei nº 4.090/1962.')}
        ${clausula(8, 'FGTS', 'O EMPREGADOR recolherá o FGTS à alíquota legal sobre a remuneração do EMPREGADO.')}
        ${clausula(9, 'CONFIDENCIALIDADE', 'O EMPREGADO compromete-se a manter sigilo sobre informações internas, dados de clientes, processos e métodos da empresa, durante e após o vínculo empregatício, sob pena de justa causa e responsabilidade civil.')}
        ${clausula(10, 'REGULAMENTO INTERNO', 'O EMPREGADO declara ter recebido, lido e aceito o Regulamento Interno de Conduta e Procedimentos da empresa.')}
        ${clausula(11, 'LGPD', 'O EMPREGADO autoriza o tratamento de seus dados pessoais pela empresa, exclusivamente para fins trabalhistas, fiscais e operacionais, nos termos da Lei nº 13.709/2018.')}
        ${clausula(12, 'FORO', 'Fica eleito o foro da Comarca de João Monlevade/MG para dirimir quaisquer controvérsias oriundas deste contrato.')}
      `)}
      <p class="local">${localData(d.data_documento)}</p>
    `,
  },

  contrato_experiencia: {
    key: 'contrato_experiencia',
    titulo: 'CONTRATO INDIVIDUAL DE TRABALHO',
    subtitulo: 'Por prazo determinado – período de experiência',
    assinantes: ASSINANTES_CONTRATO,
    campos: [
      { name: 'data_documento', label: 'Data do documento', type: 'date' },
      { name: 'inicio', label: 'Início do contrato', type: 'date' },
      { name: 'termino', label: 'Término do contrato', type: 'date' },
      { name: 'dias', label: 'Duração (dias)' },
      { name: 'salario', label: 'Salário (R$)', type: 'money' },
      { name: 'salario_extenso', label: 'Salário por extenso' },
      ...CAMPOS_IDENTIFICACAO,
    ],
    corpo: (f, d) => `
      ${sec('', 'Qualificação das partes', qualificacao(f, d))}
      ${sec('', 'Cláusulas e condições', `
        ${clausula(1, 'OBJETO', `O EMPREGADOR contrata o EMPREGADO para exercer a função de ${fill(cargo(f, d))}, conforme Plano de Cargos, Carreira e Salários.`)}
        ${clausula(2, 'PRAZO E VIGÊNCIA', `O presente contrato de experiência terá duração de ${fill(d.dias, '______')} (${fill(d.dias, '________________')}) dias, com início em ${fill(dataFmt(d.inicio), '___/___/______')} e término em ${fill(dataFmt(d.termino), '___/___/______')}, podendo ser prorrogado, totalizando no máximo 90 dias, nos termos do art. 445, parágrafo único, da CLT. Caso não haja manifestação das partes ao término, o contrato converter-se-á em prazo indeterminado.`)}
        ${clausula(3, 'REMUNERAÇÃO', `O EMPREGADO receberá salário de R$ ${fill(moeda(d.salario), '________________')} (${fill(d.salario_extenso, '______________________________________')}), pago conforme política salarial da empresa.`)}
        ${clausula(4, 'JORNADA', 'A jornada será de 44 horas semanais, de acordo com escala definida pelo EMPREGADOR.')}
        ${clausula(5, 'RESCISÃO ANTECIPADA', 'Em caso de rescisão antecipada por qualquer das partes, será devida indenização correspondente à metade dos salários devidos até o término do contrato, nos termos do art. 479 e 480 da CLT.')}
        ${clausula(6, 'AVALIAÇÃO', 'Ao final do período de experiência, o EMPREGADOR avaliará o desempenho técnico e comportamental do EMPREGADO para decisão sobre contratação definitiva.')}
        ${clausula(7, 'REGULAMENTO INTERNO', 'O EMPREGADO declara ter recebido e aceito o Regulamento Interno de Conduta e Procedimentos.')}
        ${clausula(8, 'CONFIDENCIALIDADE', 'O EMPREGADO compromete-se a manter sigilo sobre informações internas durante e após o vínculo empregatício.')}
        ${clausula(9, 'LGPD', 'O EMPREGADO autoriza o tratamento de seus dados pessoais nos termos da Lei nº 13.709/2018.')}
        ${clausula(10, 'FORO', 'Foro da Comarca de João Monlevade/MG.')}
      `)}
      <p class="local">${localData(d.data_documento)}</p>
    `,
  },

  contrato_temporario: {
    key: 'contrato_temporario',
    titulo: 'CONTRATO DE TRABALHO TEMPORÁRIO',
    subtitulo: 'Lei nº 6.019/1974 – Modalidade direta',
    assinantes: [
      { key: 'empregador', label: 'TOMADOR – AUTO PORTAS MONLEVADE LTDA' },
      { key: 'empregado', label: 'TRABALHADOR TEMPORÁRIO – Nome legível e assinatura' },
      { key: 'testemunha1', label: 'TESTEMUNHA 1 – Nome legível e assinatura' },
      { key: 'testemunha2', label: 'TESTEMUNHA 2 – Nome legível e assinatura' },
    ],
    campos: [
      { name: 'data_documento', label: 'Data do documento', type: 'date' },
      { name: 'inicio', label: 'Início do contrato', type: 'date' },
      { name: 'termino', label: 'Término do contrato', type: 'date' },
      { name: 'dias', label: 'Duração (dias)' },
      { name: 'salario', label: 'Remuneração (R$)', type: 'money' },
      { name: 'salario_extenso', label: 'Remuneração por extenso' },
      ...CAMPOS_IDENTIFICACAO,
    ],
    corpo: (f, d) => `
      ${sec('', 'Qualificação das partes', `
        <p class="par"><b>TOMADOR DE SERVIÇOS:</b> ${EMPRESA.razao}, pessoa jurídica de direito privado, CNPJ nº ${EMPRESA.cnpj}, ${EMPRESA.endereco}.</p>
        ${linha('TRABALHADOR TEMPORÁRIO (nome completo)', f?.nome_completo)}
        <div class="grid2">${linha('RG', d.rg)}${linha('CPF', d.cpf)}</div>
        <div class="grid2">${linha('Data de nascimento', dataFmt(d.nascimento))}${linha('Função a ser exercida', cargo(f, d))}</div>
        ${linha('Endereço completo', d.endereco)}
      `)}
      ${sec('', 'Cláusulas e condições', `
        ${clausula(1, 'OBJETO E MOTIVO', 'O presente contrato é celebrado para atender necessidade transitória de substituição de pessoal regular ou acréscimo extraordinário de serviços, nos termos do art. 2º da Lei nº 6.019/1974.')}
        ${clausula(2, 'PRAZO', `O contrato terá duração de ${fill(d.dias, '______')} dias, com início em ${fill(dataFmt(d.inicio), '___/___/______')} e término em ${fill(dataFmt(d.termino), '___/___/______')}, podendo ser prorrogado até o limite de 180 dias (art. 10, §1º da Lei nº 6.019/1974), ou 270 dias em casos justificados.`)}
        ${clausula(3, 'REMUNERAÇÃO', `O trabalhador receberá remuneração de R$ ${fill(moeda(d.salario), '________________')} (${fill(d.salario_extenso, '______________________________________')}) proporcionais ao período trabalhado.`)}
        ${clausula(4, 'JORNADA', 'A jornada será equivalente à dos trabalhadores efetivos da mesma função, garantida a equivalência salarial, nos termos do art. 12 da Lei nº 6.019/1974.')}
        ${clausula(5, 'DIREITOS ASSEGURADOS', 'São garantidos ao trabalhador temporário: remuneração equivalente à dos empregados da empresa; jornada de oito horas; férias proporcionais; décimo terceiro salário proporcional; repouso semanal remunerado; seguro contra acidente do trabalho; proteção previdenciária (INSS e FGTS); e demais direitos previstos em lei.')}
        ${clausula(6, 'SEGURANÇA E SAÚDE', 'O trabalhador temporário receberá treinamento e EPIs necessários ao exercício seguro de suas atividades.')}
        ${clausula(7, 'CONFIDENCIALIDADE', 'O trabalhador compromete-se a não divulgar informações internas da empresa durante e após o período de prestação de serviços.')}
        ${clausula(8, 'RESCISÃO', 'O contrato extingue-se pelo término do prazo. Em caso de rescisão antecipada injustificada, serão devidas as verbas legalmente previstas.')}
        ${clausula(9, 'LGPD', 'O trabalhador autoriza o tratamento de seus dados pessoais exclusivamente para fins do presente contrato, nos termos da Lei nº 13.709/2018.')}
        ${clausula(10, 'FORO', 'Foro da Comarca de João Monlevade/MG para dirimir controvérsias.')}
      `)}
      <p class="local">${localData(d.data_documento)}</p>
    `,
  },

  termo_integracao: {
    key: 'termo_integracao',
    titulo: 'TERMO DE INTEGRAÇÃO E CIÊNCIA DO COLABORADOR',
    subtitulo: 'Onboarding – Declaração de recebimento e orientação',
    nota: 'Este termo comprova a entrega e a ciência do Regulamento Interno de Conduta, do PCCS, da Política de Privacidade e LGPD e das demais orientações de integração.',
    assinantes: assinaturaColaborador('COLABORADOR – Nome legível e assinatura', 'Responsável pela Integração – AUTO PORTAS MONLEVADE LTDA'),
    campos: [{ name: 'data_documento', label: 'Data do documento', type: 'date' }],
    corpo: (f, d) => `
      ${sec('', 'Identificação', `
        ${linha('Nome completo do colaborador', f?.nome_completo)}
        <div class="grid2">${linha('Cargo', cargo(f, d))}${linha('Data de admissão', dataFmt(f?.data_admissao))}</div>
      `)}
      ${sec('', 'Declaração de recebimento e ciência', `
        ${par(`O colaborador acima identificado declara, nesta data, ter recebido, lido e compreendido os seguintes documentos e orientações, ficando ciente das regras e normas da empresa ${EMPRESA.razao}:`)}
        ${tabelaEntregas(
          ['DOCUMENTO / ORIENTAÇÃO RECEBIDA', 'RECEBIDO', 'DATA'],
          ITENS_INTEGRACAO.map((item) => [esc(item), '☐ Sim', '___/___/______']),
          ['66%', '12%', '22%'],
        )}
        ${par('Declaro, ainda, que fui devidamente orientado sobre: (a) meus direitos e obrigações trabalhistas; (b) as normas internas da empresa; (c) os procedimentos de segurança e saúde no trabalho; (d) o plano de progressão de carreira. Estou ciente de que o descumprimento das normas internas poderá acarretar penalidades disciplinares, incluindo demissão por justa causa.')}
      `)}
      <p class="local">${localData(d.data_documento)}</p>
    `,
  },

  ficha_epi: {
    key: 'ficha_epi',
    titulo: 'FICHA DE CONTROLE E ENTREGA DE EPI',
    subtitulo: 'Equipamento de Proteção Individual – NR-6 / CLT Art. 166-167',
    nota: 'BASE LEGAL: O fornecimento de EPI é obrigação do empregador (CLT, art. 166). O empregado é obrigado a usar (art. 158, I). A recusa configura falta grave. O controle documentado afasta a responsabilidade civil do empregador.',
    assinantes: assinaturaColaborador('COLABORADOR – Nome legível e assinatura', 'Responsável pela entrega – AUTO PORTAS MONLEVADE LTDA'),
    campos: [{ name: 'data_documento', label: 'Data do documento', type: 'date' }],
    corpo: (f, d) => `
      ${sec('', 'Identificação do colaborador', `
        ${linha('Nome completo', f?.nome_completo)}
        <div class="grid2">${linha('Cargo / função', cargo(f, d))}${linha('Setor', d.setor)}</div>
        ${linha('Admissão', dataFmt(f?.data_admissao))}
      `)}
      ${sec('', 'Registro de entregas', `
        ${par('O colaborador declara ter recebido os EPIs abaixo, em perfeito estado de conservação, comprometendo-se a utilizá-los corretamente e a comunicar qualquer dano ou extravio imediatamente:')}
        ${tabelaEntregas(
          ['EPI / DESCRIÇÃO', 'CA Nº', 'QTD.', 'DATA', 'DEVOLUÇÃO / MOTIVO', 'ASSINATURA'],
          ITENS_EPI.map((item) => [esc(item), '', '', '___/___/______', '', '']),
          ['34%', '10%', '8%', '14%', '20%', '14%'],
        )}
      `)}
      ${sec('', 'Declaração do colaborador', `
        ${par('Declaro que recebi os EPIs listados acima, fui orientado sobre o uso correto de cada item, e estou ciente de que: (1) o uso é obrigatório durante as atividades de risco; (2) a recusa ou uso inadequado constitui falta grave; (3) sou responsável pela conservação dos equipamentos recebidos; (4) devo comunicar qualquer necessidade de substituição imediatamente.')}
      `)}
      <p class="local">${localData(d.data_documento)}</p>
    `,
  },

  ficha_uniforme: {
    key: 'ficha_uniforme',
    titulo: 'FICHA DE ENTREGA DE UNIFORMES',
    subtitulo: 'Controle de fardamento e identificação funcional',
    assinantes: assinaturaColaborador('COLABORADOR – Nome legível e assinatura', 'Responsável pela entrega – AUTO PORTAS MONLEVADE LTDA'),
    campos: [
      { name: 'data_documento', label: 'Data do documento', type: 'date' },
      { name: 'tamanho', label: 'Tamanho' },
    ],
    corpo: (f, d) => `
      ${sec('', 'Identificação do colaborador', `
        ${linha('Nome completo', f?.nome_completo)}
        <div class="grid2">${linha('Cargo', cargo(f, d))}${linha('Setor', d.setor)}</div>
        ${linha('Tamanho', d.tamanho)}
      `)}
      ${sec('', 'Itens entregues', tabelaEntregas(
        ['ITEM', 'QTD.', 'TAMANHO', 'DATA ENTREGA', 'ASSINATURA'],
        ITENS_UNIFORME.map((item) => [esc(item), '', '', '___/___/______', '']),
        ['38%', '10%', '14%', '20%', '18%'],
      ))}
      ${sec('', 'Declaração do colaborador', `
        ${par('O colaborador declara ter recebido os itens acima em bom estado e está ciente de que: (1) o uso do uniforme é obrigatório em horário de trabalho; (2) os itens deverão ser devolvidos em caso de desligamento; (3) danos causados por mau uso poderão ensejar desconto salarial (CLT, art. 462).')}
      `)}
      <p class="local">${localData(d.data_documento)}</p>
    `,
  },
};

// Quais modelos podem ser gerados a partir de cada item do checklist de admissão
export const MODELOS_POR_CHECKLIST = {
  contrato: ['contrato_indeterminado', 'contrato_experiencia', 'contrato_temporario'],
  regulamento: ['termo_integracao'],
  integracao: ['termo_integracao'],
  recebimento_documentos: ['termo_integracao'],
  epi: ['ficha_epi'],
  uniforme: ['ficha_uniforme'],
};

export const modelosDoItem = (itemKey) => MODELOS_POR_CHECKLIST[itemKey] || [];

export function valoresIniciais(funcionario) {
  return {
    cpf: funcionario?.cpf || '',
    rg: funcionario?.rg || '',
    nascimento: funcionario?.data_nascimento ? String(funcionario.data_nascimento).slice(0, 10) : '',
    endereco: funcionario?.endereco || '',
    cargo: funcionario?.funcao_nome || '',
    setor: funcionario?.setor || '',
  };
}