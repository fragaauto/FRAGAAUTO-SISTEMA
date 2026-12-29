import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Trash2, Save, Loader2 } from 'lucide-react';
import { toast } from "sonner";
import { filtrarProdutos } from '@/lib/produtoSearch';
import SeloCompatibilidade from '@/components/produtos/SeloCompatibilidade';
import AlertaEstoqueBaixo, { estoqueBaixo } from '@/components/atendimento/AlertaEstoqueBaixo';
import BadgeEstoqueBaixo from '@/components/atendimento/BadgeEstoqueBaixo';
import SeletorVariacao from '@/components/produtos/SeletorVariacao';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useUnidade } from '@/lib/UnidadeContext';
import { calcularPrecoLista, listasAplicaveisProduto } from '@/lib/listaPrecos';
import SeletorListaPreco from '@/components/precos/SeletorListaPreco';
import BoxPromocaoItem from '@/components/promocoes/BoxPromocaoItem';
import {
  useOfertasPromocao,
  buscarOferta,
  aplicarDescontoPromocao,
  removerDescontoPromocao,
  rotuloPromocaoItem,
} from '@/lib/promocaoProduto';
import SugestaoMaoDeObraDialog from '@/components/atendimento/SugestaoMaoDeObraDialog';
import { valorUnitarioProduto, camposTempoItem, montarSugestaoMaoDeObra, horaTecnicaDe, calcularValorMaoDeObra, itemEhMaoDeObra } from '@/lib/maoDeObra';

