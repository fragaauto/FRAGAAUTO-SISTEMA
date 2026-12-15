import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Download, Loader2, AlertTriangle, FolderOpen } from 'lucide-react';
import { toast } from 'sonner';
import {
  DOCUMENTOS_ADMISSAO, DOCUMENTOS_ASSINATURA, CHECKLIST_PADRAO, baixarDocumento,
} from '@/lib/documentosFuncionario';
import ChecklistDocumentos from './ChecklistDocumentos';
import DocumentosRecorrentes from './DocumentosRecorrentes';
import UploadDocumentoModal from './UploadDocumentoModal';
import ModalGerarDocumento from './ModalGerarDocumento';

export default function FichaDocumentosFuncionario({ funcionario, onClose }) {
  const queryClient = useQueryClient();
  const [upload, setUpload] = useState(null);
  const [gerando, setGerando] = useState(null);
  const [baixandoTodos, setBaixandoTodos] = useState(false);

  const { data: documentos = [], isLoading, isError } = useQuery({
    queryKey: ['documentos_funcionario', funcionario?.id],
    queryFn: () => base44.entities.DocumentoFuncionario.filter({ funcionario_id: funcionario.id }),
    enabled: !!funcionario?.id,
  });

  const atualizar = () => {
    queryClient.invalidateQueries({ queryKey: ['documentos_funcionario', funcionario?.id] });
    queryClient.invalidateQueries({ queryKey: ['documentos_funcionario_todos'] });
    setUpload(null);
  };

  const excluir = async (doc) => {
    if (!window.confirm(`Excluir o documento "${doc.titulo}"?`)) return;
    await base44.entities.DocumentoFuncionario.delete(doc.id);
    atualizar();
    toast.success('Documento excluído');
  };

  const obrigatorios = CHECKLIST_PADRAO.length;
  const recebidos = CHECKLIST_PADRAO.filter((item) => documentos.some((d) => d.tipo_documento === item.key)).length;
  const extras = documentos.filter((d) => !d.tipo_documento);

  const baixarTodos = async () => {
    if (documentos.length === 0) return;
    setBaixandoTodos(true);
    try {
      for (const doc of documentos) {
        await baixarDocumento(doc);
        await new Promise((r) => setTimeout(r, 600));
      }
      toast.success(`${documentos.length} documento(s) enviados para download`);
    } catch (e) {
      toast.error('Não foi possível baixar todos os arquivos');
    } finally {
      setBaixandoTodos(false);
    }
  };

  return (
    <>
      <Dialog open={!!funcionario} onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          className="max-w-3xl"
          onPointerDownOutside={(e) => { if (e.target?.closest?.('[data-assinatura-digital]')) e.preventDefault(); }}
          onFocusOutside={(e) => { if (e.target?.closest?.('[data-assinatura-digital]')) e.preventDefault(); }}
          onInteractOutside={(e) => { if (e.target?.closest?.('[data-assinatura-digital]')) e.preventDefault(); }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-orange-500" />
              Ficha de documentos — {funcionario?.nome_completo}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 max-h-[72vh] overflow-y-auto pr-1">
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">Checklist obrigatório de admissão</p>
                  <p className="text-xs text-slate-600">{recebidos} de {obrigatorios} documentos arquivados</p>
                </div>
                <Button variant="outline" size="sm" onClick={baixarTodos} disabled={baixandoTodos || documentos.length === 0}>
                  {baixandoTodos ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
                  Baixar todos ({documentos.length})
                </Button>
              </div>
              <Progress value={(recebidos / obrigatorios) * 100} className="h-2" />
            </div>

            {isLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-orange-400" /></div>
            ) : isError ? (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">Apenas administradores podem acessar os documentos dos funcionários.</p>
              </div>
            ) : (
              <>
                <ChecklistDocumentos
                  titulo="Documentos de identificação e admissão"
                  subtitulo="Escaneie e anexe cada documento do prontuário"
                  itens={DOCUMENTOS_ADMISSAO}
                  documentos={documentos}
                  onUpload={(item, doc) => setUpload({ item, docExistente: doc })}
                  onDelete={excluir}
                  onGerar={(item) => setGerando(item)}
                />
                <ChecklistDocumentos
                  titulo="Documentos assinados na admissão"
                  subtitulo="Assinaturas e termos entregues ao colaborador"
                  itens={DOCUMENTOS_ASSINATURA}
                  documentos={documentos}
                  onUpload={(item, doc) => setUpload({ item, docExistente: doc })}
                  onDelete={excluir}
                  onGerar={(item) => setGerando(item)}
                />
                <DocumentosRecorrentes
                  documentos={extras}
                  onNovo={() => setUpload({ extra: true })}
                  onDelete={excluir}
                />
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ModalGerarDocumento
        open={!!gerando}
        onOpenChange={(open) => !open && setGerando(null)}
        funcionario={funcionario}
        item={gerando}
        onSaved={atualizar}
      />

      <UploadDocumentoModal
        open={!!upload}
        onOpenChange={(open) => !open && setUpload(null)}
        funcionario={funcionario}
        item={upload?.item}
        docExistente={upload?.docExistente}
        onSaved={atualizar}
      />
    </>
  );
}