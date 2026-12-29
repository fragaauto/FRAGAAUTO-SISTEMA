import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { 
  Car, 
  User, 
  ClipboardCheck, 
  FileText,
  Save,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Plus,
  Percent,
  Calculator,
  Package,
  Search,
  Phone,
  CreditCard,
  UserPlus,
  Wrench,
  AlertTriangle,
  ShoppingCart
} from 'lucide-react';
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion, AnimatePresence } from 'framer-motion';
import ChecklistSection from '../components/checklist/ChecklistSection';
import ItemOrcamento from '../components/orcamento/ItemOrcamento';
import SeletorProdutos from '../components/orcamento/SeletorProdutos';
import ModalCadastroProduto from '../components/produtos/ModalCadastroProduto';
import BuscarClienteModal from '../components/atendimento/BuscarClienteModal';
import ModalCadastrarCliente from '../components/atendimento/ModalCadastrarCliente';
import { filtrarClientes } from '@/lib/clienteSearch';
import ChecklistAssistente from '../components/checklist/ChecklistAssistente';
import RetornoServicoCard from '../components/atendimento/RetornoServicoCard';
import ExecucaoEncomendaCard from '../components/atendimento/ExecucaoEncomendaCard';
import SeletorVariacao from '../components/produtos/SeletorVariacao';
import SugestaoMaoDeObraDialog from '../components/atendimento/SugestaoMaoDeObraDialog';
import { valorUnitarioProduto, camposTempoItem, montarSugestaoMaoDeObra, horaTecnicaDe, nomePareceMaoDeObra, TIPO_MAO_DE_OBRA, TIPO_PECA } from '@/lib/maoDeObra';
import { useUnidade } from '@/lib/UnidadeContext';