export default function AdicionarItemOrcamento({ atendimento, produtos, user, onSave, isLoading }) {
  const { unidadeAtual } = useUnidade();
  const { data: listasPrecos = [] } = useQuery({
    queryKey: ['listas-precos', unidadeAtual?.id],
    queryFn: () => base44.entities.ListaPrecos.filter({ unidade_id: unidadeAtual?.id }),
    enabled: !!unidadeAtual?.id,
    staleTime: 5 * 60 * 1000,
  });
  const { data: ofertas } = useOfertasPromocao();
  const [search, setSearch] = useState('');
  const [itensLocais, setItensLocais] = useState([]);
  const [aberto, setAberto] = useState(false);
  const [produtoAlerta, setProdutoAlerta] = useState(null);
  const [alertaQtd, setAlertaQtd] = useState(1);
  const [produtoComVariacao, setProdutoComVariacao] = useState(null);
  const [sugestaoMO, setSugestaoMO] = useState(null);
  const { data: configs = [] } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => base44.entities.Configuracao.list(),
    staleTime: 5 * 60 * 1000,
  });
  const horaTecnica = horaTecnicaDe(configs[0]);

  const pagamentoLancado = !!atendimento?.status_pagamento;

  if (pagamentoLancado) return null;

  const itensOrcamentoExistentes = atendimento?.itens_orcamento || [];

  const produtosFiltrados = search.trim().length >= 2
    ? filtrarProdutos(produtos, search).filter(p => p.ativo !== false).slice(0, 10)
    : [];

  const adicionarItem = (produto) => {
    if (produto.variacoes?.length > 0) {
      setProdutoComVariacao(produto);
      return;
    }
    finalizarAdicao(produto, null);
  };

  const finalizarAdicao = (produto, variacao) => {
    const jaExiste = itensLocais.some(i => i.produto_id === produto.id && i.variacao_id === (variacao?.id || null));
    if (jaExiste) { toast.error('Produto já adicionado'); return; }
    const valorUnit = valorUnitarioProduto(produto, variacao, horaTecnica);
    setItensLocais(prev => [...prev, {
      produto_id: produto.id,
      codigo_produto: produto.codigo || '',
      nome: produto.nome + (variacao ? ` — ${variacao.nome}` : ''),
      quantidade: 1,
      valor_unitario: valorUnit,
      valor_total: valorUnit,
      vantagens: produto.vantagens || '',
      desvantagens: produto.desvantagens || '',
      status_aprovacao: 'pendente',
      status_servico: 'aguardando_autorizacao',
      observacao_item: variacao?.descricao || '',
      variacao_id: variacao?.id || '',
      variacao_nome: variacao?.nome || '',
      lista_preco_id: null,
      lista_preco_nome: '',
      origem: 'manual',
      ...camposTempoItem(produto),
    }]);
    setSearch('');
    if (estoqueBaixo(produto)) {
      setAlertaQtd(1);
      setProdutoAlerta(produto);
    }
    const sugestao = montarSugestaoMaoDeObra(produto, produtos, horaTecnica);
    if (sugestao) {
      const idsExistentes = [...itensLocais.map(i => i.produto_id), ...itensOrcamentoExistentes.map(i => i.produto_id)];
      if (!idsExistentes.includes(sugestao.labor.id)) setSugestaoMO(sugestao);
    }
  };

  const adicionarItemLivre = () => {
    setItensLocais(prev => [...prev, {
      produto_id: null,
      nome: '',
      quantidade: 1,
      valor_unitario: 0,
      valor_total: 0,
      status_aprovacao: 'pendente',
      status_servico: 'aguardando_autorizacao',
      observacao_item: '',
      lista_preco_id: null,
      lista_preco_nome: '',
      origem: 'manual',
    }]);
  };

  const atualizarItem = (idx, field, val) => {
    setItensLocais(prev => {
      const novo = [...prev];
      if (field === 'tempo_horas') {
        const tempo = val === '' ? '' : parseFloat(val) || 0;
        novo[idx] = { ...novo[idx], tempo_horas: tempo };
        if (horaTecnica > 0) {
          novo[idx].valor_unitario = calcularValorMaoDeObra(tempo || 0, horaTecnica);
          novo[idx].valor_total = Math.max(0, (novo[idx].quantidade || 1) * novo[idx].valor_unitario - (Number(novo[idx].desconto_item) || 0));
        }
        return novo;
      }
      if (field === 'quantidade') val = Math.max(1, parseInt(val) || 1);
      if (field === 'valor_unitario') val = parseFloat(val) || 0;
      novo[idx] = { ...novo[idx], [field]: val };
      if (field === 'quantidade' || field === 'valor_unitario') {
        // Item com promoção aplicada: recalcula o desconto para a nova quantidade/valor
        if (novo[idx].aplicar_promocao) {
          const ofertaItem = buscarOferta(ofertas, novo[idx]);
          if (ofertaItem) novo[idx] = aplicarDescontoPromocao(novo[idx], ofertaItem);
        }
        novo[idx].valor_total = Math.max(0, (novo[idx].quantidade || 1) * (novo[idx].valor_unitario || 0) - (Number(novo[idx].desconto_item) || 0));
      }
      return novo;
    });
  };

  const togglePromocao = (idx, checked) => {
    setItensLocais(prev => {
      const novo = [...prev];
      const ofertaItem = buscarOferta(ofertas, novo[idx]);
      novo[idx] = checked ? aplicarDescontoPromocao(novo[idx], ofertaItem) : removerDescontoPromocao(novo[idx]);
      novo[idx].valor_total = Math.max(0, (novo[idx].quantidade || 1) * (novo[idx].valor_unitario || 0) - (Number(novo[idx].desconto_item) || 0));
      return novo;
    });
  };

  const removerItem = (idx) => setItensLocais(prev => prev.filter((_, i) => i !== idx));

  const aplicarListaPreco = (idx, listaId) => {
    const item = itensLocais[idx];
    if (!item || !item.produto_id) return;
    const produto = produtos.find(p => p.id === item.produto_id);
    if (!produto) return;
    if (!listaId) {
      const variacao = item.variacao_id ? produto.variacoes?.find(v => v.id === item.variacao_id) : null;
      const precoBase = variacao
        ? (variacao.usar_faixa_preco ? (variacao.valor_minimo ?? variacao.valor) : variacao.valor)
        : (produto.usar_faixa_preco ? (produto.valor_minimo ?? produto.valor) : produto.valor);
      const valorUnit = Number(precoBase) || 0;
      setItensLocais(prev => {
        const novo = [...prev];
        novo[idx] = { ...novo[idx], lista_preco_id: null, lista_preco_nome: '', valor_unitario: valorUnit, valor_total: valorUnit * (novo[idx].quantidade || 1) };
        return novo;
      });
      return;
    }
    const lista = listasPrecos.find(l => l.id === listaId);
    if (!lista) return;
    const novoPreco = calcularPrecoLista(produto, lista);
    if (novoPreco == null) return;
    setItensLocais(prev => {
      const novo = [...prev];
      novo[idx] = { ...novo[idx], lista_preco_id: listaId, lista_preco_nome: lista.nome, valor_unitario: novoPreco, valor_total: novoPreco * (novo[idx].quantidade || 1) };
      return novo;
    });
  };

  const handleSalvar = () => {
    for (const item of itensLocais) {
      if (!item.nome?.trim()) { toast.error('Informe o nome de todos os itens'); return; }
      if (item.valor_unitario <= 0) { toast.error(`Informe o valor de "${item.nome}"`); return; }
    }
    const todos = [...itensOrcamentoExistentes, ...itensLocais];
    onSave(todos);
    setItensLocais([]);
    setAberto(false);
  };

  return (
    <Card className="border-blue-200 bg-blue-50/40">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold text-blue-800 flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Adicionar Produtos / Serviços ao Orçamento
          </CardTitle>
          {!aberto && (
            <Button size="sm" onClick={() => setAberto(true)} className="bg-blue-600 hover:bg-blue-700 h-8 text-xs">
              <Plus className="w-3 h-3 mr-1" /> Adicionar
            </Button>
          )}
        </div>
      </CardHeader>

      {aberto && (
        <CardContent className="space-y-4">
          {/* Busca produto */}
          <div>
            <Label className="text-xs text-slate-600 mb-1 block">Buscar produto cadastrado</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                className="pl-9 text-sm"
                placeholder="Digite o nome ou código..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            {produtosFiltrados.length > 0 && (
              <div className="mt-1 border rounded-lg bg-white shadow-sm max-h-48 overflow-y-auto">
                {produtosFiltrados.map(p => (
                  <button
                    key={p.id}
                    onClick={() => adicionarItem(p)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 flex items-center justify-between border-b last:border-b-0"
                  >
                    <span className="flex flex-col items-start gap-1">
                      <span className="flex items-center gap-1.5">
                        {p.codigo && <span className="text-slate-400 mr-1">{p.codigo} -</span>}
                        {p.nome}
                        {p.variacoes?.length > 0 && (
                          <span className="text-xs bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                            {p.variacoes.length} var.
                          </span>
                        )}
                      </span>
                      <SeloCompatibilidade produto={p} termo={search} />
                    </span>
                    <span className="text-green-700 font-semibold text-xs ml-2 whitespace-nowrap">
                      {p.usar_faixa_preco
                        ? `R$ ${(p.valor_minimo || 0).toFixed(2)} – R$ ${(p.valor_maximo || 0).toFixed(2)}`
                        : `R$ ${p.valor?.toFixed(2)}`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs text-slate-400">ou</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <Button size="sm" variant="outline" onClick={adicionarItemLivre} className="w-full text-xs border-dashed">
            <Plus className="w-3 h-3 mr-1" /> Adicionar item livre (sem cadastro)
          </Button>

          {/* Itens a adicionar */}
          {itensLocais.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-600">Itens a adicionar ({itensLocais.length})</p>
              {itensLocais.map((item, idx) => (
                <div key={idx} className="p-3 bg-white border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    {item.produto_id ? (
                      <div>
                        <p className="text-sm font-medium text-slate-800">{item.nome}</p>
                        <BadgeEstoqueBaixo produto={produtos.find(p => p.id === item.produto_id)} onClick={setProdutoAlerta} className="mt-1" />
                      </div>
                    ) : (
                      <Input
                        className="text-sm h-8 flex-1 mr-2"
                        placeholder="Nome do serviço / produto"
                        value={item.nome}
                        onChange={e => atualizarItem(idx, 'nome', e.target.value)}
                      />
                    )}
                    <Button size="icon" variant="ghost" onClick={() => removerItem(idx)} className="h-7 w-7 text-red-400 flex-shrink-0">
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                  <div className={`grid gap-2 ${itemEhMaoDeObra(item, produtos.find(p => p.id === item.produto_id)) ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    {itemEhMaoDeObra(item, produtos.find(p => p.id === item.produto_id)) && (
                      <div>
                        <Label className="text-xs">Tempo (h)</Label>
                        <Input type="number" step="0.25" min="0" value={item.tempo_horas ?? ''}
                          onChange={e => atualizarItem(idx, 'tempo_horas', e.target.value)}
                          className="h-8 text-sm" />
                      </div>
                    )}
                    <div>
                      <Label className="text-xs">Qtd</Label>
                      <Input type="number" min="1" value={item.quantidade}
                        onChange={e => atualizarItem(idx, 'quantidade', e.target.value)}
                        className="h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs">Valor Unitário (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={item.valor_unitario}
                        onChange={e => atualizarItem(idx, 'valor_unitario', e.target.value)}
                        className="h-8 text-sm" />
                    </div>
                  </div>
                  <BoxPromocaoItem
                    oferta={buscarOferta(ofertas, item)}
                    aplicado={!!item.aplicar_promocao}
                    valorAtual={item.valor_unitario}
                    onToggle={(checked) => togglePromocao(idx, checked)}
                  />
                  {item.aplicar_promocao && !buscarOferta(ofertas, item) && (
                    <p className="text-[11px] font-bold uppercase text-[#0f7a3d]">{rotuloPromocaoItem(item)}</p>
                  )}
                  {item.produto_id && listasAplicaveisProduto(listasPrecos, produtos.find(p => p.id === item.produto_id)).length > 0 && (
                    <div className="mt-2">
                      <Label className="text-xs">Lista de Preço</Label>
                      <SeletorListaPreco
                        listas={listasAplicaveisProduto(listasPrecos, produtos.find(p => p.id === item.produto_id))}
                        value={item.lista_preco_id}
                        onChange={(listaId) => aplicarListaPreco(idx, listaId)}
                        className="h-8 text-xs"
                      />
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <Input
                      className="text-xs h-7 flex-1 mr-2"
                      placeholder="Observações..."
                      value={item.observacao_item}
                      onChange={e => atualizarItem(idx, 'observacao_item', e.target.value)}
                    />
                    <span className="text-xs font-bold text-green-700 whitespace-nowrap">
                      R$ {item.valor_total?.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-sm font-bold text-slate-700">
                  Total a adicionar: R$ {itensLocais.reduce((s, i) => s + (i.valor_total || 0), 0).toFixed(2)}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setItensLocais([]); setAberto(false); }}>
                    Cancelar
                  </Button>
                  <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={handleSalvar} disabled={isLoading}>
                    {isLoading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Save className="w-3 h-3 mr-1" />}
                    Salvar no Orçamento
                  </Button>
                </div>
              </div>
            </div>
          )}

          {itensLocais.length === 0 && (
            <div className="flex justify-end">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setAberto(false)}>Fechar</Button>
            </div>
          )}
        </CardContent>
      )}
      <AlertaEstoqueBaixo
        produto={produtoAlerta}
        quantidade={alertaQtd}
        open={!!produtoAlerta}
        onClose={() => setProdutoAlerta(null)}
      />
      <SeletorVariacao
        produto={produtoComVariacao}
        open={!!produtoComVariacao}
        onClose={() => setProdutoComVariacao(null)}
        onSelect={(variacao) => {
          finalizarAdicao(produtoComVariacao, variacao);
          setProdutoComVariacao(null);
        }}
      />
      <SugestaoMaoDeObraDialog
        sugestao={sugestaoMO}
        onConfirm={() => {
          const labor = sugestaoMO?.labor;
          setSugestaoMO(null);
          if (labor) finalizarAdicao(labor, null);
        }}
        onClose={() => setSugestaoMO(null)}
      />
    </Card>
  );
}