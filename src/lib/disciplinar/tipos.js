export const EMPRESA = {
  razao: 'AUTO PORTAS MONLEVADE LTDA',
  cnpj: '12.680.212/0001-46',
  endereco: 'Av. Gentil Bicalho, 295, Carneirinhos, João Monlevade/MG – CEP: 35930-473',
  cidade: 'João Monlevade/MG',
};

export const ALINEAS_482 = [
  'a) Ato de improbidade',
  'b) Incontinência de conduta ou mau procedimento',
  'c) Negociação habitual por conta própria ou alheia sem permissão do empregador',
  'd) Condenação criminal do empregado',
  'e) Desídia no desempenho das respectivas funções',
  'f) Embriaguez habitual ou em serviço',
  'g) Violação de segredo da empresa',
  'h) Ato de indisciplina ou de insubordinação',
  'i) Abandono de emprego',
  'j) Ato lesivo da honra ou da boa fama praticado no serviço',
  'k) Prática constante de jogos de azar',
  'l) Perda da habilitação exigida para o exercício da profissão',
];

const MOTIVOS_ADVERTENCIA = [
  'Atraso',
  'Falta injustificada',
  'Uso indevido de celular / dispositivo eletrônico',
  'Descumprimento de norma interna',
  'Desrespeito / conduta inadequada',
  'Descumprimento de ordem / instrução',
  'Outro motivo',
];

const INFRACOES_ATA = [
  'Atraso / ausência injustificada',
  'Descumprimento de jornada',
  'Desobediência / insubordinação',
  'Desrespeito a colegas, superiores ou clientes',
  'Assédio moral / sexual / discriminação',
  'Abandono de posto / função',
  'Uso indevido de celular / eletrônicos',
  'Dano ou extravio de ferramenta / EPI',
  'Quebra de sigilo / confidencialidade',
  'Descumprimento do uniforme / EPI',
  'Tentativa de fraude ou desvio',
  'Outro',
];

const CLASSIFICACAO_OCORRENCIA = [
  'Insubordinação / desobediência a instrução de trabalho',
  'Desrespeito à hierarquia / conduta inadequada de comunicação',
  'Descumprimento de normas internas / procedimentos operacionais',
  'Atraso / ausência injustificada',
  'Outro',
];

const DELIBERACAO_OCORRENCIA = [
  'Arquivamento na pasta funcional para fins de histórico e acompanhamento de conduta.',
  'Encaminhamento para emissão de Notificação Disciplinar Formal (Advertência / Suspensão).',
  'Encaminhamento à assessoria jurídica / contábil para avaliação de falta grave.',
];

const PENALIDADES_ATA = [
  'Advertência verbal (1ª ocorrência)',
  'Advertência por escrito (emitir Termo específico)',
  'Suspensão disciplinar',
  'Encaminhamento para apuração de falta grave',
  'Demissão por justa causa (art. 482, CLT)',
  'Sem penalidade – ocorrência registrada para controle',
];

const DECISOES_INQUERITO = [
  'Justa causa confirmada – emitir Termo de Demissão por Justa Causa',
  'Falta grave não confirmada – arquivar inquérito',
  'Penalidade atenuada: Suspensão',
  'Penalidade atenuada: Advertência escrita',
];

const RECONHECIMENTO_ATA = [
  'Reconhece os fatos',
  'Não reconhece os fatos',
  'Recusa-se a assinar (o fato consta de testemunhas)',
];

const SIM_NAO = ['Sim', 'Não'];

const OPCOES_PROMOCAO = ['Sim', 'Não', 'Em avaliação'];

