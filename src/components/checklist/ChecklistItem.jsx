import React, { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, XCircle, MinusCircle, HelpCircle, ShoppingCart, Plus, Package, Trash2, ChevronDown, Search, Camera, X, Loader2 } from 'lucide-react';
import { cn } from "@/lib/utils";
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { matchProduto } from '@/lib/produtoSearch';
import SeloCompatibilidade from '@/components/produtos/SeloCompatibilidade';
import AlertaEstoqueBaixo, { estoqueBaixo } from '@/components/atendimento/AlertaEstoqueBaixo';
import BadgeEstoqueBaixo from '@/components/atendimento/BadgeEstoqueBaixo';
import { useOfertasPromocao, buscarOferta, aplicarDescontoPromocao, removerDescontoPromocao } from '@/lib/promocaoProduto';
import BoxPromocaoItem from '@/components/promocoes/BoxPromocaoItem';
import { useQuery } from '@tanstack/react-query';
import { valorUnitarioProduto, camposTempoItem, montarSugestaoMaoDeObra, horaTecnicaDe, calcularValorMaoDeObra, itemEhMaoDeObra } from '@/lib/maoDeObra';
import SugestaoMaoDeObraDialog from '@/components/atendimento/SugestaoMaoDeObraDialog';

const STATUS_CONFIG = {
  ok: { icon: CheckCircle2, color: 'bg-green-500 hover:bg-green-600', textColor: 'text-green-600' },
  com_defeito: { icon: XCircle, color: 'bg-red-500 hover:bg-red-600', textColor: 'text-red-600' },
  nao_possui: { icon: MinusCircle, color: 'bg-gray-400 hover:bg-gray-500', textColor: 'text-gray-500' },
  nao_verificado: { icon: HelpCircle, color: 'bg-yellow-500 hover:bg-yellow-600', textColor: 'text-yellow-600' }
};

