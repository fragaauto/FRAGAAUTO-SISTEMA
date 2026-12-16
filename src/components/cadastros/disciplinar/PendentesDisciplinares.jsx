import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Printer, Upload, Loader2, AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { imprimirDocumento } from '@/lib/disciplinar/impressao';
import { formatarData } from '@/lib/documentosFuncionario';

export default function PendentesDisciplinares({ funcionario, onClose, onEditar }) {
  const queryClient = useQueryClient();
  const [arquivos, setArquivos] = useState({});
  const [enviando, setEnviando] = useState(null);
  const [excluindo, setExcluindo] = useState(null);

  const excluir = async (registro) => {
    if (!window.confirm(`Excluir o documento "${registro.titulo}" nº ${registro.numero || ''}?\n\nO número ${registro.numero || ''} volta a ficar livre na numeração.`)) return;
    setExcluindo(registro.id);
    try {
      await base44.entities.RegistroDisciplinar.delete(registro.id);
      toast.success('Documento excluído e número liberado');
      queryClient.invalidateQueries({ queryKey: ['registros_disciplinares'] });
    } catch (e) {
      toast.error(e?.message || 'Não foi possível excluir o documento');
    } finally {
      setExcluindo(null);
    }
  };

  const { data: registros = [], isLoading } = useQuery({
    queryKey: ['registros_disciplinares'],
    queryFn: () => base44.entities.RegistroDisciplinar.list('-created_date'),
    enabled: !!funcionario,
  });

  const pendentes = registros.filter(
    (r) => r.funcionario_id === funcionario?.id && r.status === 'pendente_assinatura'
  );

  const reimprimir = async (registro) => {
    const impresso = await imprimirDocumento(registro, funcionario);
    if (!impresso) toast.error('Permita pop-ups para imprimir o documento');
  };

  const anexar = async (registro) => {
    const file = arquivos[registro.id];
    if (!file) return toast.error('Selecione o PDF assinado');
    setEnviando(registro.id);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const documento = await base44.entities.DocumentoFuncionario.create({
        funcionario_id: funcionario.id,
        funcionario_nome: funcionario.nome_completo,
        titulo: `${registro.titulo}${registro.numero ? ` nº ${registro.numero}` : ''} — ${formatarData(registro.data_documento)}`,
        categoria: 'disciplinar',
        obrigatorio: false,
        file_uri,
        nome_arquivo: file.name,
        data_documento: registro.data_documento,
        conteudo: registro?.dados?.descricao_fato || registro?.dados?.conduta || '',
      });
      await base44.entities.RegistroDisciplinar.update(registro.id, {
        status: 'anexado',
        documento_funcionario_id: documento.id,
      });
      queryClient.invalidateQueries({ queryKey: ['registros_disciplinares'] });
      queryClient.invalidateQueries({ queryKey: ['documentos_funcionario', funcionario.id] });
      queryClient.invalidateQueries({ queryKey: ['documentos_funcionario_todos'] });
      toast.success('Documento assinado anexado à ficha do funcionário');
    } catch (e) {
      toast.error(e?.message || 'Erro ao anexar o documento');
    } finally {
      setEnviando(null);
    }
  };

  return (
    <Dialog open={!!funcionario} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Pendente documento assinado — {funcionario?.nome_completo}
            {pendentes.length > 0 ? ` (${pendentes.length})` : ''}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
          {isLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-orange-400" /></div>
          ) : pendentes.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">Nenhum documento pendente de assinatura.</p>
          ) : (
            pendentes.map((registro) => (
              <div key={registro.id} className="border border-amber-200 bg-amber-50/60 rounded-xl p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{registro.titulo}</p>
                    <p className="text-xs text-slate-500">
                      {[registro.numero ? `nº ${registro.numero}` : null, formatarData(registro.data_documento)]
                        .filter(Boolean).join(' • ')}
                    </p>
                  </div>
                  <Badge className="bg-amber-100 text-amber-700">Pendente assinatura</Badge>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 mt-3">
                  <Button size="sm" variant="outline" onClick={() => onEditar?.(registro)}>
                    <Pencil className="w-4 h-4 mr-1" />Editar
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => reimprimir(registro)}>
                    <Printer className="w-4 h-4 mr-1" />Reimprimir
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 border-red-200 hover:bg-red-50"
                    disabled={excluindo === registro.id}
                    onClick={() => excluir(registro)}
                  >
                    {excluindo === registro.id ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}
                    Excluir
                  </Button>
                  <Input
                    type="file"
                    accept=".pdf"
                    className="h-9 bg-white"
                    onChange={(e) => setArquivos((p) => ({ ...p, [registro.id]: e.target.files?.[0] || null }))}
                  />
                  <Button
                    size="sm"
                    className="bg-orange-500 hover:bg-orange-600"
                    disabled={enviando === registro.id}
                    onClick={() => anexar(registro)}
                  >
                    {enviando === registro.id ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}
                    Anexar assinado
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}