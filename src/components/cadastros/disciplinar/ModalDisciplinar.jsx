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
import FotosDisciplinar from './FotosDisciplinar';
import CriteriosDesempenho from './CriteriosDesempenho';

function Campo({ campo, valor, onChange }) {
  const span = campo.span === 2 ? 'col-span-2' : 'col-span-1';

  if (campo.type === 'criterios') {
    return <CriteriosDesempenho valor={valor} onChange={onChange} />;
  }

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

export default function ModalDisciplinar({ open, onOpenChange, funcionario, tipoKey, registro }) {
  const queryClient = useQueryClient();
  const tipo = getTipoDisciplinar(tipoKey || registro?.tipo);
  const editando = !!registro?.id;
  const [dados, setDados] = useState({});
  const [assinaturas, setAssinaturas] = useState({});
  const [assinando, setAssinando] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [fotos, setFotos] = useState([]);

  useEffect(() => {
    if (!open) return;
    if (registro?.id) {
      setDados({ ...(registro.dados || {}) });
      setAssinaturas(registro.assinaturas || {});
      setFotos(registro.fotos || []);
      return;
    }
    const hoje = new Date().toISOString().slice(0, 10);
    const iniciais = {};
    (tipo?.campos || []).forEach((campo) => {
      if (campo.type === 'date' && ['data', 'data_reuniao', 'data_fato'].includes(campo.name)) iniciais[campo.name] = hoje;
      if (campo.type === 'checks') iniciais[campo.name] = [];
      if (campo.type === 'criterios') iniciais[campo.name] = {};
    });
    setDados(iniciais);
    setAssinaturas({});
    setFotos([]);
  }, [open, tipoKey, registro?.id]);

  if (!tipo) return null;

  const assinadoDigitalmente = Object.values(assinaturas).some((s) => s?.imagem);

  const handleSalvar = async () => {
    const obrigatorio = tipo.campos.find((c) => c.required);
    if (obrigatorio && !dados[obrigatorio.name]) return toast.error(`Preencha: ${obrigatorio.label}`);

    const janela = abrirJanelaImpressao();
    setSalvando(true);
    try {
      const dataDocumento = dados.data || dados.data_reuniao || dados.data_fato || registro?.data_documento || new Date().toISOString().slice(0, 10);
      let numero = registro?.numero;
      if (!numero) {
        const existentes = await base44.entities.RegistroDisciplinar.list({ limit: 500 });
        // Usa o menor número livre: documentos excluídos antes de assinar liberam a numeração.
        const usados = new Set((existentes?.items || []).map((r) => Number(r.numero) || 0));
        numero = 1;
        while (usados.has(numero)) numero += 1;
      }

      const dadosRegistro = {
        titulo: tipo.titulo,
        numero,
        data_documento: dataDocumento,
        dados: { ...dados, numero },
        fotos,
        assinaturas,
        assinado_digitalmente: assinadoDigitalmente,
      };

      let registroId = registro?.id;
      if (editando) {
        await base44.entities.RegistroDisciplinar.update(registro.id, dadosRegistro);
      } else {
        const criado = await base44.entities.RegistroDisciplinar.create({
          funcionario_id: funcionario.id,
          funcionario_nome: funcionario.nome_completo,
          tipo: tipo.key,
          status: 'pendente_assinatura',
          ...dadosRegistro,
        });
        registroId = criado.id;
      }

      const objeto = { ...(registro || {}), id: registroId, tipo: tipo.key, ...dadosRegistro };

      const impresso = await imprimirDocumento(objeto, funcionario, janela);
      if (!impresso) {
        toast.error('Permita pop-ups para imprimir o documento');
      }

      if (assinadoDigitalmente) {
        try {
          const file = await gerarPdfArquivo(objeto, funcionario);
          const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
          const dadosDocumento = {
            funcionario_id: funcionario.id,
            funcionario_nome: funcionario.nome_completo,
            titulo: `${tipo.titulo} nº ${numero} — ${formatarData(dataDocumento)}`,
            categoria: 'disciplinar',
            obrigatorio: false,
            file_uri,
            nome_arquivo: file.name,
            data_documento: dataDocumento,
            conteudo: dados.descricao_fato || dados.conduta || '',
          };
          if (registro?.documento_funcionario_id) {
            await base44.entities.DocumentoFuncionario.update(registro.documento_funcionario_id, dadosDocumento);
            await base44.entities.RegistroDisciplinar.update(registroId, { status: 'anexado' });
          } else {
            const documento = await base44.entities.DocumentoFuncionario.create(dadosDocumento);
            await base44.entities.RegistroDisciplinar.update(registroId, { status: 'anexado', documento_funcionario_id: documento.id });
          }
          toast.success(editando ? 'Documento atualizado e anexado à ficha do funcionário' : 'Documento assinado e anexado à ficha do funcionário');
        } catch (e) {
          toast.error('Documento salvo, mas o PDF não foi anexado. Anexe pelo aviso no card do funcionário.');
        }
      } else {
        toast.success(editando
          ? 'Documento atualizado. Continua pendente da via assinada.'
          : 'Documento salvo. Pendente documento assinado: imprima, colha as assinaturas e anexe o PDF.');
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
            <DialogTitle>{editando ? `${tipo.titulo} — nº ${registro.numero || ''}` : tipo.titulo}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {editando && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800">
                Editando documento ainda não assinado. O número {registro.numero} é mantido e continua pendente até a via assinada ser anexada.
              </div>
            )}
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

            <FotosDisciplinar fotos={fotos} onChange={setFotos} />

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
              {editando ? 'Salvar e reimprimir' : 'Salvar e imprimir'}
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