export default function ChecklistItem({ item, value, onChange, onAutoSave, produtos = [], onOpenCadastro, produtosNaQueixa = [] }) {
  const [showProdutos, setShowProdutos] = useState(false);
  const [searchProduto, setSearchProduto] = useState('');
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [produtoAlerta, setProdutoAlerta] = useState(null);
  const { data: ofertas } = useOfertasPromocao();
  const { data: configs = [] } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => base44.entities.Configuracao.list(),
    staleTime: 5 * 60 * 1000,
  });
  const horaTecnica = horaTecnicaDe(configs[0]);
  const [sugestaoMO, setSugestaoMO] = useState(null);
  const [alertaQtd, setAlertaQtd] = useState(1);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const currentStatus = value?.status || 'nao_verificado';
  const produtosVinculados = value?.produtos || [];
  const StatusIcon = STATUS_CONFIG[currentStatus]?.icon || HelpCircle;

  const handleStatusChange = (newStatus) => {
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      status: newStatus,
      incluir_orcamento: newStatus === 'com_defeito' ? true : (value?.incluir_orcamento || false)
    });
  };

  const handleCommentChange = (e) => {
    const novoComentario = e.target.value;
    
    // Atualizar o comentário E propagar para as observações de todos os produtos
    const produtosAtualizados = (value?.produtos || []).map(pv => ({
      ...pv,
      observacao: novoComentario
    }));
    
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      comentario: novoComentario,
      produtos: produtosAtualizados
    });
  };

  const handleOrcamentoChange = (checked) => {
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      incluir_orcamento: checked
    });
  };

  // Produtos disponíveis para adicionar ao checklist = todos menos os já vinculados a este item e os que já estão na queixa
  const produtosDisponiveis = produtos
    .filter(p => !produtosVinculados.some(pv => pv.id === p.id))
    .filter(p => !produtosNaQueixa.includes(p.id));

  const handleAddProduto = (produtoId) => {
    const produto = produtos.find(p => p.id === produtoId);
    const valorInicial = valorUnitarioProduto(produto, null, horaTecnica);
    const novoProduto = { 
      id: produtoId, 
      quantidade: 1,
      valor_customizado: valorInicial,
      observacao: value?.comentario || '',
      ...camposTempoItem(produto),
    };
    const novosProdutos = [...produtosVinculados, novoProduto];
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
    if (estoqueBaixo(produto)) {
      setAlertaQtd(1);
      setProdutoAlerta(produto);
    }
    const sugestao = montarSugestaoMaoDeObra(produto, produtos, horaTecnica);
    if (sugestao && !novosProdutos.some(p => p.id === sugestao.labor.id)) {
      setSugestaoMO(sugestao);
    }
  };

  const confirmarSugestaoMO = () => {
    const labor = sugestaoMO?.labor;
    setSugestaoMO(null);
    if (!labor || produtosVinculados.some(p => p.id === labor.id)) return;
    const novoProduto = {
      id: labor.id,
      quantidade: 1,
      valor_customizado: valorUnitarioProduto(labor, null, horaTecnica),
      observacao: value?.comentario || '',
      ...camposTempoItem(labor),
    };
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: [...produtosVinculados, novoProduto]
    });
  };

  const handleProdutoTempo = (index, tempo) => {
    const novosProdutos = [...produtosVinculados];
    const tempoNum = tempo === '' ? '' : parseFloat(tempo) || 0;
    const atual = { ...novosProdutos[index], tempo_horas: tempoNum };
    if (horaTecnica > 0) {
      atual.valor_customizado = calcularValorMaoDeObra(tempoNum || 0, horaTecnica);
    }
    novosProdutos[index] = atual;
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
  };

  const handleRemoveProduto = (index) => {
    const novosProdutos = produtosVinculados.filter((_, i) => i !== index);
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
  };

  const handleProdutoQuantidade = (index, quantidade) => {
    const novosProdutos = [...produtosVinculados];
    const qtd = quantidade === '' ? '' : Math.max(1, parseInt(quantidade) || 1);
    novosProdutos[index] = { 
      ...novosProdutos[index], 
      quantidade: qtd 
    };
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
  };

  const handleProdutoValor = (index, valor) => {
    const novosProdutos = [...produtosVinculados];
    const valorNum = parseFloat(valor) || 0;
    novosProdutos[index] = { 
      ...novosProdutos[index], 
      valor_customizado: valorNum 
    };
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
  };

  const handleProdutoPromocao = (index, checked) => {
    const novosProdutos = [...produtosVinculados];
    const pv = novosProdutos[index];
    const oferta = buscarOferta(ofertas, pv);
    if (!oferta) return;
    novosProdutos[index] = checked ? aplicarDescontoPromocao(pv, oferta) : removerDescontoPromocao(pv);
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
  };

  const handleFotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingFoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      const novoValue = { ...value, item: item.item, categoria: item.categoria, foto_url: file_url };
      if (onAutoSave) {
        onAutoSave(novoValue); // salva no banco e atualiza estado no pai
      } else {
        onChange(novoValue);
      }
    } catch (err) {
      toast.error('Erro ao fazer upload da foto');
      console.error(err);
    } finally {
      setUploadingFoto(false);
      e.target.value = '';
    }
  };

  const handleRemoverFoto = () => {
    const novoValue = { ...value, item: item.item, categoria: item.categoria, foto_url: null };
    if (onAutoSave) {
      onAutoSave(novoValue);
    } else {
      onChange(novoValue);
    }
  };

  const handleProdutoObservacao = (index, observacao) => {
    const novosProdutos = [...produtosVinculados];
    novosProdutos[index] = { ...novosProdutos[index], observacao };
    onChange({
      ...value,
      item: item.item,
      categoria: item.categoria,
      produtos: novosProdutos
    });
  };

  return (
    <div className={cn(
      "p-4 rounded-xl border-2 transition-all",
      currentStatus === 'com_defeito' ? 'border-red-200 bg-red-50/50' : 
      currentStatus === 'ok' ? 'border-green-200 bg-green-50/50' : 
      'border-slate-200 bg-white'
    )}>
      <div className="flex items-start gap-3">
        <StatusIcon className={cn("w-6 h-6 mt-1 flex-shrink-0", STATUS_CONFIG[currentStatus]?.textColor)} />
        
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-slate-800 text-base mb-3">{item.item}</h4>
          
          {/* Status Buttons */}
          <div className="flex flex-wrap gap-2 mb-3">
            <Button
              type="button"
              size="sm"
              variant={currentStatus === 'ok' ? 'default' : 'outline'}
              className={cn(
                "h-10 px-4 text-sm font-medium",
                currentStatus === 'ok' && 'bg-green-500 hover:bg-green-600'
              )}
              onClick={() => handleStatusChange('ok')}
            >
              <CheckCircle2 className="w-4 h-4 mr-1" />
              OK
            </Button>
            <Button
              type="button"
              size="sm"
              variant={currentStatus === 'com_defeito' ? 'default' : 'outline'}
              className={cn(
                "h-10 px-4 text-sm font-medium",
                currentStatus === 'com_defeito' && 'bg-red-500 hover:bg-red-600'
              )}
              onClick={() => handleStatusChange('com_defeito')}
            >
              <XCircle className="w-4 h-4 mr-1" />
              Defeito
            </Button>
            <Button
              type="button"
              size="sm"
              variant={currentStatus === 'nao_possui' ? 'default' : 'outline'}
              className={cn(
                "h-10 px-4 text-sm font-medium",
                currentStatus === 'nao_possui' && 'bg-gray-400 hover:bg-gray-500'
              )}
              onClick={() => handleStatusChange('nao_possui')}
            >
              <MinusCircle className="w-4 h-4 mr-1" />
              Não Possui
            </Button>
          </div>

          {/* Comment */}
          <Textarea
            placeholder="Observações do técnico..."
            value={value?.comentario || ''}
            onChange={handleCommentChange}
            className="min-h-[60px] text-base resize-none mb-2"
          />

          {/* Foto do item */}
          <div className="mb-2">
            {value?.foto_url ? (
              <div className="relative inline-block mt-1">
                <img src={value.foto_url} alt="Foto do item" className="h-24 w-auto rounded-lg border border-slate-200 object-cover" />
                <button
                  type="button"
                  onClick={handleRemoverFoto}
                  className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center hover:bg-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2 mt-1">
                {/* Galeria/arquivo */}
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFotoUpload} />
                {/* Câmera (mobile) */}
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFotoUpload} />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFoto}
                  className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-orange-600 border border-dashed border-slate-300 hover:border-orange-400 rounded-lg px-3 py-1.5 transition-colors"
                >
                  {uploadingFoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>🖼️</span>}
                  {uploadingFoto ? 'Enviando...' : 'Galeria'}
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={uploadingFoto}
                  className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-orange-600 border border-dashed border-slate-300 hover:border-orange-400 rounded-lg px-3 py-1.5 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Câmera
                </button>
              </div>
            )}
          </div>

          {/* Include in budget */}
          {currentStatus === 'com_defeito' && (
            <>
              <div className="flex items-center gap-2 mt-2 p-2 bg-orange-50 rounded-lg border border-orange-200">
                <Checkbox
                  id={`orcamento-${item.id}`}
                  checked={value?.incluir_orcamento || false}
                  onCheckedChange={handleOrcamentoChange}
                />
                <label 
                  htmlFor={`orcamento-${item.id}`}
                  className="text-sm font-medium text-orange-700 cursor-pointer flex items-center gap-1"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Incluir no orçamento
                </label>
              </div>

              {/* Products Section */}
              <Collapsible open={showProdutos} onOpenChange={setShowProdutos} className="mt-3">
                <CollapsibleTrigger asChild>
                  <Button variant="outline" className="w-full justify-between" type="button">
                    <span className="flex items-center gap-2">
                      <Package className="w-4 h-4" />
                      Produtos/Serviços ({produtosVinculados.length})
                    </span>
                    <ChevronDown className={cn("w-4 h-4 transition-transform", showProdutos && "rotate-180")} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-3 mt-3">
                  {produtosVinculados.map((pv, idx) => {
                    const produto = produtos.find(p => p.id === pv.id);
                    if (!produto) return null;
                    
                    // CRÍTICO: FONTE ÚNICA DA VERDADE - valor salvo tem prioridade ABSOLUTA
                    // Se valor_customizado existe (mesmo que seja 0), usar ele
                    // Se não existe, é um item NOVO sendo adicionado agora, aí sim usar valor do cadastro
                    const isItemSalvo = pv.valor_customizado !== undefined && pv.valor_customizado !== null;
                    const valorUnitario = isItemSalvo ? Number(pv.valor_customizado) : Number(produto.valor);
                    const descontoItem = Number(pv.desconto_item) || 0;
                    const totalProduto = Math.max(0, (Number(pv.quantidade) || 0) * valorUnitario - descontoItem);
                    
                    return (
                      <div key={idx} className="p-3 bg-white rounded-lg border space-y-3">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 space-y-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium text-sm">{produto.nome}</p>
                              <BadgeEstoqueBaixo produto={produto} onClick={setProdutoAlerta} />
                            </div>

                            {(buscarOferta(ofertas, pv) || pv.aplicar_promocao) && (
                              <BoxPromocaoItem
                                oferta={buscarOferta(ofertas, pv)}
                                aplicado={!!pv.aplicar_promocao}
                                valorAtual={valorUnitario}
                                onToggle={(checked) => handleProdutoPromocao(idx, checked)}
                              />
                            )}
                            {pv.aplicar_promocao && !buscarOferta(ofertas, pv) && (
                              <span className="inline-block rounded border-2 border-[#15333E] bg-[#EBC75C] px-2 py-1 text-[10px] font-extrabold uppercase text-[#0f0e0e]">
                                Produto em promoção
                              </span>
                            )}
                            
                            <div className={`grid gap-2 ${itemEhMaoDeObra(pv, produto) ? 'grid-cols-3' : 'grid-cols-2'}`}>
                              {itemEhMaoDeObra(pv, produto) && (
                                <div>
                                  <Label className="text-xs text-slate-600">Tempo (h)</Label>
                                  <input
                                    type="number"
                                    step="0.25"
                                    min="0"
                                    value={pv.tempo_horas ?? ''}
                                    onChange={(e) => handleProdutoTempo(idx, e.target.value)}
                                    onFocus={(e) => e.target.select()}
                                    placeholder="0"
                                    className="w-full h-9 px-2 border rounded text-sm"
                                  />
                                </div>
                              )}
                              <div>
                                <Label className="text-xs text-slate-600">Quantidade</Label>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="1"
                                  value={pv.quantidade}
                                  onChange={(e) => handleProdutoQuantidade(idx, e.target.value)}
                                  onFocus={(e) => e.target.select()}
                                  onBlur={(e) => {
                                    if (e.target.value === '' || parseInt(e.target.value) < 1) {
                                      handleProdutoQuantidade(idx, '1');
                                    }
                                  }}
                                  className="w-full h-9 px-2 border rounded text-sm"
                                />
                              </div>
                              <div>
                                <Label className="text-xs text-slate-600">Valor Unit.</Label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={valorUnitario}
                                  onChange={(e) => handleProdutoValor(idx, parseFloat(e.target.value) || 0)}
                                  onFocus={(e) => e.target.select()}
                                  className="w-full h-9 px-2 border rounded text-sm"
                                />
                              </div>
                            </div>

                            <div>
                              <Label className="text-xs text-slate-600">Observações do Item</Label>
                              <Textarea
                                placeholder="Observações específicas deste item..."
                                value={pv.observacao || ''}
                                onChange={(e) => handleProdutoObservacao(idx, e.target.value)}
                                className="min-h-[60px] text-sm resize-none"
                              />
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t">
                              <span className="text-xs text-slate-500">
                                {pv.quantidade}x R$ {valorUnitario?.toFixed(2)}
                                {descontoItem > 0 && (
                                  <span className="ml-1 font-semibold text-emerald-700">
                                    - R$ {descontoItem.toFixed(2)} de desconto
                                  </span>
                                )}
                              </span>
                              <span className="text-sm font-semibold text-green-600">
                                Total: R$ {totalProduto.toFixed(2)}
                              </span>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            type="button"
                            onClick={() => handleRemoveProduto(idx)}
                            className="text-red-500 hover:text-red-700 flex-shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                          placeholder="Buscar por nome ou código..."
                          value={searchProduto}
                          onChange={(e) => setSearchProduto(e.target.value)}
                          className="pl-9 h-10 text-sm"
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={onOpenCadastro}
                        className="whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Novo
                      </Button>
                    </div>
                    
                    {searchProduto && (
                      <div className="max-h-48 overflow-y-auto space-y-1 border rounded-lg p-2 bg-white">
                        {produtosDisponiveis
                          .filter(p => matchProduto(p, searchProduto))
                          .map(p => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                handleAddProduto(p.id);
                                setSearchProduto('');
                              }}
                              className="w-full text-left p-2 hover:bg-slate-100 rounded text-sm flex items-center justify-between"
                            >
                              <span className="flex flex-col items-start gap-1">
                                <span>
                                  {p.codigo && <span className="text-slate-500">{p.codigo} - </span>}
                                  {p.nome}
                                </span>
                                <SeloCompatibilidade produto={p} termo={searchProduto} />
                              </span>
                              <span className="text-green-600 font-semibold text-xs">
                                R$ {p.valor?.toFixed(2)}
                              </span>
                            </button>
                          ))}
                        {produtosDisponiveis
                          .filter(p => matchProduto(p, searchProduto)).length === 0 && (
                          <p className="text-center py-2 text-slate-500 text-sm">
                            Nenhum produto encontrado
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </>
          )}
        </div>
      </div>
      <AlertaEstoqueBaixo
        produto={produtoAlerta}
        quantidade={alertaQtd}
        open={!!produtoAlerta}
        onClose={() => setProdutoAlerta(null)}
      />
      <SugestaoMaoDeObraDialog
        sugestao={sugestaoMO}
        onConfirm={confirmarSugestaoMO}
        onClose={() => setSugestaoMO(null)}
      />
    </div>
  );
}