import { base44 } from '@/api/base44Client';

// Campos do cadastro do funcionário que podem ser preenchidos a partir dos documentos enviados
export const ROTULOS_CAMPOS = {
  nome_completo: 'Nome',
  cpf: 'CPF',
  rg: 'RG',
  rg_orgao_emissor: 'Órgão emissor',
  data_nascimento: 'Data de nascimento',
  nome_mae: 'Nome da mãe',
  estado_civil: 'Estado civil',
  escolaridade: 'Escolaridade',
  endereco: 'Endereço',
  telefone: 'Telefone',
  email: 'E-mail',
  pis_pasep: 'PIS/PASEP',
  ctps_numero: 'CTPS',
  ctps_serie: 'Série da CTPS',
  ctps_uf: 'UF da CTPS',
  titulo_eleitor: 'Título de eleitor',
  cnh_numero: 'CNH',
  cnh_categoria: 'Categoria da CNH',
  reservista: 'Reservista',
  banco: 'Banco',
  agencia: 'Agência',
  conta: 'Conta',
  tipo_conta: 'Tipo de conta',
  pix: 'Chave PIX',
};

const CAMPOS = Object.keys(ROTULOS_CAMPOS);

const ESQUEMA = {
  type: 'object',
  properties: {
    nome_completo: { type: 'string', description: 'Nome completo' },
    cpf: { type: 'string', description: 'CPF' },
    rg: { type: 'string', description: 'Número do documento de identidade (RG)' },
    rg_orgao_emissor: { type: 'string', description: 'Órgão emissor do RG, ex: SSP/MG' },
    data_nascimento: { type: 'string', description: 'Data de nascimento no formato AAAA-MM-DD' },
    nome_mae: { type: 'string', description: 'Nome da mãe' },
    estado_civil: {
      type: 'string',
      enum: ['solteiro', 'casado', 'divorciado', 'viuvo', 'uniao_estavel'],
    },
    escolaridade: { type: 'string', description: 'Escolaridade ou grau de instrução' },
    endereco: { type: 'string', description: 'Endereço completo com rua, número, bairro, cidade e CEP' },
    telefone: { type: 'string', description: 'Telefone com DDD' },
    email: { type: 'string' },
    pis_pasep: { type: 'string', description: 'Número do PIS/PASEP ou NIS' },
    ctps_numero: { type: 'string', description: 'Número da carteira de trabalho' },
    ctps_serie: { type: 'string', description: 'Série da carteira de trabalho' },
    ctps_uf: { type: 'string', description: 'UF da carteira de trabalho' },
    titulo_eleitor: { type: 'string', description: 'Número do título de eleitor' },
    cnh_numero: { type: 'string', description: 'Número de registro da CNH' },
    cnh_categoria: { type: 'string', description: 'Categoria da CNH, ex: AB' },
    reservista: { type: 'string', description: 'Número do certificado de reservista' },
    banco: { type: 'string', description: 'Nome ou código do banco' },
    agencia: { type: 'string', description: 'Agência bancária' },
    conta: { type: 'string', description: 'Número da conta com dígito' },
    tipo_conta: { type: 'string', enum: ['corrente', 'poupanca', 'salario'] },
    pix: { type: 'string', description: 'Chave PIX' },
  },
};

function limpar(valor) {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor).trim();
  if (!texto) return '';
  const vazio = ['nao informado', 'não informado', 'n/a', 'na', 'null', 'undefined', '-', '--'];
  return vazio.includes(texto.toLowerCase()) ? '' : texto;
}

function normalizarData(valor) {
  const texto = limpar(valor);
  if (!texto) return '';
  const br = texto.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return '';
}

function normalizarOpcao(valor, permitidos) {
  const texto = limpar(valor)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
  return permitidos.includes(texto) ? texto : '';
}

export async function extrairDadosDocumento(file_uri) {
  if (!file_uri) return {};
  const resposta = await base44.integrations.Core.ExtractDataFromUploadedFile({
    file_url: file_uri,
    json_schema: ESQUEMA,
  });
  if (!resposta || resposta.status !== 'success' || !resposta.output) return {};
  const bruto = Array.isArray(resposta.output) ? resposta.output[0] : resposta.output;
  return bruto && typeof bruto === 'object' ? bruto : {};
}

// Preenche no cadastro apenas os campos que ainda estão vazios.
// Retorna a lista de rótulos dos campos preenchidos.
export async function aplicarDadosNoFuncionario(funcionario, dados) {
  if (!funcionario?.id || !dados) return [];
  const patch = {};
  const preenchidos = [];

  CAMPOS.forEach((campo) => {
    if (limpar(funcionario[campo])) return;
    let valor = limpar(dados[campo]);
    if (!valor) return;
    if (campo === 'data_nascimento') {
      valor = normalizarData(valor);
    } else if (campo === 'estado_civil') {
      valor = normalizarOpcao(valor, ['solteiro', 'casado', 'divorciado', 'viuvo', 'uniao_estavel']);
    } else if (campo === 'tipo_conta') {
      valor = normalizarOpcao(valor, ['corrente', 'poupanca', 'salario']);
    }
    if (!valor) return;
    patch[campo] = valor;
    preenchidos.push(ROTULOS_CAMPOS[campo]);
  });

  if (!preenchidos.length) return [];
  await base44.entities.Funcionario.update(funcionario.id, patch);
  return preenchidos;
}