export default function NovoAtendimento() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { unidadeAtual } = useUnidade();
  
  const [activeTab, setActiveTab] = useState('dados');
  const [openSections, setOpenSections] = useState({});
  const [showProdutoModal, setShowProdutoModal] = useState(false);
  const [showCadastroProduto, setShowCadastroProduto] = useState(false);
  const [cadastrandoProduto, setCadastrandoProduto] = useState(false);
  const [showBuscarCliente, setShowBuscarCliente] = useState(false);
  const [criandoCliente, setCriandoCliente] = useState(false);
  const [showCadastrarCliente, setShowCadastrarCliente] = useState(false);
  const [nomeParaCadastro, setNomeParaCadastro] = useState('');
  const [buscaNome, setBuscaNome] = useState('');
  const [clienteSugestoes, setClienteSugestoes] = useState([]);
  const [showSugestoes, setShowSugestoes] = useState(false);
  const [clienteSelecionado, setClienteSelecionado] = useState(null);
  const [produtoComVariacao, setProdutoComVariacao] = useState(null);
  const [sugestaoMO, setSugestaoMO] = useState(null);
  const nomeInputRef = useRef(null);
  
  const [formData, setFormData] = useState({
    venda_direta: false,
    retorno_servico: false,
    atendimento_origem_id: '',
    atendimento_origem_numero: '',
    servicos_garantia: [],
    execucao_encomenda: false,
    encomenda_origem_id: '',
    encomenda_origem_numero: '',
    itens_encomenda: [],
    cliente_id: '',
    cliente_nome: '',
    cliente_telefone: '',
    placa: '',
    modelo: '',
    marca: '',
    ano: '',
    km_atual: '',
    observacoes_veiculo: '',
    data_entrada: (() => { const d = new Date(); return d.toISOString().slice(0, 16); })(),
    queixa_inicial: '',
    itens_queixa: [],
    checklist: {},
    pre_diagnostico: '',
    itens_orcamento: [],
    subtotal_queixa: 0,
    subtotal_checklist: 0,
    subtotal: 0,
    desconto: 0,
    valor_final: 0,
    observacoes: '',
    tecnico: '',
    status: 'queixa_pendente',
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ['produtos'],
    queryFn: async () => {
      const page = await base44.entities.Produto.filter({ ativo: true }, { limit: 2000, fields: ['codigo', 'nome', 'categoria', 'descricao', 'modelos_compativeis', 'valor', 'usar_faixa_preco', 'valor_minimo', 'valor_maximo', 'variacoes', 'peca_externa', 'composicao', 'fornecedores', 'tipo_item', 'tempo_horas', 'valor_manual', 'mao_de_obra_id'] });
      return page.items;
    },
    staleTime: 10 * 60 * 1000
  });

  // Clientes: carrega TODOS os registros (campos mínimos) para autocompletar —
  // a busca no servidor por $regex é inviável sem índice, então paginamos e filtramos no app.
  const { data: clientesBrutos = [] } = useQuery({
    queryKey: ['clientes-todos'],
    queryFn: async () => {
      const all = [];
      let cursor = null;
      do {
        const page = await base44.entities.Cliente.filter({}, {
          sort: '-created_date', limit: 5000, fields: ['nome', 'telefone', 'cpf_cnpj', 'endereco'], cursor,
        });
        all.push(...page.items);
        cursor = page.has_more ? page.next_cursor : null;
      } while (cursor);
      return all;
    },
    staleTime: 5 * 60 * 1000
  });

  // Clientes são compartilhados entre todas as unidades
  const clientes = clientesBrutos;

  const { data: configs = [] } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => base44.entities.Configuracao.list(),
    staleTime: 10 * 60 * 1000
  });
  const config = configs[0] || {};

  // Busca apenas o maior número de OS (1 registro) em vez de carregar todos os atendimentos
  const { data: ultimoAtendimento = null } = useQuery({
    queryKey: ['atendimento-ultimo-os'],
    queryFn: async () => {
      const page = await base44.entities.Atendimento.filter({}, { sort: '-numero_os', limit: 1, fields: ['numero_os'] });
      return page.items[0] || null;
    },
    staleTime: 60 * 1000
  });

  // Lista leve de atendimentos para o card de retorno de serviço (campos mínimos, sem itens)
  const { data: atendimentosRetorno = [] } = useQuery({
    queryKey: ['atendimentos-retorno'],
    queryFn: async () => {
      const page = await base44.entities.Atendimento.filter(
        { retorno_servico: { $ne: true } },
        { sort: '-numero_os', limit: 200, fields: ['numero_os', 'placa', 'cliente_nome', 'cliente_telefone', 'cliente_cpf', 'cliente_endereco', 'modelo', 'marca', 'ano'] }
      );
      return page.items;
    },
    staleTime: 2 * 60 * 1000
  });

  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => base44.entities.User.list(),
    staleTime: 10 * 60 * 1000
  });

  const { data: checklistItems = [] } = useQuery({
    queryKey: ['checklist-items'],
    queryFn: async () => {
      const items = await base44.entities.ChecklistItem.list();
      return items.filter(i => i.ativo).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
    },
    staleTime: 10 * 60 * 1000
  });

  const { data: listasPrecos = [] } = useQuery({
    queryKey: ['listas-precos', unidadeAtual?.id],
    queryFn: () => base44.entities.ListaPrecos.filter({ unidade_id: unidadeAtual?.id }),
    enabled: !!unidadeAtual?.id,
    staleTime: 5 * 60 * 1000,
  });

  const createMutation = useMutation({
    mutationFn: (data) => {
      console.log('📤 [CRIAR ATENDIMENTO] Enviando dados:', data);
      return base44.entities.Atendimento.create(data);
    },
    onSuccess: async (result) => {
      console.log('✅ [CRIAR ATENDIMENTO] Sucesso:', result);
      // Automação: criar encomenda para cada item marcado como sob encomenda
      const todosItens = [...(formData.itens_queixa || []), ...(formData.itens_orcamento || [])];
      const itensEncomenda = todosItens.filter(i => i.sob_encomenda);
      for (const item of itensEncomenda) {
        try {
          await base44.entities.Encomenda.create({
            unidade_id: unidadeAtual?.id || null,
            atendimento_id: result.id,
            numero_os: result.numero_os,
            nome_cliente: result.cliente_nome || '',
            telefone_cliente: result.cliente_telefone || '',
            modelo_veiculo: result.modelo || '',
            ano_veiculo: result.ano || '',
            placa_veiculo: result.placa || '',
            peca: item.nome,
            valor_venda: item.valor_total || 0,
            custo_encomenda: 0,
            foi_comprada: false,
            foi_entregue: false,
            status: 'nao_comprada',
          });
        } catch (e) {
          console.error('Erro ao criar encomenda para:', item.nome, e);
        }
      }
      if (itensEncomenda.length > 0) {
        toast.success(`✅ ${itensEncomenda.length} encomenda(s) registrada(s) automaticamente!`);
      }
      toast.success('Atendimento criado com sucesso!');
      queryClient.invalidateQueries(['atendimentos']);
      navigate(createPageUrl(`VerAtendimento?id=${result.id}`));
    },
    onError: (error) => {
      console.error('🔴 [CRIAR ATENDIMENTO] Erro:', error);
      toast.error(`Erro ao criar atendimento: ${error.message || 'Verifique os dados'}`);
    }
  });

  // Calculate totals and consolidate products from checklist
  useEffect(() => {
    // Consolidar produtos do checklist
    const produtosDoChecklist = [];
    Object.entries(formData.checklist).forEach(([itemId, data]) => {
      if (data.produtos && data.produtos.length > 0) {
        data.produtos.forEach(pv => {
          const produto = produtos.find(p => p.id === pv.id);
          if (produto) {
            const valorUnitario = pv.valor_customizado !== undefined ? pv.valor_customizado : produto.valor;
            produtosDoChecklist.push({
              produto_id: produto.id,
              codigo_produto: produto.codigo || '',
              nome: produto.nome,
              quantidade: pv.quantidade,
              valor_unitario: valorUnitario,
              valor_total: Math.max(0, valorUnitario * pv.quantidade - (Number(pv.desconto_item) || 0)),
              desconto_item: Number(pv.desconto_item) || 0,
              desconto_item_anterior: Number(pv.desconto_item_anterior) || 0,
              tempo_horas: pv.tempo_horas ?? (produto.tipo_item === 'mao_de_obra' ? Number(produto.tempo_horas) || 0 : undefined),
              tipo_item: pv.tipo_item || (produto.tipo_item === 'mao_de_obra' ? 'mao_de_obra' : 'peca'),
              vantagens: produto.vantagens || '',
              desvantagens: produto.desvantagens || '',
              status_aprovacao: 'pendente',
              status_servico: 'aguardando_autorizacao',
              observacao_item: pv.observacao || '',
              comentario_tecnico: data.comentario || '',
              origem: 'checklist',
              item_checklist: data.item,
              aplicar_promocao: !!pv.aplicar_promocao,
              promocao_id: pv.promocao_id || '',
              promocao_titulo: pv.promocao_titulo || '',
              promocao_validade: pv.promocao_validade || '',
              valor_promocao_original: Number(pv.valor_promocao_original) || 0
            });
          }
        });
      }
    });

    // Eliminar duplicatas: itens do checklist que já existem na queixa são removidos
    const idsNaQueixa = new Set(formData.itens_queixa.map(i => i.produto_id));
    const checklistSemDuplicatas = produtosDoChecklist.filter(i => !idsNaQueixa.has(i.produto_id));

    const itensConsolidados = [
      ...formData.itens_queixa.map(item => ({ ...item, origem: item.origem || 'queixa' })),
      ...checklistSemDuplicatas
    ];

    // Calcular subtotais separadamente para exibição
    const subtotal_queixa = formData.itens_queixa.reduce((acc, item) => acc + (item.valor_total || 0), 0);
    const subtotal_checklist = produtosDoChecklist.reduce((acc, item) => acc + (item.valor_total || 0), 0);
    
    // Subtotal REAL sem duplicatas
    const subtotal = itensConsolidados.reduce((acc, item) => acc + (item.valor_total || 0), 0);
    const valor_final = subtotal - (formData.desconto || 0);
    
    setFormData(prev => ({ 
      ...prev, 
      itens_orcamento: itensConsolidados,
      subtotal_queixa, 
      subtotal_checklist, 
      subtotal, 
      valor_final 
    }));
  }, [formData.checklist, formData.itens_queixa, formData.desconto, produtos]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Sugestões calculadas sempre a partir do estado atual de busca e clientes
  const sugestoesCalculadas = useMemo(() => {
    if (buscaNome.trim().length < 2 || clienteSelecionado) return [];
    return filtrarClientes(clientes, buscaNome, { limite: 8 });
  }, [buscaNome, clientes, clienteSelecionado]);

  const handleNomeClienteChange = (value) => {
    setBuscaNome(value);
    setFormData(prev => ({ ...prev, cliente_nome: value, cliente_id: '' }));
    setClienteSelecionado(null);
    setShowSugestoes(value.trim().length >= 2);
  };

  const handleSelecionarClienteSugestao = (cliente) => {
    setClienteSelecionado(cliente);
    setBuscaNome(cliente.nome);
    setFormData(prev => ({
      ...prev,
      cliente_id: cliente.id || '',
      cliente_nome: cliente.nome,
      cliente_telefone: cliente.telefone,
      cliente_cpf: cliente.cpf_cnpj || '',
      cliente_endereco: cliente.endereco || ''
    }));
    setShowSugestoes(false);
    toast.success(`Cliente ${cliente.nome} selecionado`);
  };

  // Busca a OS de origem completa (com itens) apenas quando um retorno é vinculado
  const { data: origemCompleto = null } = useQuery({
    queryKey: ['atendimento-origem', formData.atendimento_origem_id],
    queryFn: () => base44.entities.Atendimento.get(formData.atendimento_origem_id),
    enabled: !!formData.atendimento_origem_id,
    staleTime: 2 * 60 * 1000,
  });

  const origemAtendimento = formData.atendimento_origem_id
    ? origemCompleto || atendimentosRetorno.find(a => a.id === formData.atendimento_origem_id) || null
    : null;

  // OS de origem da execução de encomenda (peça encomendada em uma OS anterior)
  const { data: origemEncomenda = null } = useQuery({
    queryKey: ['atendimento-origem-encomenda', formData.encomenda_origem_id],
    queryFn: () => base44.entities.Atendimento.get(formData.encomenda_origem_id),
    enabled: !!formData.encomenda_origem_id,
    staleTime: 2 * 60 * 1000,
  });

  const handleToggleItemEncomenda = (it, checked) => {
    setFormData(prev => {
      const key = it._key;
      const existe = (prev.itens_encomenda || []).some(i => i.key === key);
      if (checked && !existe) {
        return { ...prev, itens_encomenda: [...prev.itens_encomenda, {
          key,
          produto_id: it.produto_id || '',
          nome: it.nome,
          valor_total: Number(it.valor_total) || 0,
          custo: Number(it.custo) || 0,
          item_origem: it._source,
          item_index: it._index,
          atendimento_origem_id: prev.encomenda_origem_id || '',
          atendimento_origem_numero: prev.encomenda_origem_numero || null,
          tecnicos: it.tecnicos || [],
        }] };
      }
      if (!checked && existe) {
        return { ...prev, itens_encomenda: prev.itens_encomenda.filter(i => i.key !== key) };
      }
      return prev;
    });
  };

  const handleToggleServicoGarantia = (it, checked) => {
    setFormData(prev => {
      const key = it._key;
      const exists = prev.servicos_garantia.some(s => s.key === key);
      if (checked && !exists) {
        return { ...prev, servicos_garantia: [...prev.servicos_garantia, {
          key,
          produto_id: it.produto_id || '',
          nome: it.nome,
          valor_total: Number(it.valor_total) || 0,
          item_origem: it._source,
          item_index: it._index,
          tecnicos: it.tecnicos || [],
        }] };
      }
      if (!checked && exists) {
        return { ...prev, servicos_garantia: prev.servicos_garantia.filter(s => s.key !== key) };
      }
      return prev;
    });
  };

  const handleChecklistChange = (itemId, value) => {
    setFormData(prev => ({
      ...prev,
      checklist: {
        ...prev.checklist,
        [itemId]: value
      }
    }));

    // Se marcou como defeito e tem produtos padrão, adicionar automaticamente ao orçamento
    if (value.status === 'com_defeito' && value.incluir_orcamento) {
      const checklistItem = checklistItems.find(i => i.id === itemId);
      if (checklistItem?.produtos_padrao?.length > 0) {
        const produtosParaAdicionar = produtos.filter(p => 
          checklistItem.produtos_padrao.includes(p.id)
        );
        
        const novosItens = produtosParaAdicionar.map(produto => {
          const valor = valorUnitarioProduto(produto, null, horaTecnicaDe(config));
          return {
            produto_id: produto.id,
            nome: produto.nome,
            quantidade: 1,
            valor_unitario: valor,
            valor_total: valor,
            vantagens: produto.vantagens || '',
            desvantagens: produto.desvantagens || '',
            status_aprovacao: 'pendente',
            ...camposTempoItem(produto),
          };
        });

        setFormData(prev => ({
          ...prev,
          itens_orcamento: [...prev.itens_orcamento, ...novosItens]
        }));

        if (novosItens.length > 0) {
          toast.success(`${novosItens.length} serviço(s) adicionado(s) ao orçamento`);
        }
      }
    }
  };

  const handleAddProduto = (produto, variacao) => {
    // Se tem variações e nenhuma foi passada, abre o seletor
    if (produto.variacoes?.length > 0 && !variacao) {
      setProdutoComVariacao(produto);
      return;
    }

    // Verificar se já existe em QUALQUER lugar (queixa, checklist ou orçamento)
    const jaExisteNaQueixa = formData.itens_queixa.some(i => i.produto_id === produto.id && i.variacao_id === (variacao?.id || null));
    const jaExisteNoChecklist = Object.values(formData.checklist).some(data => 
      data.produtos?.some(p => p.id === produto.id && p.variacao_id === (variacao?.id || null))
    );
    const jaExisteNoOrcamento = formData.itens_orcamento.some(i => i.produto_id === produto.id && i.variacao_id === (variacao?.id || null));
    
    if (jaExisteNaQueixa || jaExisteNoChecklist || jaExisteNoOrcamento) {
      toast.error('Este produto já foi adicionado ao orçamento.');
      return;
    }

    const valorUnit = valorUnitarioProduto(produto, variacao, horaTecnicaDe(config));

    const newItem = {
      produto_id: produto.id,
      codigo_produto: produto.codigo || '',
      nome: produto.nome + (variacao ? ` — ${variacao.nome}` : ''),
      quantidade: 1,
      valor_unitario: valorUnit,
      valor_total: valorUnit,
      vantagens: produto.vantagens || '',
      desvantagens: produto.desvantagens || '',
      observacao_item: variacao?.descricao || '',
      variacao_id: variacao?.id || '',
      variacao_nome: variacao?.nome || '',
      status_aprovacao: activeTab === 'queixa' ? 'aprovado' : 'pendente',
      ...camposTempoItem(produto),
    };
    
    if (activeTab === 'queixa') {
      setFormData(prev => ({
        ...prev,
        itens_queixa: [...prev.itens_queixa, newItem]
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        itens_orcamento: [...prev.itens_orcamento, newItem]
      }));
    }
    setShowProdutoModal(false);
    toast.success(variacao ? `Variação "${variacao.nome}" adicionada` : 'Produto adicionado ao orçamento');

    const sugestao = montarSugestaoMaoDeObra(produto, produtos, horaTecnicaDe(config));
    if (sugestao) {
      const idsExistentes = [
        ...formData.itens_queixa.map(i => i.produto_id),
        ...formData.itens_orcamento.map(i => i.produto_id),
        ...Object.values(formData.checklist).flatMap(d => (d.produtos || []).map(p => p.id)),
      ];
      if (!idsExistentes.includes(sugestao.labor.id)) setSugestaoMO(sugestao);
    }
  };

  const handleUpdateItem = (index, updatedItem) => {
    setFormData(prev => ({
      ...prev,
      itens_orcamento: prev.itens_orcamento.map((item, i) => 
        i === index ? updatedItem : item
      )
    }));
  };

  const handleRemoveItem = (index) => {
    setFormData(prev => ({
      ...prev,
      itens_orcamento: prev.itens_orcamento.filter((_, i) => i !== index)
    }));
  };

  const handleSave = async () => {
    console.log('💾 [SALVAR] Iniciando salvamento...');
    
    // Validar campos obrigatórios apenas se NÃO for venda direta
    if (!formData.venda_direta) {
      if (!formData.placa || !formData.modelo) {
        toast.error('❌ Preencha placa e modelo do veículo');
        setActiveTab('dados');
        return;
      }
      
      if (config.os_observacoes_veiculo_obrigatorio && !formData.observacoes_veiculo) {
        toast.error('❌ Observações do veículo são obrigatórias');
        setActiveTab('dados');
        return;
      }
    }

    if (config.os_tecnico_obrigatorio && !formData.tecnico) {
      toast.error('❌ Atribuição de técnico é obrigatória');
      setActiveTab('dados');
      return;
    }

    const checklistArray = Object.entries(formData.checklist).map(([id, data]) => ({
      item_id: id,
      ...data
    }));

    // Gerar número sequencial da OS — busca o maior número no momento do salvamento (não usa cache)
    let novoNumeroOs = 1;
    try {
      const page = await base44.entities.Atendimento.filter({}, { sort: '-numero_os', limit: 1, fields: ['numero_os'] });
      const maxOs = page.items[0]?.numero_os || 0;
      novoNumeroOs = maxOs + 1;
    } catch (e) {
      console.error('Erro ao buscar maior OS, usando fallback:', e);
    }
    queryClient.invalidateQueries(['atendimento-ultimo-os']);

    const dataToSave = {
      unidade_id: unidadeAtual?.id || null,
      numero_os: novoNumeroOs,
      venda_direta: formData.venda_direta || false,
      retorno_servico: formData.retorno_servico || false,
      atendimento_origem_id: formData.atendimento_origem_id || '',
      atendimento_origem_numero: formData.atendimento_origem_numero || null,
      servicos_garantia: formData.servicos_garantia || [],
      execucao_encomenda: formData.execucao_encomenda || false,
      encomenda_origem_id: formData.encomenda_origem_id || '',
      encomenda_origem_numero: formData.encomenda_origem_numero || null,
      itens_encomenda: formData.itens_encomenda || [],
      cliente_id: formData.cliente_id || '',
      cliente_nome: formData.cliente_nome || '',
      cliente_telefone: formData.cliente_telefone || '',
      cliente_cpf: formData.cliente_cpf || '',
      cliente_endereco: formData.cliente_endereco || '',
      placa: formData.placa ? formData.placa.toUpperCase() : '',
      modelo: formData.modelo || '',
      marca: formData.marca || '',
      ano: formData.ano || '',
      km_atual: formData.km_atual || '',
      observacoes_veiculo: formData.observacoes_veiculo || '',
      data_entrada: formData.data_entrada ? new Date(formData.data_entrada).toISOString() : new Date().toISOString(),
      queixa_inicial: formData.queixa_inicial || '',
      itens_queixa: formData.itens_queixa || [],
      checklist: checklistArray,
      pre_diagnostico: formData.pre_diagnostico || '',
      itens_orcamento: (formData.itens_orcamento || []).filter(i => i.origem !== 'queixa'),
      subtotal_queixa: formData.subtotal_queixa || 0,
      subtotal_checklist: formData.subtotal_checklist || 0,
      subtotal: formData.subtotal || 0,
      desconto: formData.desconto || 0,
      valor_final: formData.valor_final || 0,
      observacoes: formData.observacoes || '',
      tecnico: formData.tecnico || '',
      status: formData.status || 'queixa_pendente',
      historico_edicoes: [{
        data: new Date().toISOString(),
        usuario: 'Sistema',
        campo_editado: 'criacao',
        descricao: 'Atendimento criado'
      }]
    };

    console.log('📦 [SALVAR] Payload preparado:', {
      placa: dataToSave.placa,
      itens_queixa: dataToSave.itens_queixa.length,
      checklist: dataToSave.checklist.length,
      itens_orcamento: dataToSave.itens_orcamento.length,
      valor_final: dataToSave.valor_final
    });

    createMutation.mutate(dataToSave);
  };

  const toggleSection = (categoria) => {
    setOpenSections(prev => ({
      ...prev,
      [categoria]: !prev[categoria]
    }));
  };

  const createProdutoMutation = useMutation({
    mutationFn: (data) => base44.entities.Produto.create(data),
    onSuccess: (result) => {
      queryClient.invalidateQueries(['produtos']);
      toast.success('Produto cadastrado e adicionado!');
      setCadastrandoProduto(false);
      setShowCadastroProduto(false);
      
      // Adicionar ao orçamento automaticamente
      const ehMO = nomePareceMaoDeObra(result.nome);
      const newItem = {
        produto_id: result.id,
        codigo_produto: result.codigo || '',
        nome: result.nome,
        quantidade: 1,
        valor_unitario: result.valor,
        valor_total: result.valor,
        vantagens: result.vantagens || '',
        desvantagens: result.desvantagens || '',
        status_aprovacao: activeTab === 'queixa' ? 'aprovado' : 'pendente',
        tipo_item: ehMO ? TIPO_MAO_DE_OBRA : TIPO_PECA,
        ...(ehMO ? { tempo_horas: 0 } : {}),
        };

        if (activeTab === 'queixa') {
        setFormData(prev => ({
          ...prev,
          itens_queixa: [...prev.itens_queixa, newItem]
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          itens_orcamento: [...prev.itens_orcamento, newItem]
        }));
      }
    },
    onError: () => {
      toast.error('Erro ao cadastrar produto');
      setCadastrandoProduto(false);
    }
  });

  const createClienteMutation = useMutation({
    mutationFn: (data) => base44.entities.Cliente.create(data),
    onSuccess: (result) => {
      queryClient.invalidateQueries(['clientes']);
      setClienteSelecionado(result);
      setFormData(prev => ({
        ...prev,
        cliente_id: result.id || '',
        cliente_nome: result.nome,
        cliente_telefone: result.telefone || '',
        cliente_cpf: result.cpf_cnpj || '',
        cliente_endereco: result.endereco || ''
      }));
      setCriandoCliente(false);
      setShowBuscarCliente(false);
      setShowCadastrarCliente(false);
      toast.success('Cliente cadastrado!');
    },
    onError: () => {
      toast.error('Erro ao cadastrar cliente');
      setCriandoCliente(false);
    }
  });

  const handleSalvarNovoCliente = (dadosCliente) => {
    setCriandoCliente(true);
    createClienteMutation.mutate({
      nome: dadosCliente.nome,
      telefone: dadosCliente.telefone || '',
      cpf_cnpj: dadosCliente.cpf_cnpj || '',
      data_nascimento: dadosCliente.data_nascimento || '',
      endereco: dadosCliente.endereco || '',
      cep: dadosCliente.cep || '',
      logradouro: dadosCliente.logradouro || '',
      bairro: dadosCliente.bairro || '',
      cidade: dadosCliente.cidade || '',
      uf: dadosCliente.uf || ''
    });
  };

  const handleSelecionarCliente = (cliente) => {
    setClienteSelecionado(cliente);
    setBuscaNome(cliente.nome);
    setFormData(prev => ({
      ...prev,
      cliente_id: cliente.id || '',
      cliente_nome: cliente.nome,
      cliente_telefone: cliente.telefone,
      cliente_cpf: cliente.cpf_cnpj || '',
      cliente_endereco: cliente.endereco || ''
    }));
    setShowBuscarCliente(false);
    setShowSugestoes(false);
    toast.success(`Cliente ${cliente.nome} selecionado`);
  };

  const handleCriarCliente = (data) => {
    setCriandoCliente(true);
    createClienteMutation.mutate(data);
  };

  const handleCadastrarProduto = (data) => {
    setCadastrandoProduto(true);
    createProdutoMutation.mutate({
      codigo: data.codigo,
      nome: data.nome,
      categoria: data.categoria,
      valor: parseFloat(data.valor),
      descricao: data.descricao,
      vantagens: data.vantagens,
      desvantagens: data.desvantagens,
      ativo: true
    });
  };

  const tabs = [
    { id: 'dados', label: 'Dados', icon: Car },
    { id: 'queixa', label: 'Queixa', icon: FileText },
    { id: 'checklist', label: 'Checklist', icon: ClipboardCheck },
    { id: 'orcamento', label: 'Orçamento', icon: FileText }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-orange-50/30">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate(createPageUrl('Home'))}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-xl font-bold text-slate-800">Novo Atendimento</h1>
                <p className="text-sm text-slate-500">Checklist e orçamento</p>
              </div>
            </div>
            <Button
              onClick={handleSave}
              disabled={createMutation.isPending}
              className="bg-orange-500 hover:bg-orange-600"
            >
              {createMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-slate-200 sticky top-[73px] z-30">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-6 py-4 border-b-2 transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-orange-500 text-orange-600 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <tab.icon className="w-5 h-5" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          {/* DADOS TAB */}
          {activeTab === 'dados' && (
            <motion.div
              key="dados"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              {/* Checkbox Venda Direta */}
              <Card className={formData.venda_direta ? 'border-green-300 bg-green-50' : ''}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="venda_direta"
                      checked={formData.venda_direta}
                      onCheckedChange={(checked) => handleInputChange('venda_direta', checked)}
                    />
                    <div className="flex-1">
                      <label
                        htmlFor="venda_direta"
                        className="text-sm font-semibold text-slate-700 cursor-pointer flex items-center gap-2"
                      >
                        <ShoppingCart className="w-4 h-4 text-green-600" />
                        Venda Direta (sem veículo)
                      </label>
                      <p className="text-xs text-slate-500 mt-1">
                        Marque esta opção para vendas diretas de produtos sem necessidade de dados de cliente ou veículo
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Retorno de Serviço */}
              <RetornoServicoCard
                ativo={formData.retorno_servico}
                onToggle={(checked) => {
                  if (!checked) {
                    setFormData(prev => ({ ...prev, retorno_servico: false, atendimento_origem_id: '', atendimento_origem_numero: '', servicos_garantia: [] }));
                  } else {
                    handleInputChange('retorno_servico', true);
                  }
                }}
                atendimentos={atendimentosRetorno}
                origem={origemAtendimento}
                carregando={!!formData.atendimento_origem_id && !origemCompleto}
                servicosGarantia={formData.servicos_garantia}
                onToggleServico={handleToggleServicoGarantia}
                onSelectOrigem={(a) => {
                  setClienteSelecionado(null);
                  setBuscaNome(a.cliente_nome || '');
                  setFormData(prev => ({
                    ...prev,
                    retorno_servico: true,
                    atendimento_origem_id: a.id,
                    atendimento_origem_numero: a.numero_os,
                    servicos_garantia: [],
                    cliente_nome: a.cliente_nome || prev.cliente_nome,
                    cliente_telefone: a.cliente_telefone || prev.cliente_telefone,
                    cliente_cpf: a.cliente_cpf || prev.cliente_cpf,
                    cliente_endereco: a.cliente_endereco || prev.cliente_endereco,
                    placa: a.placa || prev.placa,
                    modelo: a.modelo || prev.modelo,
                    marca: a.marca || prev.marca,
                    ano: a.ano || prev.ano,
                  }));
                }}
              />

              {/* Execução de encomenda */}
              <ExecucaoEncomendaCard
                ativo={formData.execucao_encomenda}
                onToggle={(checked) => {
                  if (!checked) {
                    setFormData(prev => ({ ...prev, execucao_encomenda: false, encomenda_origem_id: '', encomenda_origem_numero: '', itens_encomenda: [] }));
                  } else {
                    handleInputChange('execucao_encomenda', true);
                  }
                }}
                recentes={atendimentosRetorno}
                origem={origemEncomenda}
                itens={formData.itens_encomenda}
                onToggleItem={handleToggleItemEncomenda}
                onSelectOrigem={(a) => {
                  setClienteSelecionado(null);
                  setBuscaNome(a.cliente_nome || '');
                  setFormData(prev => ({
                    ...prev,
                    execucao_encomenda: true,
                    encomenda_origem_id: a.id,
                    encomenda_origem_numero: a.numero_os,
                    itens_encomenda: [],
                    cliente_nome: a.cliente_nome || prev.cliente_nome,
                    cliente_telefone: a.cliente_telefone || prev.cliente_telefone,
                    cliente_cpf: a.cliente_cpf || prev.cliente_cpf,
                    cliente_endereco: a.cliente_endereco || prev.cliente_endereco,
                    placa: a.placa || prev.placa,
                    modelo: a.modelo || prev.modelo,
                    marca: a.marca || prev.marca,
                    ano: a.ano || prev.ano,
                  }));
                }}
              />

              {/* Vehicle */}
              {!formData.venda_direta && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Car className="w-5 h-5 text-orange-500" />
                      Dados do Veículo
                    </CardTitle>
                  </CardHeader>
                <CardContent className="space-y-4">
                  <div className="mb-4">
                    <Label>Data de Entrada</Label>
                    <Input
                      type="datetime-local"
                      value={formData.data_entrada}
                      onChange={(e) => handleInputChange('data_entrada', e.target.value)}
                      className="h-12"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Placa *</Label>
                      <Input
                        placeholder="ABC-1234"
                        value={formData.placa}
                        onChange={(e) => handleInputChange('placa', e.target.value.toUpperCase())}
                        className="h-12 text-lg uppercase"
                      />
                    </div>
                    <div>
                      <Label>KM Atual</Label>
                      <Input
                        placeholder="50.000"
                        value={formData.km_atual}
                        onChange={(e) => handleInputChange('km_atual', e.target.value)}
                        className="h-12"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Observações do Veículo {config.os_observacoes_veiculo_obrigatorio && <span className="text-red-500">*</span>}</Label>
                    <Textarea
                      placeholder="Informações adicionais sobre o veículo (avarias, condição geral, etc.)"
                      value={formData.observacoes_veiculo}
                      onChange={(e) => handleInputChange('observacoes_veiculo', e.target.value)}
                      className="min-h-[80px]"
                    />
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div>
                      <Label>Marca</Label>
                      <Input
                        placeholder="Volkswagen"
                        value={formData.marca}
                        onChange={(e) => handleInputChange('marca', e.target.value)}
                        className="h-12"
                      />
                    </div>
                    <div>
                      <Label>Modelo *</Label>
                      <Input
                        placeholder="Gol"
                        value={formData.modelo}
                        onChange={(e) => handleInputChange('modelo', e.target.value)}
                        className="h-12"
                      />
                    </div>
                    <div>
                      <Label>Ano</Label>
                      <Input
                        placeholder="2020"
                        value={formData.ano}
                        onChange={(e) => handleInputChange('ano', e.target.value)}
                        className="h-12"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
              )}

              {/* Client */}
              {!formData.venda_direta && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <User className="w-5 h-5 text-blue-500" />
                    Dados do Cliente
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="relative">
                    <Label>Nome do Cliente</Label>
                    <div className="relative">
                      <Input
                        ref={nomeInputRef}
                        placeholder="Digite o nome para buscar ou cadastrar..."
                        value={buscaNome}
                        onChange={(e) => handleNomeClienteChange(e.target.value)}
                        onBlur={() => setTimeout(() => setShowSugestoes(false), 200)}
                        onFocus={() => {
                          if (buscaNome.trim().length >= 2 && !clienteSelecionado) setShowSugestoes(true);
                        }}
                        className="h-12"
                        autoComplete="off"
                      />
                      {clienteSelecionado && (
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                          Cadastrado
                        </span>
                      )}
                    </div>

                    {/* Dropdown de sugestões */}
                    {showSugestoes && sugestoesCalculadas.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
                        <div className="px-3 py-1.5 bg-slate-50 text-xs text-slate-500 font-medium border-b">
                          {sugestoesCalculadas.length} cliente(s) encontrado(s)
                        </div>
                        {sugestoesCalculadas.map(c => (
                          <button
                            key={c.id}
                            onMouseDown={() => handleSelecionarClienteSugestao(c)}
                            className="w-full text-left px-3 py-2.5 hover:bg-blue-50 transition-colors border-b last:border-0 flex items-center gap-3"
                          >
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                              <User className="w-4 h-4 text-blue-600" />
                            </div>
                            <div>
                              <p className="font-medium text-slate-800 text-sm">{c.nome}</p>
                              <div className="flex items-center gap-3 text-xs text-slate-500">
                                <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{c.telefone}</span>
                                {c.cpf_cnpj && <span className="flex items-center gap-1"><CreditCard className="w-3 h-3" />{c.cpf_cnpj}</span>}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Alerta de dados incompletos do cliente selecionado */}
                  {clienteSelecionado && (() => {
                    const faltando = [];
                    if (!clienteSelecionado.email) faltando.push('E-mail');
                    if (!clienteSelecionado.cpf_cnpj) faltando.push('CPF/CNPJ');
                    if (!clienteSelecionado.data_nascimento) faltando.push('Data de nascimento');
                    if (!clienteSelecionado.endereco) faltando.push('Endereço');
                    if (faltando.length === 0) return null;
                    return (
                      <div className="flex items-start gap-2 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        <div className="text-xs text-amber-800">
                          <p className="font-semibold mb-0.5">Cadastro incompleto — lembre-se de atualizar!</p>
                          <p>Dados faltando: <strong>{faltando.join(', ')}</strong></p>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Botão de cadastrar novo cliente quando nome digitado mas não selecionado */}
                  {formData.cliente_nome && formData.cliente_nome.length >= 2 && !clienteSelecionado && (
                    <button
                      type="button"
                      onClick={() => {
                        setNomeParaCadastro(formData.cliente_nome);
                        setShowCadastrarCliente(true);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-3 bg-orange-50 border border-orange-200 rounded-lg hover:bg-orange-100 transition-colors"
                    >
                      <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <UserPlus className="w-4 h-4 text-orange-600" />
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-orange-700 text-sm">Cadastrar "{formData.cliente_nome}" como novo cliente</p>
                        <p className="text-xs text-slate-500">Clique para salvar os dados deste cliente no sistema</p>
                      </div>
                    </button>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Telefone</Label>
                      <Input
                        placeholder="(11) 99999-9999"
                        value={formData.cliente_telefone}
                        onChange={(e) => handleInputChange('cliente_telefone', e.target.value)}
                        className="h-12"
                      />
                    </div>
                    <div>
                      <Label>CPF / CNPJ</Label>
                      <Input
                        placeholder="000.000.000-00"
                        value={formData.cliente_cpf || ''}
                        onChange={(e) => handleInputChange('cliente_cpf', e.target.value)}
                        className="h-12"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Endereço</Label>
                    <Input
                      placeholder="Rua, número, bairro, cidade"
                      value={formData.cliente_endereco || ''}
                      onChange={(e) => handleInputChange('cliente_endereco', e.target.value)}
                      className="h-12"
                    />
                  </div>
                </CardContent>
              </Card>
              )}

              {/* Técnico Responsável */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Wrench className="w-5 h-5 text-orange-500" />
                    Técnico Responsável {config.os_tecnico_obrigatorio && <span className="text-red-500 text-sm">*</span>}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Select
                    value={formData.tecnico || ''}
                    onValueChange={(v) => handleInputChange('tecnico', v)}
                  >
                    <SelectTrigger className="h-12">
                      <SelectValue placeholder="Selecione o técnico responsável..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={null}>Sem técnico definido</SelectItem>
                      {usuarios.filter(u => u.full_name).map(u => (
                        <SelectItem key={u.id} value={u.full_name}>{u.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button 
                  onClick={() => setActiveTab('queixa')}
                  className="bg-slate-800 hover:bg-slate-700"
                >
                  Próximo: Queixa Inicial
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* QUEIXA TAB */}
          {activeTab === 'queixa' && (
            <motion.div
              key="queixa"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Queixa Inicial do Cliente</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Descreva a queixa inicial do cliente..."
                    value={formData.queixa_inicial}
                    onChange={(e) => handleInputChange('queixa_inicial', e.target.value)}
                    className="min-h-[100px] text-base"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">Orçamento da Queixa</CardTitle>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setShowProdutoModal(true)}
                      className="bg-green-500 hover:bg-green-600"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Adicionar Existente
                    </Button>
                    <Button
                      onClick={() => setShowCadastroProduto(true)}
                      variant="outline"
                      className="border-green-500 text-green-600 hover:bg-green-50"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Cadastrar Novo
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {formData.itens_queixa.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <p>Adicione serviços/produtos relacionados à queixa</p>
                    </div>
                  ) : (
                    formData.itens_queixa.map((item, index) => (
                    <div key={index}>
                      <ItemOrcamento
                        item={item}
                        listasPrecos={listasPrecos}
                        produtos={produtos}
                        onUpdate={(updated) => {
                          setFormData(prev => ({
                            ...prev,
                            itens_queixa: prev.itens_queixa.map((it, i) => i === index ? updated : it)
                          }));
                        }}
                        onRemove={() => {
                          setFormData(prev => ({
                            ...prev,
                            itens_queixa: prev.itens_queixa.filter((_, i) => i !== index)
                          }));
                        }}
                      />
                      {item.vantagens && (
                        <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <p className="text-xs font-semibold text-green-800 mb-1">✓ Benefícios de realizar:</p>
                          <p className="text-sm text-green-700">{item.vantagens}</p>
                        </div>
                      )}
                      {item.desvantagens && (
                        <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                          <p className="text-xs font-semibold text-amber-800 mb-1">⚠️ Riscos de não realizar:</p>
                          <p className="text-sm text-amber-700">{item.desvantagens}</p>
                        </div>
                      )}
                    </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {formData.itens_queixa.length > 0 && (
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-center text-lg font-bold">
                      <span>Subtotal da Queixa:</span>
                      <span className="text-blue-600">R$ {formData.subtotal_queixa.toFixed(2)}</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="flex justify-between">
                <Button 
                  variant="outline"
                  onClick={() => setActiveTab('dados')}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar
                </Button>
                <Button 
                  onClick={() => setActiveTab('checklist')}
                  className="bg-slate-800 hover:bg-slate-700"
                >
                  Próximo: Checklist
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* CHECKLIST TAB */}
          {activeTab === 'checklist' && (
            <motion.div
              key="checklist"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              {checklistItems.length === 0 ? (
                <Card className="py-8">
                  <CardContent className="text-center text-slate-500">
                    <p>Nenhum item no checklist</p>
                    <p className="text-sm mt-2">Configure os itens em <strong>Gerenciar Checklist</strong></p>
                  </CardContent>
                </Card>
              ) : (
                (() => {
                  const categorias = [...new Set(checklistItems.map(i => i.categoria))];
                  return categorias.map(categoria => (
                    <ChecklistSection
                      key={categoria}
                      categoria={categoria}
                      items={checklistItems.filter(item => item.categoria === categoria)}
                      values={formData.checklist}
                      onChange={handleChecklistChange}
                      isOpen={openSections[categoria] ?? false}
                      onToggle={() => toggleSection(categoria)}
                      produtos={produtos}
                      onOpenCadastro={() => setShowCadastroProduto(true)}
                      produtosNaQueixa={formData.itens_queixa.map(i => i.produto_id)}
                    />
                  ));
                })()
              )}

              {/* Pre-diagnosis */}
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle className="text-lg">Pré-Diagnóstico Geral</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Descreva o pré-diagnóstico geral do veículo, serviços recomendados, etc..."
                    value={formData.pre_diagnostico}
                    onChange={(e) => handleInputChange('pre_diagnostico', e.target.value)}
                    className="min-h-[120px] text-base"
                  />
                </CardContent>
              </Card>

              <div className="flex justify-between">
                <Button 
                  variant="outline"
                  onClick={() => setActiveTab('queixa')}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar
                </Button>
                <Button 
                  onClick={() => setActiveTab('orcamento')}
                  className="bg-slate-800 hover:bg-slate-700"
                >
                  Próximo: Orçamento
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* ORÇAMENTO TAB */}
          {activeTab === 'orcamento' && (
            <motion.div
              key="orcamento"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Calculator className="w-5 h-5 text-green-500" />
                    Orçamento Consolidado
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setShowProdutoModal(true)}
                      className="bg-green-500 hover:bg-green-600"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Adicionar Existente
                    </Button>
                    <Button
                      onClick={() => setShowCadastroProduto(true)}
                      variant="outline"
                      className="border-green-500 text-green-600 hover:bg-green-50"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Cadastrar Novo
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {formData.itens_orcamento.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Nenhum item adicionado ao orçamento</p>
                      <Button
                        variant="link"
                        onClick={() => setShowProdutoModal(true)}
                        className="text-orange-600 mt-2"
                      >
                        Clique para adicionar produtos/serviços
                      </Button>
                    </div>
                  ) : (
                    <>
                      {formData.itens_orcamento.map((item, index) => (
                        <div key={index} className="space-y-2">
                          <div className={item.origem === 'checklist' ? 'pl-3 border-l-2 border-blue-400' : ''}>
                            {item.origem === 'checklist' && (
                              <p className="text-xs text-blue-600 mb-1">↳ Do Checklist: {item.item_checklist}</p>
                            )}
                            {item.origens?.length > 1 && (
                              <p className="text-xs text-amber-600 mb-1 font-semibold">
                                ⚠️ Item presente em: {item.origens.join(' + ')}
                              </p>
                            )}
                            <ItemOrcamento
                              item={item}
                              listasPrecos={listasPrecos}
                              produtos={produtos}
                              onUpdate={(updated) => handleUpdateItem(index, updated)}
                              onRemove={() => handleRemoveItem(index)}
                            />
                            {item.vantagens && (
                              <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                                <p className="text-xs font-semibold text-green-800 mb-1">✓ Benefícios de realizar:</p>
                                <p className="text-sm text-green-700">{item.vantagens}</p>
                              </div>
                            )}
                            {item.desvantagens && (
                              <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                <p className="text-xs font-semibold text-amber-800 mb-1">⚠️ Riscos de não realizar:</p>
                                <p className="text-sm text-amber-700">{item.desvantagens}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Totals */}
              <Card className="bg-slate-800 text-white">
                <CardContent className="pt-6 space-y-4">
                  {formData.subtotal_queixa > 0 && (
                    <div className="flex justify-between items-center text-blue-300">
                      <span>Queixa:</span>
                      <span className="font-semibold">R$ {formData.subtotal_queixa.toFixed(2)}</span>
                    </div>
                  )}
                  {formData.subtotal_checklist > 0 && (
                    <div className="flex justify-between items-center text-green-300">
                      <span>Checklist:</span>
                      <span className="font-semibold">R$ {formData.subtotal_checklist.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center border-t border-white/20 pt-4">
                    <span>Subtotal:</span>
                    <span className="font-semibold">R$ {formData.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Percent className="w-4 h-4" />
                      <span>Desconto:</span>
                    </div>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.desconto}
                      onChange={(e) => handleInputChange('desconto', parseFloat(e.target.value) || 0)}
                      className="w-32 h-10 bg-white/10 border-white/20 text-white text-right"
                    />
                  </div>
                  <div className="border-t border-white/20 pt-4 flex justify-between items-center text-xl font-bold">
                    <span>VALOR FINAL:</span>
                    <span className="text-orange-400">R$ {formData.valor_final.toFixed(2)}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Observations */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Observações Gerais</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Observações adicionais para o orçamento..."
                    value={formData.observacoes}
                    onChange={(e) => handleInputChange('observacoes', e.target.value)}
                    className="min-h-[100px]"
                  />
                </CardContent>
              </Card>

              <div className="flex justify-between">
                <Button 
                  variant="outline"
                  onClick={() => setActiveTab('checklist')}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Voltar
                </Button>
                <Button 
                  onClick={handleSave}
                  disabled={createMutation.isPending}
                  className="bg-orange-500 hover:bg-orange-600"
                >
                  {createMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salvar Atendimento
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <SeletorProdutos
        open={showProdutoModal}
        onClose={() => setShowProdutoModal(false)}
        produtos={produtos}
        onSelect={handleAddProduto}
      />

      <SeletorVariacao
        produto={produtoComVariacao}
        open={!!produtoComVariacao}
        onClose={() => setProdutoComVariacao(null)}
        onSelect={(variacao) => {
          handleAddProduto(produtoComVariacao, variacao);
          setProdutoComVariacao(null);
        }}
      />

      <ModalCadastroProduto
        open={showCadastroProduto}
        onClose={() => setShowCadastroProduto(false)}
        onSave={handleCadastrarProduto}
        isLoading={cadastrandoProduto}
      />

      <SugestaoMaoDeObraDialog
        sugestao={sugestaoMO}
        onConfirm={() => {
          const labor = sugestaoMO?.labor;
          setSugestaoMO(null);
          if (labor) handleAddProduto(labor);
        }}
        onClose={() => setSugestaoMO(null)}
      />

      {showBuscarCliente && (
        <BuscarClienteModal
          clientes={clientes}
          onSelect={handleSelecionarCliente}
          onCreate={handleCriarCliente}
          onClose={() => setShowBuscarCliente(false)}
          isCreating={criandoCliente}
        />
      )}

      <ModalCadastrarCliente
        open={showCadastrarCliente}
        onClose={() => setShowCadastrarCliente(false)}
        onSave={handleSalvarNovoCliente}
        loading={criandoCliente}
        nomeInicial={nomeParaCadastro}
        configCampos={config}
      />

      {activeTab === 'checklist' && (
        <ChecklistAssistente
          checklistItems={checklistItems}
          values={formData.checklist}
        />
      )}
    </div>
  );
}