import React, { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, ImagePlus, X, Loader2, Package, Wrench } from 'lucide-react';
import { TIPO_PECA, TIPO_MAO_DE_OBRA, nomePareceMaoDeObra, horaTecnicaDe, calcularValorMaoDeObra, ehMaoDeObra } from '@/lib/maoDeObra';
import SeletorComponenteKit from '@/components/produtos/SeletorComponenteKit';
import SeletorMaoDeObra from '@/components/produtos/SeletorMaoDeObra';
import VariacoesProduto from '@/components/produtos/VariacoesProduto';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from "sonner";

const CATEGORIAS = [
  { value: 'eletrica', label: 'Elétrica' },
  { value: 'portas', label: 'Portas' },
  { value: 'acessorios', label: 'Acessórios' },
  { value: 'estetica', label: 'Estética' },
  { value: 'seguranca', label: 'Segurança' },
  { value: 'vidros', label: 'Vidros' },
  { value: 'limpeza', label: 'Limpeza' },
  { value: 'outros', label: 'Outros' }
];

export default function FormularioProduto({ formData, setFormData, atualizarModelosDetectados }) {
  const { data: fornecedores = [] } = useQuery({
    queryKey: ['fornecedores'],
    queryFn: () => base44.entities.Fornecedor.list(),
    staleTime: 5 * 60 * 1000
  });

  const { data: produtosLista = [] } = useQuery({
    queryKey: ['produtos'],
    queryFn: async () => {
      const { items } = await base44.entities.Produto.filter({}, {
        sort: 'nome',
        limit: 2000,
        fields: ['codigo', 'nome', 'categoria', 'unidade', 'valor', 'usar_faixa_preco',
                 'valor_minimo', 'valor_maximo', 'custo', 'descricao', 'vantagens', 'desvantagens',
                 'peca_externa', 'aplicacao_universal', 'modelos_compativeis', 'ativo',
                 'controla_estoque', 'estoque_atual', 'estoque_minimo', 'estoque_desejado',
                 'localizacao_estoque', 'fornecedores', 'fotos', 'composicao', 'variacoes', 'unidade_id',
                 'tipo_item', 'tempo_horas', 'valor_manual', 'mao_de_obra_id']
      });
      return items;
    },
    staleTime: 5 * 60 * 1000
  });

  const { data: categoriasCadastradas = [] } = useQuery({
    queryKey: ['categorias-produto'],
    queryFn: async () => {
      const { items } = await base44.entities.CategoriaProduto.list({ sort: 'nome' });
      return items;
    },
    staleTime: 5 * 60 * 1000
  });

  const { data: configs = [] } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => base44.entities.Configuracao.list(),
    staleTime: 5 * 60 * 1000
  });
  const horaTecnica = horaTecnicaDe(configs[0]);
  const ehMO = ehMaoDeObra(formData);
  const produtosMaoDeObra = useMemo(
    () => (produtosLista || []).filter(p => ehMaoDeObra(p) && p.id !== formData.id && p.ativo !== false),
    [produtosLista, formData.id]
  );

  const categoriasExistentes = useMemo(() => {
    const set = new Set(CATEGORIAS.map(c => c.label));
    (produtosLista || []).forEach(p => { if (p.categoria) set.add(p.categoria); });
    (categoriasCadastradas || []).forEach(c => { if (c.nome) set.add(c.nome); });
    return Array.from(set).sort();
  }, [produtosLista, categoriasCadastradas]);

  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [linkFoto, setLinkFoto] = useState('');

  const adicionarFotoPorLink = () => {
    const url = linkFoto.trim();
    if (!/^https?:\/\//i.test(url)) {
      toast.error('Cole um link de imagem válido (começando com http)');
      return;
    }
    setFormData({ ...formData, fotos: [...(formData.fotos || []), { url, descricao: '', data_upload: new Date().toISOString(), usuario: 'Sistema' }] });
    setLinkFoto('');
    toast.success('Foto adicionada pelo link');
  };

  const handleUploadFoto = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingFoto(true);
    try {
      const novas = [];
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        novas.push({ url: file_url, descricao: '', data_upload: new Date().toISOString(), usuario: 'Sistema' });
      }
      setFormData({ ...formData, fotos: [...(formData.fotos || []), ...novas] });
      toast.success(`${novas.length} foto(s) adicionada(s)`);
    } catch (err) {
      toast.error('Erro ao enviar foto: ' + (err.message || err));
    } finally {
      setUploadingFoto(false);
      e.target.value = '';
    }
  };

  const removerFoto = (idx) => {
    setFormData({ ...formData, fotos: (formData.fotos || []).filter((_, i) => i !== idx) });
  };

  const adicionarFornecedor = () => {
    setFormData({
      ...formData,
      fornecedores: [...(formData.fornecedores || []), {
        fornecedor_nome: '',
        codigo_fornecedor: '',
        preco_compra: 0,
        principal: formData.fornecedores?.length === 0
      }]
    });
  };

  const removerFornecedor = (idx) => {
    setFormData({
      ...formData,
      fornecedores: formData.fornecedores.filter((_, i) => i !== idx)
    });
  };

  const atualizarFornecedor = (idx, campo, valor) => {
    const novos = [...formData.fornecedores];
    novos[idx] = { ...novos[idx], [campo]: valor };
    setFormData({ ...formData, fornecedores: novos });
  };

  const setPrincipal = (idx, checked) => {
    const novos = formData.fornecedores.map((f, i) => ({
      ...f,
      principal: i === idx ? checked : false
    }));
    setFormData({ ...formData, fornecedores: novos });
  };

  const adicionarComponente = () => {
    setFormData({
      ...formData,
      composicao: [...(formData.composicao || []), { produto_id: '', produto_nome: '', codigo: '', quantidade: 1 }],
    });
  };
  const removerComponente = (idx) => {
    setFormData({ ...formData, composicao: (formData.composicao || []).filter((_, i) => i !== idx) });
  };
  const atualizarComponente = (idx, campo, valor) => {
    const novos = [...(formData.composicao || [])];
    novos[idx] = { ...novos[idx], [campo]: valor };
    setFormData({ ...formData, composicao: novos });
  };
  const selecionarComponente = (idx, produtoId) => {
    const prod = produtosLista.find(p => p.id === produtoId);
    const novos = [...(formData.composicao || [])];
    novos[idx] = {
      ...novos[idx],
      produto_id: produtoId,
      produto_nome: prod?.nome || '',
      codigo: prod?.codigo || '',
    };
    setFormData({ ...formData, composicao: novos });
  };

  return (
    <div className="space-y-4 py-4">
      <div>
        <Label>Tipo do Item *</Label>
        <div className="flex gap-2 mt-1">
          <button
            type="button"
            onClick={() => setFormData({ ...formData, tipo_item: TIPO_PECA })}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border-2 text-sm font-medium transition-all ${!ehMO ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}
          >
            <Package className="w-4 h-4" />Peça
          </button>
          <button
            type="button"
            onClick={() => setFormData({ ...formData, tipo_item: TIPO_MAO_DE_OBRA, usar_faixa_preco: false })}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border-2 text-sm font-medium transition-all ${ehMO ? 'border-purple-500 bg-purple-50 text-purple-700' : 'border-slate-200 text-slate-500'}`}
          >
            <Wrench className="w-4 h-4" />Mão de Obra
          </button>
        </div>
      </div>
      <div>
        <Label>Código *</Label>
        <Input
          value={formData.codigo}
          onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
          placeholder="Ex: P001"
          className="h-12"
        />
      </div>
      <div>
        <Label>Nome *</Label>
        <Input
          value={formData.nome}
          onChange={(e) => {
            const nome = e.target.value;
            const detectouMO = nomePareceMaoDeObra(nome) && !ehMO;
            setFormData({ ...formData, nome, ...(detectouMO ? { tipo_item: TIPO_MAO_DE_OBRA, usar_faixa_preco: false } : {}) });
            clearTimeout(window.detectModelosTimeout);
            window.detectModelosTimeout = setTimeout(atualizarModelosDetectados, 800);
          }}
          placeholder="Nome do produto ou serviço"
          className="h-12"
        />
      </div>
      <div>
        <Label>Categoria *</Label>
        <Input
          list="lista-categorias-produto"
          value={formData.categoria || ''}
          onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
          placeholder="Selecione ou digite uma nova categoria"
          className="h-12"
        />
        <datalist id="lista-categorias-produto">
          {categoriasExistentes.map(cat => (
            <option key={cat} value={cat} />
          ))}
        </datalist>
        <p className="text-xs text-slate-500 mt-1">
          Digite para criar uma nova categoria ou escolha uma existente.
        </p>
      </div>
      <div>
        <Label>Unidade</Label>
        <Select
          value={formData.unidade || 'unidade'}
          onValueChange={(value) => setFormData({ ...formData, unidade: value })}
        >
          <SelectTrigger className="h-12">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="unidade">Unidade</SelectItem>
            <SelectItem value="par">Par</SelectItem>
            <SelectItem value="jogo">Jogo</SelectItem>
            <SelectItem value="kit">Kit</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {ehMO ? (
        <div className="space-y-3 p-4 bg-purple-50 border border-purple-200 rounded-lg">
          <p className="text-xs font-semibold text-purple-800">Mão de Obra</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Tempo (minutos) *</Label>
              <Input
                type="number"
                step="1"
                min="0"
                value={formData.tempo_horas ?? ''}
                onChange={(e) => {
                  const tempo = e.target.value === '' ? '' : parseFloat(e.target.value);
                  const valor = horaTecnica > 0 && tempo !== '' ? calcularValorMaoDeObra(tempo, horaTecnica) : formData.valor;
                  setFormData({ ...formData, tempo_horas: tempo, valor, valor_manual: false });
                }}
                placeholder="Ex: 30"
                className="h-12"
              />
            </div>
            <div>
              <Label>Valor da mão de obra (R$) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={formData.valor}
                onChange={(e) => setFormData({ ...formData, valor: e.target.value, valor_manual: true })}
                placeholder="0.00"
                className="h-12"
              />
            </div>
          </div>
          <p className="text-xs text-purple-700">
            {horaTecnica > 0
              ? `Valor calculado: (minutos ÷ 60) × R$ ${horaTecnica.toFixed(2)} (valor de 60 minutos), arredondado para cima de 5 em 5. Você pode digitar o valor manualmente.`
              : 'Configure o valor de 60 minutos (hora técnica) em Configurações para o cálculo automático. Você pode digitar o valor manualmente.'}
          </p>
        </div>
      ) : (
      <div className="space-y-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
        <div className="flex items-center gap-3">
          <Checkbox
            id="usar-faixa-preco"
            checked={!!formData.usar_faixa_preco}
            onCheckedChange={(checked) => setFormData({ ...formData, usar_faixa_preco: checked })}
          />
          <label htmlFor="usar-faixa-preco" className="font-medium cursor-pointer text-sm">
            Usar faixa de preço (serviços com valor variável conforme dificuldade)
          </label>
        </div>
        {formData.usar_faixa_preco ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Valor Mínimo (R$) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={formData.valor_minimo}
                onChange={(e) => setFormData({ ...formData, valor_minimo: e.target.value })}
                placeholder="0.00"
                className="h-12"
              />
            </div>
            <div>
              <Label>Valor Máximo (R$) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={formData.valor_maximo}
                onChange={(e) => setFormData({ ...formData, valor_maximo: e.target.value })}
                placeholder="0.00"
                className="h-12"
              />
            </div>
          </div>
        ) : (
          <div>
            <Label>Valor (R$) *</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={formData.valor}
              onChange={(e) => setFormData({ ...formData, valor: e.target.value })}
              placeholder="0.00"
              className="h-12"
            />
          </div>
        )}
      </div>
      )}
      {!ehMO && (
        <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
          <Label>Mão de obra vinculada (sugerida ao lançar a peça)</Label>
          <SeletorMaoDeObra
            produtos={produtosMaoDeObra}
            value={formData.mao_de_obra_id || ''}
            onChange={(id) => setFormData({ ...formData, mao_de_obra_id: id })}
          />
          <p className="text-xs text-slate-500 mt-1">
            Ao incluir esta peça em uma queixa, orçamento ou checklist, o sistema sugere incluir esta mão de obra.
          </p>
        </div>
      )}
      <div className="flex items-center gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
        <Checkbox
          id="peca-externa"
          checked={!!formData.peca_externa}
          onCheckedChange={(checked) => setFormData({ ...formData, peca_externa: checked })}
        />
        <label htmlFor="peca-externa" className="font-medium cursor-pointer text-sm text-yellow-900">
          🔒 Peça Externa — exige informar custo na finalização do atendimento
        </label>
      </div>
      <div>
        <Label>Descrição</Label>
        <Textarea
          value={formData.descricao}
          onChange={(e) => {
            setFormData({ ...formData, descricao: e.target.value });
            clearTimeout(window.detectModelosTimeout);
            window.detectModelosTimeout = setTimeout(atualizarModelosDetectados, 800);
          }}
          placeholder="Observações sobre o produto..."
          className="min-h-[60px]"
        />
      </div>

      {/* Fotos do Produto */}
      <div className="space-y-3 p-4 bg-slate-50 border rounded-lg">
        <div className="flex items-center justify-between">
          <Label className="font-semibold">Fotos do Produto</Label>
          <div>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleUploadFoto}
              className="hidden"
              id="upload-foto-produto"
              disabled={uploadingFoto}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => document.getElementById('upload-foto-produto')?.click()}
              disabled={uploadingFoto}
            >
              {uploadingFoto ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <ImagePlus className="w-3 h-3 mr-1" />}
              Adicionar fotos
            </Button>
          </div>
        </div>
        <div className="flex gap-2">
          <Input
            value={linkFoto}
            onChange={(e) => setLinkFoto(e.target.value)}
            placeholder="Ou cole o link da imagem (https://...)"
            className="h-9 text-sm"
          />
          <Button type="button" size="sm" variant="outline" onClick={adicionarFotoPorLink} className="shrink-0">
            Adicionar link
          </Button>
        </div>
        <p className="text-[11px] text-slate-500">O link não gasta créditos de upload. As fotos enviadas pelo botão "Adicionar fotos" gastam créditos de integração.</p>
        {(formData.fotos?.length > 0) ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {formData.fotos.map((foto, idx) => (
              <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border">
                <img src={foto.url} alt={foto.descricao || 'Foto'} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removerFoto(idx)}
                  className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center py-2">Nenhuma foto adicionada</p>
        )}
      </div>

      {/* Localização e Fornecedores */}
      <div>
        <Label>Localização no Estoque</Label>
        <Input
          value={formData.localizacao_estoque}
          onChange={(e) => setFormData({ ...formData, localizacao_estoque: e.target.value })}
          placeholder="Ex: Prateleira A3, Gaveta 5"
          className="h-10"
        />
      </div>

      {/* Fornecedores */}
      <div className="space-y-3 p-4 bg-purple-50 border border-purple-200 rounded-lg">
        <div className="flex items-center justify-between">
          <Label className="font-semibold">Fornecedores</Label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={adicionarFornecedor}
          >
            <Plus className="w-3 h-3 mr-1" /> Adicionar
          </Button>
        </div>
        {formData.fornecedores?.length > 0 ? (
          <div className="space-y-2">
            {formData.fornecedores.map((forn, idx) => (
              <div key={idx} className="bg-white border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={forn.principal}
                      onCheckedChange={(checked) => setPrincipal(idx, checked)}
                    />
                    <span className="text-xs text-slate-600">Principal</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => removerFornecedor(idx)}
                    className="text-red-500"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Fornecedor</Label>
                    <Select
                      value={forn.fornecedor_id || ''}
                      onValueChange={(value) => {
                        const fornSelecionado = fornecedores.find(f => f.id === value);
                        if (fornSelecionado) {
                          atualizarFornecedor(idx, 'fornecedor_id', value);
                          atualizarFornecedor(idx, 'fornecedor_nome', fornSelecionado.nome);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue placeholder="Selecione ou digite" />
                      </SelectTrigger>
                      <SelectContent>
                        {fornecedores.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      value={forn.fornecedor_nome}
                      onChange={(e) => atualizarFornecedor(idx, 'fornecedor_nome', e.target.value)}
                      placeholder="Ou digite o nome"
                      className="h-8 text-sm mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Código do Fornecedor</Label>
                    <Input
                      value={forn.codigo_fornecedor}
                      onChange={(e) => atualizarFornecedor(idx, 'codigo_fornecedor', e.target.value)}
                      placeholder="Cód. no catálogo"
                      className="h-8 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Preço de Compra</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={forn.preco_compra || ''}
                    onChange={(e) => atualizarFornecedor(idx, 'preco_compra', parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="h-8 text-sm"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center py-2">Nenhum fornecedor adicionado</p>
        )}
      </div>

      <div>
        <Label className="flex items-center justify-between">
          <span>Vantagens de Fazer</span>
          <span className="text-xs text-slate-500">
            {formData.vantagens?.length || 0}/500
          </span>
        </Label>
        <Textarea
          value={formData.vantagens}
          onChange={(e) => {
            const value = e.target.value.substring(0, 500);
            setFormData({ ...formData, vantagens: value });
          }}
          placeholder="Benefícios de realizar o serviço..."
          className="min-h-[60px]"
          maxLength={500}
        />
        <p className="text-xs text-slate-500 mt-1">
          Máximo 500 caracteres
        </p>
      </div>
      <div>
        <Label className="flex items-center justify-between">
          <span>Desvantagens de Não Fazer</span>
          <span className="text-xs text-slate-500">
            {formData.desvantagens?.length || 0}/500
          </span>
        </Label>
        <Textarea
          value={formData.desvantagens}
          onChange={(e) => {
            const value = e.target.value.substring(0, 500);
            setFormData({ ...formData, desvantagens: value });
          }}
          placeholder="Riscos de não realizar o serviço..."
          className="min-h-[60px]"
          maxLength={500}
        />
        <p className="text-xs text-slate-500 mt-1">
          Máximo 500 caracteres
        </p>
      </div>

      {/* Composição (Kit / Pacote) */}
      <div className="space-y-3 p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
        <div className="flex items-center justify-between">
          <div>
            <Label className="font-semibold">Composição (Kit / Pacote)</Label>
            <p className="text-xs text-slate-500 mt-0.5">
              Defina os componentes deste produto. Ao vendê-lo em um atendimento, a baixa de estoque será feita em todos os componentes.
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={adicionarComponente}>
            <Plus className="w-3 h-3 mr-1" /> Adicionar
          </Button>
        </div>
        {formData.composicao?.length > 0 ? (
          <div className="space-y-2">
            {formData.composicao.map((comp, idx) => (
              <div key={idx} className="bg-white border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-600">Componente {idx + 1}</span>
                  <Button type="button" size="sm" variant="ghost" onClick={() => removerComponente(idx)} className="text-red-500">
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
                <div className="grid grid-cols-[1fr_90px] gap-2 items-end">
                  <div>
                    <Label className="text-xs">Produto</Label>
                    <SeletorComponenteKit
                      produtos={produtosLista.filter(p => p.id !== formData.id)}
                      value={comp.produto_id}
                      onSelect={(p) => selecionarComponente(idx, p.id)}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Qtd</Label>
                    <Input
                      type="number"
                      min="1"
                      value={comp.quantidade}
                      onChange={(e) => atualizarComponente(idx, 'quantidade', parseFloat(e.target.value) || 1)}
                      className="h-9 text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
            <p className="text-xs text-indigo-700">
              Este produto é composto. O estoque próprio não será baixado — apenas o estoque dos componentes.
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-500 text-center py-2">Nenhum componente. Este é um produto simples.</p>
        )}
      </div>

      {/* Variações */}
      <VariacoesProduto formData={formData} setFormData={setFormData} />

      {/* Estoque */}
      <div className="space-y-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-center gap-3">
          <Checkbox
            id="controla-estoque"
            checked={formData.controla_estoque}
            onCheckedChange={(checked) => setFormData({ ...formData, controla_estoque: checked })}
          />
          <label htmlFor="controla-estoque" className="font-medium cursor-pointer text-sm">
            Controlar estoque físico
          </label>
        </div>
        {formData.controla_estoque && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Estoque Atual</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.estoque_atual}
                  onChange={(e) => setFormData({ ...formData, estoque_atual: parseFloat(e.target.value) || 0 })}
                  className="h-10"
                />
              </div>
              <div>
                <Label>Estoque Mínimo <span className="text-xs text-slate-400">(alerta de baixo)</span></Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.estoque_minimo}
                  onChange={(e) => setFormData({ ...formData, estoque_minimo: parseFloat(e.target.value) || 0 })}
                  className="h-10"
                />
              </div>
            </div>
            <div>
              <Label>Estoque Desejado <span className="text-xs text-slate-400">(qtd ideal para manter)</span></Label>
              <Input
                type="number"
                min="0"
                value={formData.estoque_desejado}
                onChange={(e) => setFormData({ ...formData, estoque_desejado: parseFloat(e.target.value) || 0 })}
                className="h-10"
                placeholder="0"
              />
              <p className="text-xs text-slate-400 mt-1">
                Ao gerar lista de compras, a quantidade sugerida será: estoque desejado − estoque atual
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 p-4 bg-slate-100 rounded-lg border">
        <div className="flex items-center gap-3">
          <Checkbox
            id="aplicacao-universal"
            checked={formData.aplicacao_universal}
            onCheckedChange={(checked) => setFormData({ 
              ...formData, 
              aplicacao_universal: checked,
              modelos_compativeis: checked ? [] : formData.modelos_compativeis
            })}
          />
          <label htmlFor="aplicacao-universal" className="font-medium cursor-pointer text-sm">
            ✓ Aplicação Universal (serve para todos os veículos)
          </label>
        </div>

        {!formData.aplicacao_universal && (
          <div>
            <Label>Modelos Compatíveis</Label>
            <Input
              value={Array.isArray(formData.modelos_compativeis) 
                ? formData.modelos_compativeis.join(', ')
                : formData.modelos_compativeis || ''
              }
              onChange={(e) => {
                const modelos = e.target.value.split(',').map(m => m.trim()).filter(Boolean);
                setFormData({ ...formData, modelos_compativeis: modelos });
              }}
              placeholder="Ex: Gol, Palio, Uno, Celta"
              className="h-10"
            />
            <p className="text-xs text-slate-500 mt-2">
              🤖 Modelos são detectados automaticamente ao digitar no nome/descrição. Você pode adicionar ou remover modelos manualmente separando por vírgula.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}