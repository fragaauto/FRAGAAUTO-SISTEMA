import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Loader2, PenLine, Printer, Save, X, Info } from 'lucide-react';
import { toast } from 'sonner';
import AssinaturaDigital from '@/components/assinatura/AssinaturaDigital';
import { MODELOS, modelosDoItem, valoresIniciais } from '@/lib/documentosAdmissao/modelos';
import { documentoCompleto, documentoCorpo } from '@/lib/documentosAdmissao/html';
import { imprimirHtml, gerarPdfDocumento } from '@/lib/documentosAdmissao/impressao';
import { formatarData } from '@/lib/documentosFuncionario';

const foraAssinatura = (e) => !!e.target?.closest?.('[data-assinatura-digital]');

export default function ModalGerarDocumento({ open, onOpenChange, funcionario, item, onSaved }) {
  const queryClient = useQueryClient();
  const chaves = useMemo(() => modelosDoItem(item?.key), [item?.key]);
  const [modeloKey, setModeloKey] = useState('');
  const [dados, setDados] = useState({});
  const [assinaturas, setAssinaturas] = useState({});
  const [assinando, setAssinando] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setModeloKey(chaves[0] || '');
    setDados(valoresIniciais(funcionario));
    setAssinaturas({});
    setAssinando(null);
  }, [open, item?.key]);

  const modelo = MODELOS[modeloKey];
  const html = modelo ? documentoCompleto(modelo, funcionario, dados, assinaturas) : '';
  const assinado = Object.values(assinaturas).some((s) => s?.imagem);

  const imprimir = () => {
    if (!imprimirHtml(html)) toast.error('Permita pop-ups para imprimir o documento');
  };

  const salvar = async () => {
    if (!modelo) return;
    setSalvando(true);
    try {
      const dataDoc = dados.data_documento || new Date().toISOString().slice(0, 10);
      const nomeArquivo = `${modelo.key}-${(funcionario?.nome_completo || 'colaborador')
        .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}.pdf`;
      const file = await gerarPdfDocumento(documentoCorpo(modelo, funcionario, dados, assinaturas), nomeArquivo);
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      await base44.entities.DocumentoFuncionario.create({
        funcionario_id: funcionario.id,
        funcionario_nome: funcionario.nome_completo,
        titulo: `${modelo.titulo} — ${formatarData(dataDoc)}`,
        categoria: 'assinatura',
        tipo_documento: item?.key || null,
        obrigatorio: true,
        file_uri,
        nome_arquivo: nomeArquivo,
        data_documento: dataDoc,
        conteudo: `${modelo.titulo} gerado pelo sistema e assinado digitalmente`,
      });
      toast.success('Documento assinado e anexado à ficha do funcionário');
      queryClient.invalidateQueries({ queryKey: ['documentos_funcionario', funcionario.id] });
      queryClient.invalidateQueries({ queryKey: ['documentos_funcionario_todos'] });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast.error(e?.message || 'Não foi possível salvar o documento');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-5xl"
          onPointerDownOutside={(e) => { if (foraAssinatura(e)) e.preventDefault(); }}
          onFocusOutside={(e) => { if (foraAssinatura(e)) e.preventDefault(); }}
          onInteractOutside={(e) => { if (foraAssinatura(e)) e.preventDefault(); }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-orange-500" />
              Gerar documento — {item?.titulo}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 max-h-[74vh] overflow-y-auto pr-1">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
              <b className="text-slate-800">{funcionario?.nome_completo}</b>
              {funcionario?.funcao_nome ? ` · ${funcionario.funcao_nome}` : ''}
              {funcionario?.data_admissao ? ` · Admissão: ${formatarData(funcionario.data_admissao)}` : ''}
            </div>

            {chaves.length > 1 && (
              <div>
                <Label className="text-xs">Modelo do documento</Label>
                <Select value={modeloKey} onValueChange={setModeloKey}>
                  <SelectTrigger><SelectValue placeholder="Selecione o modelo" /></SelectTrigger>
                  <SelectContent>
                    {chaves.map((chave) => (
                      <SelectItem key={chave} value={chave}>
                        {MODELOS[chave].titulo} — {MODELOS[chave].subtitulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <p className="text-xs text-slate-500 mb-2 flex items-start gap-1">
                <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                Todos os campos são opcionais. O que ficar em branco sai como espaço para preencher à mão.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(modelo?.campos || []).map((campo) => (
                  <div key={campo.name} className={campo.span === 2 ? 'col-span-2' : ''}>
                    <Label className="text-xs">{campo.label}</Label>
                    <Input
                      type={campo.type === 'money' ? 'number' : campo.type || 'text'}
                      step={campo.type === 'money' ? '0.01' : undefined}
                      value={dados[campo.name] || ''}
                      onChange={(e) => setDados((p) => ({ ...p, [campo.name]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1">Prévia do documento</p>
              <iframe
                title="Prévia do documento"
                srcDoc={html}
                className="w-full h-[420px] bg-white border border-slate-200 rounded-lg"
              />
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center gap-2 mb-1">
                <PenLine className="w-4 h-4 text-orange-500" />
                <p className="text-sm font-semibold text-slate-800">Assinaturas digitais</p>
                <span className="text-xs text-slate-500">(opcional)</span>
              </div>
              <p className="text-xs text-slate-500 mb-3">
                Se assinar digitalmente, o documento já é salvo e anexado à ficha do funcionário. Sem assinatura, use Imprimir e anexe o PDF assinado depois.
              </p>
              <div className="space-y-2">
                {(modelo?.assinantes || []).map((signatario) => {
                  const sig = assinaturas[signatario.key] || {};
                  return (
                    <div key={signatario.key} className="flex items-center gap-2 border border-slate-200 rounded-lg p-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-700 truncate">{signatario.label}</p>
                        <Input
                          className="h-8 mt-1 text-sm"
                          placeholder="Nome de quem assina"
                          value={sig.nome || ''}
                          onChange={(e) => setAssinaturas((p) => ({ ...p, [signatario.key]: { ...p[signatario.key], nome: e.target.value } }))}
                        />
                      </div>
                      {sig.imagem && <img src={sig.imagem} alt="assinatura" className="h-9" />}
                      <Button type="button" size="sm" variant="outline" onClick={() => setAssinando(signatario.key)}>
                        <PenLine className="w-3 h-3 mr-1" />{sig.imagem ? 'Refazer' : 'Assinar'}
                      </Button>
                      {sig.imagem && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-red-500"
                          onClick={() => setAssinaturas((p) => ({ ...p, [signatario.key]: { ...p[signatario.key], imagem: null } }))}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button variant="outline" onClick={imprimir} disabled={!modelo}>
              <Printer className="w-4 h-4 mr-1" />Imprimir
            </Button>
            <Button
              onClick={salvar}
              disabled={!modelo || !assinado || salvando}
              className="bg-orange-500 hover:bg-orange-600"
              title={assinado ? 'Salvar na ficha do funcionário' : 'Assine digitalmente para salvar na ficha'}
            >
              {salvando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Assinar e salvar na ficha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {assinando && modelo && (
        <AssinaturaDigital
          title={`Assinatura — ${modelo.assinantes.find((s) => s.key === assinando)?.label || ''}`}
          onClose={() => setAssinando(null)}
          onSave={(imagem) => {
            setAssinaturas((p) => ({ ...p, [assinando]: { ...p[assinando], imagem } }));
            setAssinando(null);
          }}
        />
      )}
    </>
  );
}