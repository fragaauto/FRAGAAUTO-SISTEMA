import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, ShieldCheck, UserRound } from 'lucide-react';
import { TIPOS_PUBLICO } from '@/lib/publicoPopups';

export default function SeletorPublico({ valor = {}, onChange, titulo = 'Quem vê este pop-up', descricao }) {
  const tipo = valor.tipo || 'todos';
  const funcoesIds = valor.funcoes_ids || [];
  const usuariosIds = valor.usuarios_ids || [];

  const { data: funcoes = [] } = useQuery({
    queryKey: ['funcoes'],
    queryFn: () => base44.entities.FuncaoFuncionario.list(),
    staleTime: 5 * 60 * 1000,
  });

  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios-publico-popup'],
    queryFn: async () => {
      try {
        return await base44.entities.User.list();
      } catch {
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const alternar = (ids, id) =>
    ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];

  const atualizar = (parcial) => onChange({ tipo, funcoes_ids: funcoesIds, usuarios_ids: usuariosIds, ...parcial });

  return (
    <div className="space-y-3 border border-slate-200 rounded-lg p-4 bg-white">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-orange-500" />
        <p className="font-semibold text-slate-800 text-sm">{titulo}</p>
      </div>

      <div>
        <Label className="text-xs text-slate-500">Público</Label>
        <Select value={tipo} onValueChange={(v) => atualizar({ tipo: v })}>
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TIPOS_PUBLICO.map((t) => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {tipo === 'funcoes' && (
        <div>
          <Label className="text-xs text-slate-500">Funções que veem</Label>
          <div className="mt-1 max-h-40 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-100">
            {funcoes.length === 0 ? (
              <p className="text-xs text-slate-400 p-2">Nenhuma função cadastrada.</p>
            ) : funcoes.map((f) => (
              <label key={f.id} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 cursor-pointer">
                <Checkbox
                  checked={funcoesIds.includes(f.id)}
                  onCheckedChange={() => atualizar({ funcoes_ids: alternar(funcoesIds, f.id) })}
                />
                {f.nome}
              </label>
            ))}
          </div>
        </div>
      )}

      {tipo === 'usuarios' && (
        <div>
          <Label className="text-xs text-slate-500">Pessoas que veem</Label>
          <div className="mt-1 max-h-40 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-100">
            {usuarios.length === 0 ? (
              <p className="text-xs text-slate-400 p-2">Nenhum usuário encontrado.</p>
            ) : usuarios.map((u) => (
              <label key={u.id} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 cursor-pointer">
                <Checkbox
                  checked={usuariosIds.includes(u.id)}
                  onCheckedChange={() => atualizar({ usuarios_ids: alternar(usuariosIds, u.id) })}
                />
                <span className="truncate">{u.full_name || u.email}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500 flex items-start gap-1.5">
        {tipo === 'todos' ? <Users className="w-3.5 h-3.5 mt-0.5" /> : <UserRound className="w-3.5 h-3.5 mt-0.5" />}
        {descricao || (tipo === 'todos'
          ? 'Todos os usuários logados veem este pop-up.'
          : 'Somente as pessoas selecionadas veem o pop-up. Sem seleção, todos veem.')}
      </p>
    </div>
  );
}