export const TIPOS_DISCIPLINARES = [
  {
    key: 'desempenho',
    titulo: 'Ficha de Avaliação de Desempenho',
    subtitulo: 'Avaliação Trimestral – Base para Progressão de Carreira',
    descricao: 'Avaliação por critérios com pontuação e plano de desenvolvimento',
    nota: 'Escala: 1 = Insatisfatório | 2 = Regular | 3 = Bom | 4 = Muito Bom | 5 = Excelente. A assinatura do colaborador indica ciência e não implica concordância.',
    assinantes: [
      { key: 'avaliador', label: 'AVALIADOR – Nome e assinatura' },
      { key: 'colaborador', label: 'COLABORADOR – Ciente (assinatura não implica concordância)' },
    ],
    campos: [
      { name: 'data', label: 'Data da avaliação', type: 'date' },
      { name: 'admissao', label: 'Data de admissão', type: 'date' },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'periodo_inicio', label: 'Período avaliado – de', type: 'date' },
      { name: 'periodo_fim', label: 'Período avaliado – até', type: 'date' },
      { name: 'avaliador', label: 'Avaliador (nome)', type: 'text' },
      { name: 'cargo_avaliador', label: 'Cargo do avaliador', type: 'text' },
      { name: 'criterios', label: 'Critérios de avaliação', type: 'criterios' },
      { name: 'pontos_fortes', label: 'Pontos fortes identificados', type: 'textarea', span: 2 },
      { name: 'pontos_desenvolver', label: 'Pontos a desenvolver', type: 'textarea', span: 2 },
      { name: 'metas_proximo_trimestre', label: 'Metas para o próximo trimestre', type: 'textarea', span: 2 },
      { name: 'elegivel_promocao', label: 'Elegível para promoção?', type: 'select', options: OPCOES_PROMOCAO },
    ],
  },
  {
    key: 'advertencia',
    titulo: 'Termo de Advertência Escrita',
    subtitulo: 'Documento de Aplicação de Medida Disciplinar',
    descricao: 'Atrasos, faltas e descumprimento de normas internas',
    nota: 'Este documento deve ser entregue ao colaborador em 2 (duas) vias. Uma via fica com a empresa, a outra é entregue ao colaborador. Em caso de recusa em assinar, colher assinatura de duas testemunhas.',
    assinantes: [
      { key: 'gestor', label: 'EMPREGADOR – AUTO PORTAS MONLEVADE LTDA' },
      { key: 'colaborador', label: 'COLABORADOR – Nome legível e assinatura' },
      { key: 'testemunha1', label: 'TESTEMUNHA (em caso de recusa de assinatura)' },
    ],
    campos: [
      { name: 'data', label: 'Data', type: 'date' },
      { name: 'admissao', label: 'Data de admissão', type: 'date' },
      { name: 'data_fato', label: 'Data do fato', type: 'date' },
      { name: 'hora_fato', label: 'Hora do fato', type: 'time' },
      { name: 'ocorrencia', label: 'Nª da ocorrência', type: 'text' },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'motivos', label: 'Motivos', type: 'checks', options: MOTIVOS_ADVERTENCIA, span: 2 },
      { name: 'motivo_detalhe', label: 'Detalhes dos motivos (datas, horários, circunstâncias)', type: 'textarea', span: 2 },
      { name: 'descricao_fato', label: 'Descrição do fato', type: 'textarea', span: 2, required: true },
      { name: 'manifestacao', label: 'Manifestação do colaborador (opcional)', type: 'textarea', span: 2 },
    ],
  },
  {
    key: 'suspensao',
    titulo: 'Termo de Suspensão Disciplinar',
    subtitulo: 'CLT, Art. 474 – Máximo 30 dias',
    descricao: 'Afastamento por dias e período definidos',
    assinantes: [
      { key: 'gestor', label: 'EMPREGADOR – AUTO PORTAS MONLEVADE LTDA' },
      { key: 'colaborador', label: 'COLABORADOR – Nome legível e assinatura' },
      { key: 'testemunha1', label: 'TESTEMUNHA (em caso de recusa de assinatura)' },
    ],
    campos: [
      { name: 'data', label: 'Data', type: 'date' },
      { name: 'admissao', label: 'Data de admissão', type: 'date' },
      { name: 'dias', label: 'Nº de dias', type: 'number' },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'periodo_inicio', label: 'Período – de', type: 'date' },
      { name: 'periodo_fim', label: 'Período – até', type: 'date' },
      { name: 'descricao_fato', label: 'Descrição do fato que motivou a suspensão', type: 'textarea', span: 2, required: true },
      { name: 'advertencias_anteriores', label: 'Advertências anteriores (nº e data)', type: 'text', span: 2 },
      { name: 'alinea', label: 'Alínea do art. 482', type: 'text' },
      { name: 'item_regulamento', label: 'Item do Regulamento Interno', type: 'text' },
    ],
  },
  {
    key: 'justa_causa',
    titulo: 'Termo de Demissão por Justa Causa',
    subtitulo: 'CLT, Art. 482 – Rescisão sem Ônus ao Empregador',
    descricao: 'Rescisão por falta grave apurada',
    nota: 'ATENÇÃO: A demissão por justa causa exige: (1) falta tipificada no art. 482 da CLT; (2) imediaticidade; (3) proporcionalidade; (4) oitiva do colaborador. A ausência desses requisitos expõe a empresa à reversão judicial.',
    assinantes: [
      { key: 'gestor', label: 'EMPREGADOR – AUTO PORTAS MONLEVADE LTDA' },
      { key: 'colaborador', label: 'COLABORADOR – Nome legível e assinatura' },
      { key: 'testemunha1', label: 'TESTEMUNHA 1' },
      { key: 'testemunha2', label: 'TESTEMUNHA 2' },
    ],
    campos: [
      { name: 'data', label: 'Data', type: 'date' },
      { name: 'admissao', label: 'Data de admissão', type: 'date' },
      { name: 'cpf', label: 'CPF', type: 'text' },
      { name: 'rg', label: 'RG', type: 'text' },
      { name: 'data_desligamento', label: 'Data de desligamento', type: 'date' },
      { name: 'salario', label: 'Salário (R$)', type: 'money' },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'alineas', label: 'Alínea(s) do art. 482 aplicada(s)', type: 'text', span: 2 },
      { name: 'conduta', label: 'Descrição sucinta da conduta praticada', type: 'textarea', span: 2, required: true },
      { name: 'datas_fatos', label: 'Data(s) do(s) fato(s)', type: 'text' },
      { name: 'saldo_salario_devida', label: 'Saldo de salário – devida?', type: 'select', options: SIM_NAO },
      { name: 'saldo_salario_valor', label: 'Saldo de salário (R$)', type: 'money' },
      { name: 'ferias_vencidas_devida', label: 'Férias vencidas + 1/3 – devida?', type: 'select', options: SIM_NAO },
      { name: 'ferias_vencidas_valor', label: 'Férias vencidas + 1/3 (R$)', type: 'money' },
    ],
  },
  {
    key: 'inquerito',
    titulo: 'Auto de Instauração de Inquérito Administrativo',
    subtitulo: 'Apuração de Falta Grave – CLT, Art. 482 e 853',
    descricao: 'Apuração formal antes da justa causa',
    nota: 'BASE LEGAL: A apuração de falta grave é obrigatória antes de qualquer demissão por justa causa. Garante o contraditório e a ampla defesa ao trabalhador (CF/88, art. 5º, LV) e afasta passivos de reversão judicial.',
    assinantes: [
      { key: 'gestor', label: 'RESPONSÁVEL PELA APURAÇÃO – AUTO PORTAS MONLEVADE LTDA' },
      { key: 'colaborador', label: 'TRABALHADOR – ciência da notificação' },
      { key: 'testemunha1', label: 'TESTEMUNHA 1' },
      { key: 'testemunha2', label: 'TESTEMUNHA 2' },
    ],
    campos: [
      { name: 'representante', label: 'Representante legal / responsável pela apuração', type: 'text', span: 2 },
      { name: 'cargo_representante', label: 'Cargo do representante', type: 'text', span: 2 },
      { name: 'cpf', label: 'CPF do trabalhador', type: 'text' },
      { name: 'rg', label: 'RG do trabalhador', type: 'text' },
      { name: 'admissao', label: 'Data de admissão', type: 'date' },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'salario', label: 'Salário atual (R$)', type: 'money' },
      { name: 'data_fato', label: 'Data do fato', type: 'date' },
      { name: 'hora_fato', label: 'Horário do fato', type: 'time' },
      { name: 'local_fato', label: 'Local do fato', type: 'text', span: 2 },
      { name: 'descricao_fato', label: 'Descrição detalhada dos fatos (linguagem objetiva, clara e impessoal)', type: 'textarea', span: 2, required: true },
      { name: 'alineas_482', label: 'Enquadramento legal (art. 482 da CLT)', type: 'checks', options: ALINEAS_482, span: 2 },
      { name: 'outros_fundamentos', label: 'Outros fundamentos legais (regulamento interno, contrato, NRs)', type: 'text', span: 2 },
      { name: 'provas', label: 'Provas e elementos de convicção (uma por linha)', type: 'textarea', span: 2 },
      { name: 'testemunhas', label: 'Testemunhas (uma por linha: nome – cargo – contato)', type: 'textarea', span: 2 },
      { name: 'data_notificacao', label: 'Data de notificação (ciência)', type: 'date' },
      { name: 'prazo_defesa', label: 'Prazo de defesa até', type: 'date' },
      { name: 'data_ciencia', label: 'Data em que a empresa tomou ciência do fato', type: 'date' },
      { name: 'data_limite', label: 'Data limite para conclusão e decisão', type: 'date' },
      { name: 'decisao', label: 'Decisão final', type: 'select', options: DECISOES_INQUERITO, span: 2 },
      { name: 'fundamentacao_decisao', label: 'Fundamentação da decisão', type: 'textarea', span: 2 },
    ],
  },
  {
    key: 'ata_reuniao',
    titulo: 'Ata de Reunião Disciplinar',
    subtitulo: 'Registro de Ocorrência e Ciência do Colaborador',
    descricao: 'Registro da conversa e da penalidade aplicada',
    nota: 'DOCUMENTO DE USO INTERNO – Caráter sigiloso. Arquivar no prontuário do colaborador após assinatura.',
    assinantes: [
      { key: 'gestor', label: 'CONDUTOR DA REUNIÃO / LIDERANÇA' },
      { key: 'colaborador', label: 'COLABORADOR – Nome legível e assinatura' },
      { key: 'testemunha1', label: 'TESTEMUNHA 1' },
      { key: 'testemunha2', label: 'TESTEMUNHA 2' },
    ],
    campos: [
      { name: 'data_reuniao', label: 'Data da reunião', type: 'date' },
      { name: 'admissao', label: 'Data de admissão', type: 'date' },
      { name: 'hora_reuniao', label: 'Hora da reunião', type: 'time' },
      { name: 'local_fato', label: 'Local onde ocorreu o fato', type: 'text' },
      { name: 'data_fato', label: 'Data do fato', type: 'date' },
      { name: 'hora_fato', label: 'Hora aproximada do fato', type: 'time' },
      { name: 'condutor', label: 'Responsável / condutor da reunião', type: 'text' },
      { name: 'testemunhas_presentes', label: 'Testemunhas presentes', type: 'text', span: 2 },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'descricao_fato', label: 'Descrição do fato (local, horário, pessoas, circunstâncias)', type: 'textarea', span: 2, required: true },
      { name: 'infracoes', label: 'Classificação da infração', type: 'checks', options: INFRACOES_ATA, span: 2 },
      { name: 'manifestacao', label: 'Manifestação do colaborador', type: 'textarea', span: 2 },
      { name: 'penalidade', label: 'Penalidade aplicada', type: 'select', options: PENALIDADES_ATA, span: 2 },
      { name: 'justificativa', label: 'Justificativa / motivação da penalidade', type: 'textarea', span: 2 },
      { name: 'reconhecimento', label: 'Posição do colaborador', type: 'select', options: RECONHECIMENTO_ATA, span: 2 },
    ],
  },
  {
    key: 'ocorrencia',
    titulo: 'Termo de Registro e Apuração de Ocorrência Interna',
    subtitulo: 'Documento de Controle Operacional e Gestão de Pessoal – Uso Reservado',
    descricao: 'Registro neutro do fato para histórico',
    assinantes: [
      { key: 'gestor', label: 'GESTOR / LIDERANÇA RESPONSÁVEL' },
      { key: 'colaborador', label: 'COLABORADOR – Nome legível e assinatura (opcional)' },
      { key: 'testemunha1', label: 'TESTEMUNHA PRESENCIAL (responsável técnico)' },
    ],
    campos: [
      { name: 'data_fato', label: 'Data do fato', type: 'date' },
      { name: 'hora_fato', label: 'Hora do fato', type: 'time' },
      { name: 'local_fato', label: 'Local onde ocorreu o fato', type: 'text' },
      { name: 'gestor', label: 'Gestor / emissor da ocorrência', type: 'text' },
      { name: 'testemunha_presente', label: 'Testemunha presencial (responsável técnico)', type: 'text' },
      { name: 'setor', label: 'Setor', type: 'text' },
      { name: 'descricao_fato', label: 'Descrição objetiva do fato (relato factual, cronológico e neutro)', type: 'textarea', span: 2, required: true },
      { name: 'classificacao', label: 'Classificação preliminar da conduta', type: 'checks', options: CLASSIFICACAO_OCORRENCIA, span: 2 },
      { name: 'manifestacao', label: 'Manifestação do colaborador (opcional)', type: 'textarea', span: 2 },
      { name: 'deliberacao', label: 'Deliberação da gestão / encaminhamento', type: 'checks', options: DELIBERACAO_OCORRENCIA, span: 2 },
    ],
  },
];

export const getTipoDisciplinar = (key) => TIPOS_DISCIPLINARES.find((t) => t.key === key);

// Ordem de exibição no menu de documentos disciplinares
const ORDEM_MENU = ['desempenho', 'ocorrencia', 'ata_reuniao', 'advertencia', 'suspensao', 'inquerito', 'justa_causa'];

export const tiposDisciplinaresOrdenados = [...TIPOS_DISCIPLINARES].sort(
  (a, b) => ORDEM_MENU.indexOf(a.key) - ORDEM_MENU.indexOf(b.key)
);