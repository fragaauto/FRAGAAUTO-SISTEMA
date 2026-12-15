import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Download, Loader2, FileText, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import {
  CATEGORIAS_DOCUMENTO, normalizar, formatarData, baixarDocumento,
} from '@/lib/documentosFuncionario';

export default function DocumentosTab() {
  const { data: documentos = [], isLoading, isError } = useQuery({
    queryKey: ['documentos_funcionario_todos'],
    queryFn: () => base44.entities.DocumentoFuncionario.list('-created_date'),
  });
  const [search, setSearch] = useState('');
  const [categoria, setCategoria] = useState('todas');
  const [selecionados, setSelecionados] = useState([]);
  const [baixando, setBaixando] = useState(false);

  const filtrados = documentos.filter((doc) => {
    if (categoria !== 'todas' && doc.categoria !== categoria) return false;
    if (!search.trim()) return true;
    const termo = normalizar(search);
    return [doc.titulo, doc.conteudo, doc.observacoes, doc.nome_arquivo, doc.funcionario_nome]
      .some((valor) => normalizar(valor).includes(termo));
  });

  const todosSelecionados = filtrados.length > 0 && filtrados.every((d) => selecionados.includes(d.id));

  const toggle = (id) =>
    setSelecionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const selecionarTodos = () => {
    if (todosSelecionados) {
      setSelecionados((prev) => prev.filter((id) => !filtrados.some((d) => d.id === id)));
    } else {
      setSelecionados((prev) => [...new Set([...prev, ...filtrados.map((d) => d.id)])]);
    }
  };

  const baixarSelecionados = async () => {
    const docs = documentos.filter((d) => selecionados.includes(d.id));
    if (docs.length === 0) return;
    setBaixando(true);
    try {
      for (const doc of docs) {
        await baixarDocumento(doc);
        await new Promise((r) => setTimeout(r, 600));
      }
      toast.success(`${docs.length} documento(s) enviados para download`);
    } catch (e) {
      toast.error('Não foi possível baixar todos os arquivos');
    } finally {
      setBaixando(false);
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <p className="text-slate-500 text-sm">
          {documentos.length} documentos arquivados nas fichas dos funcionários
        </p>
        <Button
          onClick={baixarSelecionados}
          disabled={baixando || selecionados.length === 0}
          className="bg-orange-500 hover:bg-orange-600"
          size="sm"
        >
          {baixando ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
          Baixar selecionados ({selecionados.length})
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Buscar por título, conteúdo, funcionário ou arquivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger className="sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as categorias</SelectItem>
            {Object.entries(CATEGORIAS_DOCUMENTO).map(([valor, label]) => (
              <SelectItem key={valor} value={valor}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-orange-400" /></div>
      ) : isError ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">Apenas administradores podem acessar os documentos dos funcionários.</p>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="border border-slate-200 rounded-xl py-12 text-center">
          <FileText className="w-10 h-10 mx-auto mb-3 text-slate-300" />
          <p className="text-slate-500 text-sm">
            {documentos.length === 0
              ? 'Nenhum documento enviado ainda. Abra a ficha de um funcionário na aba Funcionários para anexar os documentos.'
              : 'Nenhum documento encontrado para esta busca.'}
          </p>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 border-b border-slate-200">
            <Checkbox checked={todosSelecionados} onCheckedChange={selecionarTodos} />
            <p className="text-xs font-medium text-slate-600">Selecionar todos os resultados ({filtrados.length})</p>
          </div>
          <div className="divide-y divide-slate-100">
            {filtrados.map((doc) => (
              <div key={doc.id} className="flex items-center gap-3 px-4 py-3 bg-white hover:bg-slate-50">
                <Checkbox checked={selecionados.includes(doc.id)} onCheckedChange={() => toggle(doc.id)} />
                <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{doc.titulo}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {[doc.funcionario_nome, doc.nome_arquivo, doc.data_documento ? formatarData(doc.data_documento) : null]
                      .filter(Boolean).join(' • ')}
                  </p>
                </div>
                <Badge className="bg-slate-100 text-slate-600 hidden sm:inline-flex">
                  {CATEGORIAS_DOCUMENTO[doc.categoria] || 'Outros'}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Abrir / baixar"
                  onClick={async () => {
                    try {
                      await baixarDocumento(doc);
                    } catch (e) {
                      toast.error('Não foi possível abrir o arquivo');
                    }
                  }}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}