import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Sparkles } from 'lucide-react';
import { CATEGORIAS_DOCUMENTO, CATEGORIAS_EXTRAS } from '@/lib/documentosFuncionario';
import { extrairDadosDocumento, aplicarDadosNoFuncionario } from '@/lib/extrairDadosDocumento';
import { ACEITA_MIDIA } from '@/lib/midiaDocumento';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

export default function UploadDocumentoModal({ open, onOpenChange, funcionario, item, docExistente, onSaved }) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [fileUri, setFileUri] = useState('');
  const [extraindo, setExtraindo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [form, setForm] = useState({
    titulo: '', categoria: 'ponto', data_documento: '', validade: '', conteudo: '', observacoes: '',
  });

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setFileUri('');
    setExtraindo(false);
    setForm({
      titulo: item?.titulo || docExistente?.titulo || '',
      categoria: item?.categoria || docExistente?.categoria || 'ponto',
      data_documento: docExistente?.data_documento?.slice(0, 10) || new Date().toISOString().slice(0, 10),
      validade: docExistente?.validade?.slice(0, 10) || '',
      conteudo: docExistente?.conteudo || '',
      observacoes: docExistente?.observacoes || '',
    });
  }, [open, item, docExistente]);

  const handleArquivo = async (selecionado) => {
    setFile(selecionado || null);
    setFileUri('');
    if (!selecionado) return;
    const podeExtrair = selecionado.type === 'application/pdf'
      || selecionado.type.startsWith('image/')
      || /\.(pdf|jpe?g|png|webp)$/i.test(selecionado.name);
    setExtraindo(true);
    try {
      const upload = await base44.integrations.Core.UploadPrivateFile({ file: selecionado });
      setFileUri(upload.file_uri);
      if (!podeExtrair) return;
      const dados = await extrairDadosDocumento(upload.file_uri);
      const preenchidos = await aplicarDadosNoFuncionario(funcionario, dados);
      if (preenchidos.length) {
        queryClient.invalidateQueries({ queryKey: ['funcionarios'] });
        toast.success(`Cadastro atualizado: ${preenchidos.join(', ')}`);
      }
    } catch {
      toast.info('Documento anexado, mas não foi possível ler os dados automaticamente');
    } finally {
      setExtraindo(false);
    }
  };

  const handleSalvar = async () => {
    if (!file && !docExistente) return toast.error('Selecione o arquivo');
    if (!form.titulo) return toast.error('Informe o título do documento');
    setEnviando(true);
    try {
      let file_uri = docExistente?.file_uri || '';
      let nome_arquivo = docExistente?.nome_arquivo || '';
      if (file) {
        if (fileUri) {
          file_uri = fileUri;
        } else {
          const upload = await base44.integrations.Core.UploadPrivateFile({ file });
          file_uri = upload.file_uri;
        }
        nome_arquivo = file.name;
      }
      const dados = {
        funcionario_id: funcionario.id,
        funcionario_nome: funcionario.nome_completo,
        titulo: form.titulo,
        categoria: item?.categoria || form.categoria,
        tipo_documento: item?.key || docExistente?.tipo_documento || null,
        obrigatorio: !!(item || docExistente?.obrigatorio),
        file_uri,
        nome_arquivo,
        data_documento: form.data_documento || null,
        validade: form.validade || null,
        conteudo: form.conteudo || '',
        observacoes: form.observacoes || '',
      };
      if (docExistente) {
        await base44.entities.DocumentoFuncionario.update(docExistente.id, dados);
      } else {
        await base44.entities.DocumentoFuncionario.create(dados);
      }
      toast.success('Documento salvo!');
      onSaved();
    } catch (e) {
      toast.error(e?.message || 'Erro ao enviar o documento');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{docExistente ? 'Substituir documento' : 'Enviar documento'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2 max-h-[65vh] overflow-y-auto">
          <div>
            <Label>Arquivo — documento, foto, áudio ou vídeo {docExistente ? '(deixe vazio para manter o atual)' : '*'}</Label>
            <Input type="file" accept={ACEITA_MIDIA} onChange={(e) => handleArquivo(e.target.files?.[0] || null)} disabled={extraindo} />
            {file && <p className="text-xs text-green-600 mt-1">{file.name}</p>}
            {extraindo && (
              <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />Lendo o documento e atualizando o cadastro...
              </p>
            )}
          </div>
          <div>
            <Label>Título *</Label>
            <Input value={form.titulo} onChange={(e) => setForm((p) => ({ ...p, titulo: e.target.value }))} placeholder="Ex: Folha de ponto 11/2026" />
          </div>
          {!item && (
            <div>
              <Label>Categoria</Label>
              <Select value={form.categoria} onValueChange={(v) => setForm((p) => ({ ...p, categoria: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIAS_EXTRAS.map((c) => (
                    <SelectItem key={c} value={c}>{CATEGORIAS_DOCUMENTO[c]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data do documento</Label>
              <Input type="date" value={form.data_documento} onChange={(e) => setForm((p) => ({ ...p, data_documento: e.target.value }))} />
            </div>
            <div>
              <Label>Validade</Label>
              <Input type="date" value={form.validade} onChange={(e) => setForm((p) => ({ ...p, validade: e.target.value }))} />
            </div>
          </div>
          <div>
            <Label>Conteúdo / palavras-chave</Label>
            <Textarea
              value={form.conteudo}
              onChange={(e) => setForm((p) => ({ ...p, conteudo: e.target.value }))}
              placeholder="Resumo do conteúdo para facilitar a busca (ex: advertência por atraso, exame periódico 2026)"
              rows={2}
            />
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={form.observacoes} onChange={(e) => setForm((p) => ({ ...p, observacoes: e.target.value }))} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSalvar} disabled={enviando || extraindo} className="bg-orange-500 hover:bg-orange-600">
            {enviando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}