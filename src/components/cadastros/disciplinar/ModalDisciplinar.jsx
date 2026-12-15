import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { PenLine, Loader2, X, Info } from 'lucide-react';
import { toast } from 'sonner';
import AssinaturaDigital from '@/components/assinatura/AssinaturaDigital';
import { getTipoDisciplinar } from '@/lib/disciplinar/tipos';
import { abrirJanelaImpressao, imprimirDocumento, gerarPdfArquivo } from '@/lib/disciplinar/impressao';
import { formatarData } from '@/lib/documentosFuncionario';

function Campo({ campo, valor, onChange }) {
  const span = campo.span === 2 ? 'col-span-2' : 'col-span-1';

  if (campo.type === 'textarea') {
    return (
      <div className={span}>
        <Label>{campo.label}{campo.required ? ' *' : ''}</Label>
        <Textarea value={valor || ''} onChange={(e) => onChange(e.target.value)} rows={3} />
      </div>
    );
  }
  if (campo.type === 'checks') {
    const selecionados = Array.isArray(valor) ? valor : [];
    return (
      <div className={span}>
        <Label>{campo.label}</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-1">
          {campo.options.map((opcao) => (
            <label key={opcao} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <Checkbox
                checked={selecionados.includes(opcao)}
                onCheckedChange={(checked) => {
                  onChange(checked ? [...selecionados, opcao] : selecionados.filter((o) => o !== opcao));
                }}
                className="mt-0.5"
              />
              <span>{opcao}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (campo.type === 'select') {
    return (
      <div className={span}>
        <Label>{campo.label}</Label>
        <Select value={valor || ''} onValueChange={onChange}>
          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
          <SelectContent>
            {campo.options.map((opcao) => <SelectItem key={opcao} value={opcao}>{opcao}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    );
  }
  return (
    <div className={span}>
      <Label>{campo.label}{campo.required ? ' *' : ''}</Label>
      <Input
        type={campo.type === 'money' ? 'number' : campo.type}
        step={campo.type === 'money' ? '0.01' : undefined}
        value={valor || ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export default function ModalDisciplinar({ open, onOpenChange, funcionario, tipoKey }) {
  const queryClient = useQueryClient();
  const tipo = getTipoDisciplinar(tipoKey);
  const [dados, setDados] = useState({});
  const [assinaturas, setAssinaturas] = useState({});
  const [assinando, setAssinando] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!open) return;
    const hoje = new Date().toISOString().slice(0, 10);
    const iniciais = {};
    (tipo?.campos || []).forEach((campo) => {
      if (campo.type === 'date' && ['data', 'data_reuniao', 'data_fato'].includes(campo.name)) iniciais[campo.name] = hoje;
      if (campo.type === 'checks') iniciais[campo.name] = [];
    });
    setDados(iniciais);
    setAssinaturas({});
  }, [open, tipoKey]);

  if (!tipo) return null;

  const assinadoDigitalmente = Object.values(assinaturas).some((s) => s?.imagem);

  const handleSalvar = async () => {
    const obrigatorio = tipo.campos.find((c) => c.required);
    if (obrigatorio && !dados[obrigatorio.name]) return toast.error(`Preencha: ${obrigatorio.label}`);

    const janela = abrirJanelaImpressao();
    setSalvando(true);
    try {
      const dataDocumento = dados.data || dados.data_reuniao || dados.data_fato || new Date().toISOString().slice(0, 10);
      const existentes = await base44.entities.RegistroDisciplinar.list({ limit: 500 });
      const proximoNumero = (existentes?.items || []).reduce((maior, r) => Math.max(maior, Number(r.numero) || 0), 0) + 1;
      const registro = await base44.entities.RegistroDisciplinar.create({
        funcionario_id: funcionario.id,
        funcionario_nome: funcionario.nome_completo,
        tipo: tipo.key,
        titulo: tipo.titulo,
        numero: proximoNumero,
        data_documento: dataDocumento,
        dados: { ...dados, numero: proximoNumero },
        assinaturas,
        assinado_digitalmente: assinadoDigitalmente,
        status: 'pendente_assinatura',
      });

      if (!imprimirDocumento(registro, funcionario, janela)) {
        toast.error('Permita pop-ups para imprimir o documento');
      }

      if (assinadoDigitalmente) {
        try {
          const file = await gerarPdfArquivo(registro, funcionario);
          const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
          const documento = await base44.entities.DocumentoFuncionario.create({
            funcionario_id: funcionario.id,
            funcionario_nome: funcionario.nome_completo,
            titulo: `${tipo.titulo} nº ${proximoNumero} — ${formatarData(dataDocumento)}`,
            categoria: 'disciplinar',
            obrigatorio: false,
            file_uri,
            nome_arquivo: file.name,
            data_documento: dataDocumento,
            conteudo: dados.descricao_fato || dados.conduta || '',
          });
          await base44.entities.RegistroDisciplinar.update(registro.id, {
            status: 'anexado',
            documento_funcionario_id: documento.id,
          });
          toast.success('Documento assinado e anexado à ficha do funcionário');
        } catch (e) {
          toast.error('Documento salvo, mas o PDF não foi anexado. Anexe pelo aviso no card do funcionário.');
        }
      } else {
        toast.success('Documento salvo. Pendente documento assinado: imprima, colha as assinaturas e anexe o PDF.');
      }

      queryClient.invalidateQueries({ queryKey: ['registros_disciplinares'] });
      queryClient.invalidateQueries({ queryKey: ['documentos_funcionario', funcionario.id] });
      queryClient.invalidateQueries({ queryKey: ['documentos_funcionario_todos'] });
      onOpenChange(false);
    } catch (e) {
      toast.error(e?.message || 'Erro ao salvar o documento');
      if (janela) janela.close();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} modal={!assinando}>
        <DialogContent
          className="max-w-3xl"
          onPointerDownOutside={(e) => {
            if (e.target?.closest?.('[data-assinatura-digital]')) e.preventDefault();
          }}
          onFocusOutside={(e) => {
            if (e.target?.closest?.('[data-assinatura-digital]')) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (e.target?.closest?.('[data-assinatura-digital]')) e.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>{tipo.titulo}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
              <b className="text-slate-800">{funcionario?.nome_completo}</b>
              {funcionario?.funcao_nome ? ` · ${funcionario.funcao_nome}` : ''}
              {funcionario?.data_admissao ? ` · Admissão: ${formatarData(funcionario.data_admissao)}` : ''}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {tipo.campos.map((campo) => (
                <Campo
                  key={campo.name}
                  campo={campo}
                  valor={dados[campo.name]}
                  onChange={(valor) => setDados((p) => ({ ...p, [campo.name]: valor }))}
                />
              ))}
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center gap-2 mb-1">
                <PenLine className="w-4 h-4 text-orange-500" />
                <p className="text-sm font-semibold text-slate-800">Assinaturas digitais</p>
                <span className="text-xs text-slate-500">(opcional)</span>
              </div>
              <p className="text-xs text-slate-500 mb-3 flex items-start gap-1">
                <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                Se assinar digitalmente, o documento já é anexado à ficha do funcionário ao salvar. Sem assinatura digital, imprima e anexe o PDF assinado depois.
              </p>
              <div className="space-y-2">
                {tipo.assinantes.map((signatario) => {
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
            <Button onClick={handleSalvar} disabled={salvando} className="bg-orange-500 hover:bg-orange-600">
              {salvando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Salvar e imprimir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {assinando && (
        <AssinaturaDigital
          title={`Assinatura — ${tipo.assinantes.find((s) => s.key === assinando)?.label || ''}`}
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