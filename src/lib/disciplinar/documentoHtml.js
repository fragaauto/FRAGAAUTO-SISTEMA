import { EMPRESA, ALINEAS_482, getTipoDisciplinar } from './tipos';
import { CRITERIOS_DESEMPENHO, NOTAS_DESEMPENHO, OPCOES_PROMOCAO, calcularDesempenho } from './desempenho';

const esc = (valor) => String(valor ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const v = (valor) => (valor === undefined || valor === null || valor === '' ? '&nbsp;' : esc(valor));
const linha = (label, valor) => `<div class="linha"><span class="lbl">${label}:</span><span class="vl">${v(valor)}</span></div>`;
const caixa = (valor, min = 44) => `<div class="caixa" style="min-height:${min}px">${valor ? esc(valor).replace(/\n/g, '<br/>') : ''}</div>`;
const marca = (ativo) => (ativo ? '☒' : '☐');
const checks = (options, selecionados = []) =>
  `<div class="checks">${options.map((o) => `<span>${marca(selecionados.includes(o))} ${esc(o)}</span>`).join('')}</div>`;
const sec = (numero, titulo, conteudo) => `<div class="sec"><h3>${numero ? `${numero}. ` : ''}${titulo}</h3>${conteudo}</div>`;
const dataFmt = (iso) => {
  if (!iso) return '';
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso;
};
const moeda = (valor) => (valor === undefined || valor === null || valor === '' ? '' : Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const localData = (iso) => {
  if (!iso) return `${EMPRESA.cidade}, ____ de ____________ de ______.`;
  const base = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return `${EMPRESA.cidade}, ${base.getDate()} de ${MESES[base.getMonth()]} de ${base.getFullYear()}.`;
};
const cargo = (funcionario) => funcionario?.funcao_nome || '';
const admissao = () => '';

const cabecalho = (tipo) => `
  <div class="head">
    <div class="emp">${EMPRESA.razao}</div>
    <div class="meta">CNPJ: ${EMPRESA.cnpj} &nbsp;|&nbsp; ${EMPRESA.endereco}</div>
  </div>
  <div class="title">
    <h2>${esc(tipo.titulo)}</h2>
    <p>${esc(tipo.subtitulo || '')}</p>
  </div>
  ${tipo.nota ? `<div class="note">${esc(tipo.nota)}</div>` : ''}
`;

const blocoFotos = (fotos = []) => {
  if (!fotos.length) return '';
  return `
    <div class="sec">
      <h3>Fotos anexadas</h3>
      <div class="fotos">
        ${fotos.map((foto) => `<div class="foto"><img src="${esc(foto.url)}" alt="" /></div>`).join('')}
      </div>
    </div>
  `;
};

const blocoAssinaturas = (tipo, assinaturas = {}) => `
  <div class="sigs">
    ${(tipo.assinantes || []).map((s) => {
      const sig = assinaturas[s.key] || {};
      return `<div class="sig">
        ${sig.imagem ? `<img src="${sig.imagem}" alt="" />` : '<div class="space"></div>'}
        <div class="line">${esc(s.label)}</div>
        ${sig.nome ? `<div class="name">${esc(sig.nome)}</div>` : ''}
      </div>`;
    }).join('')}
  </div>
`;

const identificacaoColaborador = (d, funcionario) => `
  ${linha('Nome do colaborador', funcionario?.nome_completo)}
  ${linha('Cargo', cargo(funcionario))}
  ${linha('Setor', d.setor)}
  ${linha('Admissão', admissao(funcionario))}
`;

const RESULTADOS_FAIXAS = [
  ['Insatisfatório', 'Insatisfatório (< 50%)'],
  ['Regular', 'Regular (50-65%)'],
  ['Bom', 'Bom (65-80%)'],
  ['Muito Bom', 'Muito Bom (80-90%)'],
  ['Excelente', 'Excelente (> 90%)'],
];

const RENDERIZADORES = {
  desempenho: (d, funcionario) => {
    const criterios = d.criterios && typeof d.criterios === 'object' ? d.criterios : {};
    const { total, maximo, percentual, classificacao } = calcularDesempenho(criterios);
    const periodo = d.periodo_inicio || d.periodo_fim
      ? `de ${dataFmt(d.periodo_inicio)} a ${dataFmt(d.periodo_fim)}`
      : '';
    return `
    ${sec('', 'Identificação', `
      <div class="grid2">${linha('Nº do documento', d.numero)}${linha('Data da avaliação', dataFmt(d.data))}</div>
      ${identificacaoColaborador(d, funcionario)}
      <div class="grid2">${linha('Período avaliado', periodo)}${linha('Avaliador', d.avaliador)}</div>
      ${linha('Cargo do avaliador', d.cargo_avaliador)}
    `)}
    ${sec('', 'Critérios de avaliação', `
      <p class="par"><b>Escala:</b> ${NOTAS_DESEMPENHO.map((n) => `${n.valor} = ${n.label}`).join(' &nbsp;|&nbsp; ')}</p>
      <table>
        <tr>
          <th style="width:40%">Critério de avaliação</th>
          ${NOTAS_DESEMPENHO.map((n) => `<th style="width:5%;text-align:center">${n.valor}</th>`).join('')}
          <th>Observação</th>
        </tr>
        ${CRITERIOS_DESEMPENHO.map((grupo) => `
          <tr><td colspan="7" style="background:#e8e8e8;font-weight:bold;text-transform:uppercase;font-size:8.6px;letter-spacing:.3px">${esc(grupo.grupo)}</td></tr>
          ${grupo.itens.map((item) => {
            const nota = String(criterios[item.key]?.nota || '');
            const obs = criterios[item.key]?.obs || '';
            return `<tr>
              <td>${esc(item.label)}</td>
              ${NOTAS_DESEMPENHO.map((n) => `<td style="text-align:center">${marca(nota === n.valor)}</td>`).join('')}
              <td>${obs ? esc(obs) : ''}</td>
            </tr>`;
          }).join('')}
        `).join('')}
      </table>
    `)}
    ${sec('', 'Pontuação e resultado', `
      <div class="grid2">
        ${linha('Total de pontos', total)}
        ${linha('Máximo possível', maximo)}
        ${linha('Percentual', `${percentual}%`)}
      </div>
      <p class="par"><b>Resultado:</b></p>
      <div class="checks">
        ${RESULTADOS_FAIXAS.map(([chave, label]) => `<span>${marca(classificacao === chave)} ${label}</span>`).join('')}
      </div>
    `)}
    ${sec('', 'Feedbacks e plano de desenvolvimento', `
      <p class="par"><b>Pontos fortes identificados:</b></p>
      ${caixa(d.pontos_fortes, 40)}
      <p class="par"><b>Pontos a desenvolver:</b></p>
      ${caixa(d.pontos_desenvolver, 40)}
      <p class="par"><b>Metas para o próximo trimestre:</b></p>
      ${caixa(d.metas_proximo_trimestre, 40)}
      <p class="par"><b>Elegível para promoção?</b></p>
      ${checks(OPCOES_PROMOCAO, d.elegivel_promocao ? [d.elegivel_promocao] : [])}
    `)}
    <p class="local">${localData(d.data)}</p>
  `;
  },
  advertencia: (d, funcionario) => `
    ${sec('', 'Identificação', `
      <div class="grid2">${linha('Nº da advertência', d.numero)}${linha('Data', dataFmt(d.data))}</div>
      ${identificacaoColaborador(d, funcionario)}
    `)}
    ${sec('', 'Motivo da advertência', `
      <p class="par">Pelo presente instrumento, a empresa ${EMPRESA.razao} vem ADVERTIR FORMALMENTE o colaborador acima identificado pelo(s) seguinte(s) motivo(s):</p>
      ${checks(['Atraso', 'Falta injustificada', 'Uso indevido de celular / dispositivo eletrônico', 'Descumprimento de norma interna', 'Desrespeito / conduta inadequada', 'Descumprimento de ordem / instrução', 'Outro motivo'], d.motivos || [])}
      <div class="grid2">${linha('Data do fato', dataFmt(d.data_fato))}${linha('Horário', d.hora_fato)}${linha('Ocorrência nº', d.ocorrencia)}</div>
      ${d.motivo_detalhe ? `<p class="par">${esc(d.motivo_detalhe)}</p>` : ''}
    `)}
    ${sec('', 'Descrição do fato', caixa(d.descricao_fato, 70))}
    ${sec('', 'Consequências e advertência', `
      <p class="par">Informamos que a presente advertência será arquivada em seu prontuário funcional. Alertamos que a reincidência em infração disciplinar poderá acarretar medidas mais severas, incluindo suspensão e, em caso de reincidência grave, demissão por justa causa, nos termos do art. 482 da CLT e do Regulamento Interno da empresa.</p>
      <p class="par">O colaborador: &nbsp; ☐ Concorda com os fatos relatados &nbsp;&nbsp; ☐ Não concorda – manifestação abaixo</p>
      ${caixa(d.manifestacao, 40)}
    `)}
    <p class="local">${localData(d.data)}</p>
  `,
  suspensao: (d, funcionario) => `
    ${sec('', 'Identificação', `
      <div class="grid2">${linha('Nº do termo', d.numero)}${linha('Data', dataFmt(d.data))}</div>
      ${identificacaoColaborador(d, funcionario)}
    `)}
    ${sec('', 'Aplicação da suspensão', `
      <p class="par">A empresa ${EMPRESA.razao} aplica ao colaborador acima identificado SUSPENSÃO DISCIPLINAR de:</p>
      <div class="grid2">${linha('Nº de dias', d.dias)}${linha('Período', d.periodo_inicio || d.periodo_fim ? `de ${dataFmt(d.periodo_inicio)} a ${dataFmt(d.periodo_fim)}` : '')}</div>
    `)}
    ${sec('', 'Motivo e fundamentação', `
      ${caixa(d.descricao_fato, 70)}
      ${linha('Advertências anteriores relacionadas', d.advertencias_anteriores)}
      ${linha('Fundamento legal', `CLT, art. 482, alínea ${d.alinea || '____'} / Regulamento Interno, item ${d.item_regulamento || '____'}`)}
    `)}
    ${sec('', 'Efeitos da suspensão', `
      <ol class="lista">
        <li>Durante o período de suspensão, o colaborador não poderá adentrar às dependências da empresa sem autorização expressa.</li>
        <li>Os dias de suspensão não serão remunerados, conforme art. 474 da CLT.</li>
        <li>O desconto dos dias de suspensão no salário está fundamentado no art. 462 da CLT.</li>
        <li>A reincidência em falta grave poderá ensejar demissão por justa causa.</li>
      </ol>
    `)}
    <p class="local">${localData(d.data)}</p>
  `,
  justa_causa: (d, funcionario) => `
    ${sec('', 'Identificação do empregado', `
      ${linha('Nome completo', funcionario?.nome_completo)}
      <div class="grid2">${linha('CPF', d.cpf)}${linha('RG', d.rg)}</div>
      <div class="grid2">${linha('Cargo', cargo(funcionario))}${linha('Setor', d.setor)}${linha('Admissão', admissao(funcionario))}</div>
      <div class="grid2">${linha('Data de desligamento', dataFmt(d.data_desligamento))}${linha('Salário (R$)', moeda(d.salario))}</div>
    `)}
    ${sec('', 'Enquadramento legal', `
      <p class="par">O presente ato rescisório fundamenta-se na(s) seguinte(s) alínea(s) do art. 482 da Consolidação das Leis do Trabalho:</p>
      ${linha('Alínea(s) aplicada(s)', d.alineas)}
      ${linha('Data(s) do(s) fato(s)', d.datas_fatos)}
      ${linha('Nº do documento', d.numero)}
      <p class="par"><b>Descrição sucinta da conduta praticada:</b></p>
      ${caixa(d.conduta, 56)}
    `)}
    ${sec('', 'Verbas rescisórias devidas na justa causa', `
      <p class="par">Na demissão por justa causa, são devidas apenas as seguintes verbas:</p>
      <table>
        <tr><th style="width:52%">Verba rescisória</th><th style="width:18%">Devida?</th><th style="width:30%">Valor (R$)</th></tr>
        <tr><td>Saldo de salário (dias trabalhados no mês)</td><td>${marca(d.saldo_salario_devida === 'Sim')} Sim &nbsp; ${marca(d.saldo_salario_devida === 'Não')} Não</td><td>${moeda(d.saldo_salario_valor)}</td></tr>
        <tr><td>Férias vencidas + 1/3</td><td>${marca(d.ferias_vencidas_devida === 'Sim')} Sim &nbsp; ${marca(d.ferias_vencidas_devida === 'Não')} Não</td><td>${moeda(d.ferias_vencidas_valor)}</td></tr>
        <tr><td>Férias proporcionais + 1/3</td><td>NÃO É DEVIDA</td><td></td></tr>
        <tr><td>13º salário proporcional</td><td>NÃO É DEVIDA</td><td></td></tr>
        <tr><td>Aviso prévio</td><td>NÃO É DEVIDA</td><td></td></tr>
        <tr><td>Levantamento do FGTS</td><td>NÃO É DEVIDA</td><td></td></tr>
        <tr><td>Multa de 40% sobre FGTS</td><td>NÃO É DEVIDA</td><td></td></tr>
        <tr><td>Seguro desemprego</td><td>NÃO É DEVIDA</td><td></td></tr>
      </table>
    `)}
    ${sec('', 'Declaração do empregador', `
      <p class="par">A empresa declara que: (i) a falta foi apurada mediante inquérito administrativo, com garantia de contraditório e ampla defesa; (ii) a aplicação da justa causa é imediata ao fato e proporcional à conduta; (iii) foram observados todos os requisitos legais para a rescisão.</p>
      <p class="par">O colaborador: &nbsp; ☐ Concorda com os fatos e assina ciente &nbsp;&nbsp; ☐ Não concorda e recusa-se a assinar (testemunhas abaixo)</p>
    `)}
    <p class="local">${localData(d.data)}</p>
  `,
  inquerito: (d, funcionario) => `
    ${sec(1, 'Identificação – empresa empregadora', `
      ${linha('Razão social', EMPRESA.razao)}
      ${linha('CNPJ', EMPRESA.cnpj)}
      ${linha('Endereço', EMPRESA.endereco)}
      ${linha('Representante legal / responsável pela apuração', d.representante)}
      ${linha('Cargo do representante', d.cargo_representante)}
    `)}
    ${sec(2, 'Identificação do trabalhador investigado', `
      ${linha('Nº do inquérito administrativo', d.numero)}
      ${linha('Nome completo', funcionario?.nome_completo)}
      <div class="grid2">${linha('CPF', d.cpf)}${linha('RG', d.rg)}</div>
      <div class="grid2">${linha('Cargo / função', cargo(funcionario))}${linha('Setor', d.setor)}</div>
      <div class="grid2">${linha('Data de admissão', admissao(funcionario))}${linha('Salário atual (R$)', moeda(d.salario))}</div>
    `)}
    ${sec(3, 'Descrição circunstanciada da falta', `
      <div class="grid2">${linha('Data do fato', dataFmt(d.data_fato))}${linha('Horário', d.hora_fato)}${linha('Local', d.local_fato)}</div>
      <p class="par"><b>Descrição detalhada dos fatos:</b></p>
      ${caixa(d.descricao_fato, 70)}
    `)}
    ${sec(4, 'Enquadramento legal da falta', `
      <table>
        <tr><th style="width:8%">Alínea</th><th>Descrição legal</th><th style="width:16%">Aplica-se?</th></tr>
        ${ALINEAS_482.map((a) => {
          const letra = a.slice(0, 2);
          const texto = a.slice(3);
          const ativo = (d.alineas_482 || []).includes(a);
          return `<tr><td>${esc(letra)}</td><td>${esc(texto)}</td><td>${marca(ativo)} Sim &nbsp; ${marca(!ativo)} Não</td></tr>`;
        }).join('')}
      </table>
      ${linha('Outros fundamentos legais aplicáveis', d.outros_fundamentos)}
    `)}
    ${sec(5, 'Provas e elementos de convicção', `
      <table>
        <tr><th style="width:8%">Nº</th><th>Descrição da prova / documento</th></tr>
        ${(d.provas || '').split('\n').filter(Boolean).slice(0, 8).map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p)}</td></tr>`).join('') || '<tr><td>1</td><td></td></tr>'}
      </table>
    `)}
    ${sec(6, 'Testemunhas', `
      <table>
        <tr><th style="width:8%">Nº</th><th>Nome / cargo / contato</th></tr>
        ${(d.testemunhas || '').split('\n').filter(Boolean).slice(0, 5).map((t, i) => `<tr><td>${i + 1}</td><td>${esc(t)}</td></tr>`).join('') || '<tr><td>1</td><td></td></tr>'}
      </table>
    `)}
    ${sec(7, 'Notificação do trabalhador e direito de defesa', `
      <p class="par">7.1. O trabalhador é notificado, por meio deste instrumento, a apresentar sua defesa no prazo de 3 (três) dias úteis contados da data de ciência abaixo.</p>
      <p class="par">7.2. A defesa poderá ser escrita ou prestada oralmente perante dois representantes da empresa, sendo registrada em ata.</p>
      <p class="par">7.3. O não comparecimento ou a recusa em se manifestar serão interpretados como exercício do silêncio, prosseguindo-se a apuração.</p>
      <div class="grid2">${linha('Data de notificação (ciência)', dataFmt(d.data_notificacao))}${linha('Prazo de defesa até', dataFmt(d.prazo_defesa))}</div>
      <p class="par">O trabalhador: &nbsp; ☐ Recebeu e assinou esta notificação &nbsp;&nbsp; ☐ Recusou-se a assinar – fato presenciado pelas testemunhas</p>
    `)}
    ${sec(8, 'Prazo de imediaticidade', `
      <p class="par">8.1. A falta grave exige que a demissão por justa causa seja aplicada de forma imediata, sob pena de perdão tácito (Súmula nº 77 do TST). O prazo recomendável é de até 30 dias contados da ciência do fato pelo empregador.</p>
      <div class="grid2">${linha('Data em que a empresa tomou ciência do fato', dataFmt(d.data_ciencia))}${linha('Data limite para conclusão e decisão', dataFmt(d.data_limite))}</div>
    `)}
    ${sec(9, 'Decisão final (após oitiva do trabalhador)', `
      ${checks(['Justa causa confirmada – emitir Termo de Demissão por Justa Causa', 'Falta grave não confirmada – arquivar inquérito', 'Penalidade atenuada: Suspensão', 'Penalidade atenuada: Advertência escrita'], d.decisao ? [d.decisao] : [])}
      ${caixa(d.fundamentacao_decisao, 40)}
    `)}
    <p class="local">${localData(d.data_fato)}</p>
  `,
  ata_reuniao: (d, funcionario) => `
    ${sec(1, 'Dados da ocorrência', `
      <div class="grid2">${linha('Nº do registro', d.numero)}${linha('Data da reunião', dataFmt(d.data_reuniao))}${linha('Hora', d.hora_reuniao)}</div>
      ${linha('Local onde ocorreu o fato', d.local_fato)}
      <div class="grid2">${linha('Data do fato', dataFmt(d.data_fato))}${linha('Hora aproximada', d.hora_fato)}</div>
    `)}
    ${sec(2, 'Identificação das partes', `
      ${linha('Nome do colaborador envolvido', funcionario?.nome_completo)}
      <div class="grid2">${linha('Cargo', cargo(funcionario))}${linha('Setor', d.setor)}${linha('Admissão', admissao(funcionario))}</div>
      ${linha('Responsável / condutor da reunião', d.condutor)}
      ${linha('Testemunhas presentes', d.testemunhas_presentes)}
    `)}
    ${sec(3, 'Descrição do fato', caixa(d.descricao_fato, 70))}
    ${sec(4, 'Classificação da infração', checks(['Atraso / ausência injustificada', 'Descumprimento de jornada', 'Desobediência / insubordinação', 'Desrespeito a colegas, superiores ou clientes', 'Assédio moral / sexual / discriminação', 'Abandono de posto / função', 'Uso indevido de celular / eletrônicos', 'Dano ou extravio de ferramenta / EPI', 'Quebra de sigilo / confidencialidade', 'Descumprimento do uniforme / EPI', 'Tentativa de fraude ou desvio', 'Outro'], d.infracoes || []))}
    ${sec(5, 'Manifestação do colaborador', caixa(d.manifestacao, 46))}
    ${sec(6, 'Penalidade aplicada', `
      ${checks(['Advertência verbal (1ª ocorrência)', 'Advertência por escrito (emitir Termo específico)', 'Suspensão disciplinar', 'Encaminhamento para apuração de falta grave', 'Demissão por justa causa (art. 482, CLT)', 'Sem penalidade – ocorrência registrada para controle'], d.penalidade ? [d.penalidade] : [])}
      ${linha('Justificativa / motivação da penalidade', d.justificativa)}
      <p class="par">O colaborador:</p>
      ${checks(['Reconhece os fatos', 'Não reconhece os fatos', 'Recusa-se a assinar (o fato consta de testemunhas)'], d.reconhecimento ? [d.reconhecimento] : [])}
    `)}
    <p class="local">${localData(d.data_reuniao || d.data_fato)}</p>
  `,
  ocorrencia: (d, funcionario) => `
    ${sec(1, 'Dados de identificação e cronologia', `
      <div class="grid2">${linha('Nº do registro', d.numero)}${linha('Data do fato', dataFmt(d.data_fato))}${linha('Hora', d.hora_fato)}</div>
      ${linha('Local onde ocorreu o fato', d.local_fato)}
      ${linha('Colaborador envolvido', funcionario?.nome_completo)}
      <div class="grid2">${linha('Cargo', cargo(funcionario))}${linha('Setor', d.setor)}</div>
      ${linha('Gestor / emissor da ocorrência', d.gestor)}
      ${linha('Testemunha presencial (responsável técnico)', d.testemunha_presente)}
    `)}
    ${sec(2, 'Descrição objetiva do fato', `
      <p class="par">Relato estritamente factual, cronológico e neutro, sem juízos de valor. Transcrever falas relevantes entre aspas:</p>
      ${caixa(d.descricao_fato, 80)}
    `)}
    ${sec(3, 'Classificação preliminar da conduta', checks(['Insubordinação / desobediência a instrução de trabalho', 'Desrespeito à hierarquia / conduta inadequada de comunicação', 'Descumprimento de normas internas / procedimentos operacionais', 'Atraso / ausência injustificada', 'Outro'], d.classificacao || []))}
    ${sec(4, 'Manifestação do colaborador (opcional)', caixa(d.manifestacao, 46))}
    ${sec(5, 'Deliberação da gestão / encaminhamento jurídico', checks(['Arquivamento na pasta funcional para fins de histórico e acompanhamento de conduta.', 'Encaminhamento para emissão de Notificação Disciplinar Formal (Advertência / Suspensão).', 'Encaminhamento à assessoria jurídica / contábil para avaliação de falta grave.'], d.deliberacao || []))}
    <p class="local">${localData(d.data_fato)}</p>
  `,
};

export const CSS_DOCUMENTO = `
  @page { size: A4; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #111; line-height: 1.42; }
  .doc { width: 100%; padding: 0 2px; }
  .head { text-align: center; padding-bottom: 6px; border-bottom: 2.5px solid #111; }
  .head .emp { font-size: 13px; font-weight: bold; letter-spacing: .7px; text-transform: uppercase; }
  .head .meta { font-size: 8.4px; color: #333; margin-top: 3px; letter-spacing: .2px; }
  .title { text-align: center; margin: 10px 0 4px; padding: 6px 8px; border-top: 1px solid #111; border-bottom: 1px solid #111; }
  .title h2 { font-size: 12.5px; margin: 0; text-transform: uppercase; letter-spacing: .5px; }
  .title p { margin: 3px 0 0; font-size: 8.8px; color: #444; font-style: italic; }
  .note { border: 1px solid #999; border-left: 3px solid #111; background: #f4f4f4; padding: 6px 8px; font-size: 8.5px; margin: 9px 0; text-align: justify; }
  .sec { margin-top: 9px; }
  .sec h3 { font-size: 9.6px; text-transform: uppercase; letter-spacing: .35px; background: #ececec; border: 1px solid #bbb; border-left: 3px solid #111; padding: 3px 7px; margin: 0 0 6px; }
  .linha { display: flex; gap: 5px; margin-bottom: 4px; align-items: flex-end; }
  .linha .lbl { font-weight: bold; white-space: nowrap; font-size: 9.4px; }
  .linha .vl { flex: 1; border-bottom: 1px dotted #555; min-height: 12px; padding: 0 2px; }
  .grid2 { display: flex; gap: 14px; }
  .grid2 > .linha { flex: 1; }
  .par { margin: 3px 0 5px; text-align: justify; }
  .caixa { border: 1px solid #999; padding: 6px 7px; white-space: pre-wrap; text-align: justify; background: #fcfcfc; }
  .checks { display: flex; flex-wrap: wrap; gap: 3px 14px; font-size: 9.2px; margin: 4px 0 6px; }
  .lista { margin: 2px 0 5px 16px; padding: 0; font-size: 9.4px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.2px; margin: 4px 0; }
  th, td { border: 1px solid #999; padding: 3px 6px; vertical-align: top; }
  th { background: #e8e8e8; text-align: left; text-transform: uppercase; font-size: 8.6px; letter-spacing: .3px; }
  .local { margin-top: 12px; font-size: 9.4px; }
  .fotos { display: flex; flex-wrap: wrap; gap: 8px; }
  .foto { border: 1px solid #999; padding: 3px; background: #fcfcfc; page-break-inside: avoid; }
  .foto img { display: block; max-height: 210px; max-width: 340px; width: auto; height: auto; }
  .sigs { display: flex; gap: 12px; margin-top: 22px; page-break-inside: avoid; }
  .sig { flex: 1; text-align: center; }
  .sig img { max-height: 46px; max-width: 100%; }
  .sig .space { height: 46px; }
  .sig .line { border-top: 1px solid #111; padding-top: 3px; font-size: 8.2px; font-weight: bold; text-transform: uppercase; }
  .sig .name { font-size: 8px; color: #333; }
`;

export function documentoCorpo(registro, funcionario) {
  const tipo = getTipoDisciplinar(registro?.tipo);
  if (!tipo) return '';
  const render = RENDERIZADORES[tipo.key];
  const corpo = render ? render(registro.dados || {}, funcionario || {}) : '';
  return `${cabecalho(tipo)}${corpo}${blocoFotos(registro.fotos_impressao || [])}${blocoAssinaturas(tipo, registro.assinaturas || {})}`;
}

export function documentoCompleto(registro, funcionario) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8" /><title>${registro?.titulo || 'Documento disciplinar'}</title><style>${CSS_DOCUMENTO}</style></head><body><div class="doc">${documentoCorpo(registro, funcionario)}</div></body></html>`;
}