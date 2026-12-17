import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { CATEGORIAS_DOCUMENTO, CATEGORIAS_EXTRAS } from '@/lib/documentosFuncionario';
import { extrairDadosDocumento, aplicarDadosNoFuncionario } from '@/lib/extrairDadosDocumento';
import { ACEITA_MIDIA } from '@/lib/midiaDocumento';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

export default function UploadDocumentoModal({ open, onOpenChange, funcionario, item, docExistente, onSaved }) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [fileUri, setFileUri] = useState('');
  const [enviandoArquivo, setEnviandoArquivo] = useState(false);
  const [extraindo, setExtraindo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [form, setForm] = useState({
    titulo: '', categoria: 'ponto', data_documento: '', validade: '', conteudo: '', observacoes: '',
  });
  const uploadRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setFileUri('');
    setErro('');
    setEnviandoArquivo(false);
    setExtraindo(false);
    setEnviando(false);
    uploadRef.current = null;
    setForm({
      titulo: item?.titulo || docExistente?.titulo || '',
      categoria: item?.categoria || docExistente?.categoria || 'ponto',
      data_documento: docExistente?.data_documento?.slice(0, 10) || new Date().toISOString().slice(0, 10),
      validade: docExistente?.validade?.slice(0, 10) || '',
      conteudo: docExistente?.conteudo || '',
      observacoes: docExistente?.observacoes || '',
    });
  }, [open, item?.key, docExistente?.id]);

  const iniciarUpload = (arquivo) => {
    const promise = base44.integrations.Core.UploadPrivateFile({ file: arquivo })
      .then((resposta) => {
        const uri = resposta?.file_uri || resposta?.data?.file_uri;
        if (!uri) throw new Error('O arquivo não foi aceito pelo servidor');
        setFileUri(uri);
        return uri;
      });
    uploadRef.current = { file: arquivo, promise };
    return promise;
  };

  const handleArquivo = async (selecionado) => {
    setFile(selecionado || null);
    setFileUri('');
    setErro('');
    uploadRef.current = null;
    if (!selecionado) return;

    setEnviandoArquivo(true);
    try {
      const uri = await iniciarUpload(selecionado);
      setEnviandoArquivo(false);

      const tipo = selecionado.type || '';
      const podeExtrair = tipo === 'application/pdf'
        || tipo.startsWith('image/')
        || /\.(pdf|jpe?g|png|webp)$/i.test(selecionado.name || '');
      if (!podeExtrair) return;

      setExtraindo(true);
      try {
        const dados = await extrairDadosDocumento(uri);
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
    } catch (e) {
      setEnviandoArquivo(false);
      setErro('Não foi possível enviar o arquivo. Verifique a conexão e tente novamente.');
    }
  };

  const garantirArquivoEnviado = async () => {
    if (!file) return docExistente?.file_uri || '';
    if (fileUri) return fileUri;
    if (uploadRef.current && uploadRef.current.file === file) {
      return await uploadRef.current.promise;
    }
    return await iniciarUpload(file);
  };

  const handleSalvar = async () => {
    setErro('');
    if (!file && !docExistente) {
      setErro('Selecione o arquivo do documento.');
      return;
    }
    if (!form.titulo.trim()) {
      setErro('Informe o título do documento.');
      return;
    }
    if (!funcionario?.id) {
      setErro('Funcionário não identificado. Feche a ficha e abra novamente.');
      return;
    }

    setEnviando(true);
    try {
      const file_uri = await garantirArquivoEnviado();
      const nome_arquivo = file ? file.name : (docExistente?.nome_arquivo || '');
      const dados = {
        funcionario_id: funcionario.id,
        funcionario_nome: funcionario.nome_completo,
        titulo: form.titulo.trim(),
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
      onOpenChange?.(false);
      onSaved?.();
    } catch (e) {
      const msg = e?.message ? `Não foi possível salvar: ${e.message}` : 'Não foi possível salvar o documento. Tente novamente.';
      setErro(msg);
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
            <Input
              type="file"
              accept={ACEITA_MIDIA}
              onChange={(e) => handleArquivo(e.target.files?.[0] || null)}
              disabled={enviandoArquivo || enviando}
            />
            {file && <p className="text-xs text-green-600 mt-1">{file.name}</p>}
            {enviandoArquivo && (
              <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />Enviando o arquivo...
              </p>
            )}
            {!enviandoArquivo && extraindo && (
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
          {erro && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{erro}</span>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>Cancelar</Button>
          <Button onClick={handleSalvar} disabled={enviando} className="bg-orange-500 hover:bg-orange-600">
            {enviando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}