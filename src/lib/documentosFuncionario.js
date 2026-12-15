import { base44 } from '@/api/base44Client';

// Checklist obrigatório de admissão — Workbook de Admissão (Auto Portas Monlevade)
export const DOCUMENTOS_ADMISSAO = [
  { key: 'rg', titulo: 'Carteira de Identidade (RG)', descricao: 'Original e cópia' },
  { key: 'cpf', titulo: 'CPF', descricao: 'Original e cópia' },
  { key: 'ctps', titulo: 'Carteira de Trabalho (CTPS)', descricao: 'Física ou digital' },
  { key: 'pis', titulo: 'PIS/PASEP', descricao: 'Cartão ou extrato' },
  { key: 'comprovante_residencia', titulo: 'Comprovante de residência', descricao: 'Até 90 dias' },
  { key: 'certidao_nascimento_casamento', titulo: 'Certidão de nascimento ou casamento' },
  { key: 'certidao_filhos', titulo: 'Certidão de nascimento dos filhos', descricao: 'Se houver — salário família' },
  { key: 'titulo_eleitor', titulo: 'Título de eleitor' },
  { key: 'reservista', titulo: 'Certificado de reservista', descricao: 'Homens até 45 anos' },
  { key: 'foto_3x4', titulo: 'Foto 3x4 recente' },
  { key: 'escolaridade', titulo: 'Comprovante de escolaridade' },
  { key: 'cnh', titulo: 'CNH', descricao: 'Se exigida para o cargo' },
  { key: 'aso_admissional', titulo: 'ASO admissional', descricao: 'Atestado de saúde ocupacional' },
  { key: 'dados_bancarios', titulo: 'Dados bancários', descricao: 'Conta para depósito' },
  { key: 'dependentes_irrf', titulo: 'Declaração de dependentes (IRRF)' },
  { key: 'nao_acumulo_cargo', titulo: 'Declaração de não acúmulo de cargo público' },
].map((d) => ({ ...d, categoria: 'admissao' }));

// Documentos assinados no ato da admissão
export const DOCUMENTOS_ASSINATURA = [
  { key: 'contrato', titulo: 'Contrato de trabalho', descricao: '2 vias — colaborador recebe uma' },
  { key: 'regulamento', titulo: 'Regulamento Interno de Conduta', descricao: 'Assinado' },
  { key: 'pccs', titulo: 'PCCS — ciência', descricao: 'Plano de Cargos, Carreira e Salários' },
  { key: 'lgpd', titulo: 'Política de Privacidade e LGPD', descricao: 'Assinado' },
  { key: 'uniforme', titulo: 'Termo de entrega de uniforme e identificação' },
  { key: 'epi', titulo: 'Ficha de entrega de EPI', descricao: 'Assinada com os itens entregues' },
  { key: 'integracao', titulo: 'Cartilha/Termo de integração e orientação' },
  { key: 'sigilo', titulo: 'Termo de sigilo e confidencialidade' },
  { key: 'desconto_salarial', titulo: 'Autorização de desconto salarial', descricao: 'Se aplicável' },
  { key: 'recebimento_documentos', titulo: 'Declaração de recebimento de documentos', descricao: 'Via do colaborador' },
].map((d) => ({ ...d, categoria: 'assinatura' }));

export const CHECKLIST_PADRAO = [...DOCUMENTOS_ADMISSAO, ...DOCUMENTOS_ASSINATURA];

export const CATEGORIAS_DOCUMENTO = {
  admissao: 'Admissão',
  assinatura: 'Assinatura',
  ponto: 'Folha de ponto',
  disciplinar: 'Advertência',
  ocorrencia: 'Ocorrência',
  atestado: 'Atestado médico',
  ferias: 'Férias',
  rescisao: 'Rescisão',
  outros: 'Outros',
};

export const CATEGORIAS_EXTRAS = ['ponto', 'disciplinar', 'ocorrencia', 'atestado', 'ferias', 'rescisao', 'outros'];

export const normalizar = (valor = '') =>
  String(valor).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function formatarData(valor) {
  if (!valor) return '';
  const iso = String(valor).slice(0, 10);
  const [ano, mes, dia] = iso.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : String(valor);
}

export async function baixarDocumento(doc) {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
    file_uri: doc.file_uri,
    expires_in: 600,
  });
  const link = document.createElement('a');
  link.href = signed_url;
  link.download = doc.nome_arquivo || doc.titulo || 'documento';
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}