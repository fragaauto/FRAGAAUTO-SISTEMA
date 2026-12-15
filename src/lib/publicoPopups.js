import { base44 } from '@/api/base44Client';

export const TIPOS_PUBLICO = [
  { value: 'todos', label: 'Todos os usuários' },
  { value: 'funcoes', label: 'Funções específicas' },
  { value: 'usuarios', label: 'Pessoas específicas' },
];

export const CHAVE_AVISO_PRECO = 'aviso_preco';

/**
 * Verifica se o pop-up é destinado ao usuário logado.
 * Sem seleção definida, o pop-up vale para todos.
 */
export function publicoPermitido(registro, user, prefixo = 'popup') {
  if (!user) return false;
  const tipo = registro?.[`${prefixo}_publico_tipo`] || 'todos';
  if (tipo === 'funcoes') {
    const ids = registro?.[`${prefixo}_funcoes_ids`] || [];
    return ids.length === 0 || ids.includes(user.funcao_id);
  }
  if (tipo === 'usuarios') {
    const ids = registro?.[`${prefixo}_usuarios_ids`] || [];
    return ids.length === 0 || ids.includes(user.id);
  }
  return true;
}

export async function carregarPublico(chave) {
  try {
    const lista = await base44.entities.PublicoPopups.filter({ chave });
    return lista[0] || { chave, tipo: 'todos', funcoes_ids: [], usuarios_ids: [] };
  } catch {
    return { chave, tipo: 'todos', funcoes_ids: [], usuarios_ids: [] };
  }
}

export async function salvarPublico(chave, { tipo, funcoes_ids, usuarios_ids }) {
  const dados = {
    chave,
    tipo: tipo || 'todos',
    funcoes_ids: tipo === 'funcoes' ? funcoes_ids || [] : [],
    usuarios_ids: tipo === 'usuarios' ? usuarios_ids || [] : [],
  };
  const lista = await base44.entities.PublicoPopups.filter({ chave });
  if (lista[0]) return base44.entities.PublicoPopups.update(lista[0].id, dados);
  return base44.entities.PublicoPopups.create(dados);
}