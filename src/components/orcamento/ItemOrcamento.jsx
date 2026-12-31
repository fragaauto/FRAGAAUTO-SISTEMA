import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Trash2, Wrench, Package, Tag } from 'lucide-react';
import AtribuirTecnicoModal from './AtribuirTecnicoModal';
import SeletorListaPreco from '@/components/precos/SeletorListaPreco';
import { calcularPrecoLista, listasAplicaveisProduto } from '@/lib/listaPrecos';
import { useOfertasPromocao, buscarOferta, aplicarDescontoPromocao, removerDescontoPromocao, rotuloPromocaoItem } from '@/lib/promocaoProduto';
import BoxPromocaoItem from '@/components/promocoes/BoxPromocaoItem';
import SeloPromocao from '@/components/promocoes/SeloPromocao';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { itemEhMaoDeObra, horaTecnicaDe, calcularValorMaoDeObra } from '@/lib/maoDeObra';

export default function ItemOrcamento({ item, onUpdate, onRemove, readOnly = false, listasPrecos = [], produtos = [] }) {
  const [mostrarModalTecnico, setMostrarModalTecnico] = useState(false);
  const { data: ofertas } = useOfertasPromocao();
  const { data: configs = [] } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => base44.entities.Configuracao.list(),
    staleTime: 5 * 60 * 1000,
  });
  const horaTecnica = horaTecnicaDe(configs[0]);
  const produto = item.produto_id ? produtos.find(p => p.id === item.produto_id) : null;
  const ehMO = itemEhMaoDeObra(item, produto);

  const handleTempoChange = (e) => {
    const value = e.target.value;
    const desconto_item = Number(item.desconto_item) || 0;
    if (value === '') {
      onUpdate({ ...item, tempo_horas: '', ...(horaTecnica > 0 ? { valor_unitario: 0, valor_total: 0 } : {}) });
      return;
    }
    const tempo_horas = parseFloat(value) || 0;
    if (horaTecnica > 0) {
      const valor_unitario = calcularValorMaoDeObra(tempo_horas, horaTecnica);
      const bruto = (item.quantidade || 0) * valor_unitario;
      onUpdate({ ...item, tempo_horas, valor_unitario, valor_total: Math.max(0, bruto - desconto_item) });
    } else {
      onUpdate({ ...item, tempo_horas });
    }
  };
  const oferta = buscarOferta(ofertas, item);

  const handlePromocaoToggle = (checked) => {
    onUpdate(checked ? aplicarDescontoPromocao(item, oferta) : removerDescontoPromocao(item));
  };
  const handleQuantidadeChange = (e) => {
    const value = e.target.value;
    if (value === '') {
      onUpdate({ ...item, quantidade: '', valor_total: 0 });
      return;
    }
    const quantidade = Math.max(1, parseInt(value) || 1);
    const desconto_item = Number(item.desconto_item) || 0;
    const bruto = quantidade * (item.valor_unitario || 0);
    onUpdate({ ...item, quantidade, valor_total: Math.max(0, bruto - desconto_item) });
  };

  const handleValorChange = (e) => {
    const value = e.target.value;
    if (value === '') {
      onUpdate({ ...item, valor_unitario: '', valor_total: 0 });
      return;
    }
    const valor_unitario = parseFloat(value) || 0;
    const desconto_item = Number(item.desconto_item) || 0;
    const bruto = (item.quantidade || 0) * valor_unitario;
    onUpdate({ ...item, valor_unitario, valor_total: Math.max(0, bruto - desconto_item) });
  };

  const handleDescontoItemChange = (e) => {
    const value = e.target.value;
    if (value === '') {
      const bruto = (item.quantidade || 0) * (item.valor_unitario || 0);
      onUpdate({ ...item, desconto_item: '', valor_total: bruto });
      return;
    }
    const desconto_item = parseFloat(value) || 0;
    const bruto = (item.quantidade || 0) * (item.valor_unitario || 0);
    onUpdate({ ...item, desconto_item, valor_total: Math.max(0, bruto - desconto_item) });
  };

  const handleAtribuirTecnico = (tecnicos) => {
    onUpdate({
      ...item,
      tecnicos: tecnicos || [],
    });
  };

  const handleSobEncomendaChange = (checked) => {
    onUpdate({ ...item, sob_encomenda: checked });
  };

  // Detecta se o produto é do tipo ENCOMENDA DE PEÇA (sob encomenda obrigatório)
  const isEncomendaPeca = !!(item.nome && item.nome.toUpperCase().includes('ENCOMENDA'));

  // Auto-marcar "Produto sob encomenda" obrigatoriamente para produtos ENCOMENDA DE PEÇA
  useEffect(() => {
    if (isEncomendaPeca && !item.sob_encomenda) {
      onUpdate({ ...item, sob_encomenda: true });
    }
  }, []);

  const listasAplicaveis = produto ? listasAplicaveisProduto(listasPrecos, produto) : [];

  const handleListaPrecoChange = (listaId) => {
    if (!produto) return;
    if (!listaId) {
      // Reverter para preço padrão
      const variacao = item.variacao_id ? produto.variacoes?.find(v => v.id === item.variacao_id) : null;
      const precoBase = variacao
        ? (variacao.usar_faixa_preco ? (variacao.valor_minimo ?? variacao.valor) : variacao.valor)
        : (produto.usar_faixa_preco ? (produto.valor_minimo ?? produto.valor) : produto.valor);
      const valor_unitario = Number(precoBase) || 0;
      const desconto_item = Number(item.desconto_item) || 0;
      const bruto = (item.quantidade || 0) * valor_unitario;
      onUpdate({ ...item, lista_preco_id: null, lista_preco_nome: '', valor_unitario, valor_total: Math.max(0, bruto - desconto_item) });
      return;
    }
    const lista = listasAplicaveis.find(l => l.id === listaId);
    if (!lista) return;
    const novoPreco = calcularPrecoLista(produto, lista);
    if (novoPreco == null) return;
    const valor_unitario = Number(novoPreco) || 0;
    const desconto_item = Number(item.desconto_item) || 0;
    const bruto = (item.quantidade || 0) * valor_unitario;
    onUpdate({ ...item, lista_preco_id: listaId, lista_preco_nome: lista.nome, valor_unitario, valor_total: Math.max(0, bruto - desconto_item) });
  };

  return (
    <>
      <div className={`flex flex-col gap-2 p-4 rounded-xl border ${item.sob_encomenda ? 'bg-orange-50 border-orange-300' : 'bg-slate-50 border-slate-200'}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-slate-800 truncate">{item.nome}</p>
              {ehMO && (
                <Badge className="bg-purple-100 text-purple-800 border-purple-300 text-xs">
                  <Wrench className="w-3 h-3 mr-1" /> Mão de obra
                </Badge>
              )}
              {item.sob_encomenda && (
                <Badge className="bg-orange-100 text-orange-800 border-orange-300 text-xs">
                  <Package className="w-3 h-3 mr-1" /> Sob encomenda
                </Badge>
              )}
            </div>
            {item.tecnicos && item.tecnicos.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {item.tecnicos.map((tec, idx) => (
                  <Badge key={idx} variant="outline" className="text-xs bg-blue-50 border-blue-200 text-blue-700">
                    <Wrench className="w-3 h-3 mr-1" />
                    {tec.nome}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setMostrarModalTecnico(true)}
            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-8 px-2"
          >
            <Wrench className="w-4 h-4 mr-1" />
            <span className="text-xs">{item.tecnicos?.length > 0 ? 'Editar' : 'Atribuir'}</span>
          </Button>
        </div>

        {item.variacao_nome && (
          <div className="flex items-center gap-1.5 mt-1">
            <Badge className="bg-emerald-100 text-emerald-800 text-xs">Variação: {item.variacao_nome}</Badge>
          </div>
        )}
        {item.observacao_item && (
          <p className="text-xs text-slate-500 mt-1 italic leading-relaxed">{item.observacao_item}</p>
        )}
        
        {(oferta || item.aplicar_promocao) && (
          <>
            <BoxPromocaoItem
              oferta={oferta}
              aplicado={!!item.aplicar_promocao}
              valorAtual={item.valor_unitario}
              readOnly={readOnly}
              onToggle={handlePromocaoToggle}
            />
            {item.aplicar_promocao && !oferta && (
              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <SeloPromocao />
                <span className="text-xs font-bold text-[#15333E]">{rotuloPromocaoItem(item)}</span>
              </div>
            )}
          </>
        )}

        {readOnly ? (
          <div className="flex items-center gap-4 flex-wrap text-sm text-slate-600">
            <span><span className="text-slate-400">Qtd:</span> {item.quantidade}</span>
            {ehMO && item.tempo_horas > 0 && (
              <span><span className="text-slate-400">Tempo:</span> {item.tempo_horas} min</span>
            )}
            <span><span className="text-slate-400">Unit.:</span> R$ {item.valor_unitario?.toFixed(2)}</span>
            <span className="font-semibold text-green-700">Total: R$ {item.valor_total?.toFixed(2)}</span>
          </div>
        ) : (
        <div className="flex items-center gap-2 flex-wrap">
        {ehMO && (
          <div className="flex flex-col">
            <span className="text-xs text-slate-500 mb-1">Tempo (min)</span>
            <Input
              type="number"
              step="1"
              min="0"
              value={item.tempo_horas ?? ''}
              onChange={handleTempoChange}
              onFocus={(e) => e.target.select()}
              className="w-24 h-10"
              placeholder="0"
            />
          </div>
        )}
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 mb-1">Qtd</span>
          <Input
            type="number"
            inputMode="numeric"
            min="1"
            value={item.quantidade}
            onChange={handleQuantidadeChange}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => {
              if (e.target.value === '' || parseInt(e.target.value) < 1) {
                handleQuantidadeChange({ target: { value: '1' } });
              }
            }}
            className="w-20 h-10 text-center"
          />
        </div>
        
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 mb-1">Valor Unit.</span>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={item.valor_unitario}
            onChange={handleValorChange}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => {
              if (e.target.value === '' || parseFloat(e.target.value) < 0) {
                handleValorChange({ target: { value: '0' } });
              }
            }}
            className="w-28 h-10"
          />
        </div>
        
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 mb-1">Desconto (R$)</span>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={item.desconto_item ?? ''}
            onChange={handleDescontoItemChange}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => {
              if (e.target.value === '') handleDescontoItemChange({ target: { value: '0' } });
            }}
            className="w-28 h-10"
            placeholder="0,00"
          />
        </div>

        <div className="flex flex-col">
          <span className="text-xs text-slate-500 mb-1">Total</span>
          <div className="h-10 px-3 flex items-center bg-green-50 border border-green-200 rounded-md font-semibold text-green-700 min-w-[100px]">
            R$ {item.valor_total?.toFixed(2)}
          </div>
        </div>
        
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onRemove}
            className="text-red-500 hover:text-red-700 hover:bg-red-50"
          >
            <Trash2 className="w-5 h-5" />
          </Button>
        </div>
        )}

        {!readOnly && listasAplicaveis.length > 0 && (
          <div className="flex items-center gap-2 mt-1">
            <Tag className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="text-xs text-slate-500">Lista de Preço:</span>
            <div className="flex-1 max-w-[260px]">
              <SeletorListaPreco
                listas={listasAplicaveis}
                value={item.lista_preco_id}
                onChange={handleListaPrecoChange}
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}

        {!readOnly && (
          <label className={`flex items-center gap-2 mt-1 w-fit ${isEncomendaPeca ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              checked={!!item.sob_encomenda}
              onChange={(e) => handleSobEncomendaChange(e.target.checked)}
              disabled={isEncomendaPeca}
              className="w-4 h-4 accent-orange-500"
            />
            <span className="text-xs text-slate-600 flex items-center gap-1">
              <Package className="w-3 h-3 text-orange-500" />
              Produto sob encomenda
              {isEncomendaPeca && <span className="text-orange-600 font-medium">(obrigatório)</span>}
            </span>
          </label>
        )}
      </div>

      {mostrarModalTecnico && (
        <AtribuirTecnicoModal
          item={item}
          onConfirm={handleAtribuirTecnico}
          onClose={() => setMostrarModalTecnico(false)}
        />
      )}
    </>
  );
}