import React, { useState, useRef, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { registrarAvisoPreco } from '@/lib/avisoPreco';
import { matchProduto } from '@/lib/produtoSearch';
import SeloCompatibilidade from '@/components/produtos/SeloCompatibilidade';
import { 
  Plus, 
  Search, 
  Package,
  Edit,
  Trash2,
  Upload,
  Loader2,
  FileSpreadsheet,
  AlertTriangle,
  Copy,
  Tags
} from 'lucide-react';
import { motion } from 'framer-motion';
import ModuloBloqueado from '@/components/ModuloBloqueado';
import { paginaPermitida } from '@/components/modulos';
import Paginacao from '@/components/ui/Paginacao';
import FormularioProduto from '../components/produtos/FormularioProduto';
import ModalCategoriaMassa from '@/components/produtos/ModalCategoriaMassa';
import { useUnidade } from '@/lib/UnidadeContext';

const CATEGORIAS = [
  { value: 'eletrica', label: 'Elétrica', color: 'bg-yellow-100 text-yellow-800' },
  { value: 'portas', label: 'Portas', color: 'bg-blue-100 text-blue-800' },
  { value: 'acessorios', label: 'Acessórios', color: 'bg-purple-100 text-purple-800' },
  { value: 'estetica', label: 'Estética', color: 'bg-pink-100 text-pink-800' },
  { value: 'seguranca', label: 'Segurança', color: 'bg-red-100 text-red-800' },
  { value: 'vidros', label: 'Vidros', color: 'bg-cyan-100 text-cyan-800' },
  { value: 'limpeza', label: 'Limpeza', color: 'bg-green-100 text-green-800' },
  { value: 'outros', label: 'Outros', color: 'bg-gray-100 text-gray-800' }
];

const getCategoriaColor = (cat) => CATEGORIAS.find(c => c.value === cat)?.color || 'bg-gray-100';

export default function Produtos() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const { unidadeAtual } = useUnidade();

  const { data: cfgs = [] } = useQuery({
    queryKey: ['configuracoes'],
    queryFn: () => base44.entities.Configuracao.list(),
    staleTime: 5 * 60 * 1000,
  });
  const modulosAtivos = cfgs[0]?.modulos_ativos ?? null;

  const [search, setSearch] = useState('');
  const [categoriaFilter, setCategoriaFilter] = useState('all');
  const [ordenacao, setOrdenacao] = useState('nome_asc');
  const [listaPrecoId, setListaPrecoId] = useState('padrao');
  const [pagina, setPagina] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingProduto, setEditingProduto] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [showDeleteMultiple, setShowDeleteMultiple] = useState(false);
  const [showCategoriaModal, setShowCategoriaModal] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState(0);
  const [deleteStats, setDeleteStats] = useState({ total: 0, processed: 0, success: 0, errors: 0, errorDetails: [] });
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importStats, setImportStats] = useState({ total: 0, processed: 0, success: 0, updated: 0, errors: 0, errorDetails: [] });
  const [preValidation, setPreValidation] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [showAvisos, setShowAvisos] = useState(false);
  const [fotoViewer, setFotoViewer] = useState({ fotos: [], index: 0 });
  const [formData, setFormData] = useState({
    codigo: '',
    nome: '',
    categoria: '',
    unidade: 'unidade',
    valor: '',
    usar_faixa_preco: false,
    valor_minimo: '',
    valor_maximo: '',
    descricao: '',
    vantagens: '',
    desvantagens: '',
    peca_externa: false,
    aplicacao_universal: false,
    modelos_compativeis: [],
    ativo: true,
    controla_estoque: false,
    estoque_atual: 0,
    estoque_minimo: 0,
    estoque_desejado: 0,
    localizacao_estoque: '',
    fornecedores: [],
    fotos: []
  });

  const { data: produtosBrutos = [], isLoading } = useQuery({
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

  const { data: listasPrecos = [] } = useQuery({
    queryKey: ['listas-precos', unidadeAtual?.id],
    queryFn: () => base44.entities.ListaPrecos.filter({ unidade_id: unidadeAtual?.id }),
    enabled: !!unidadeAtual?.id,
    staleTime: 5 * 60 * 1000,
  });

  const listaAtiva = listasPrecos.find(l => l.id === listaPrecoId);

  // Calcula preço do produto conforme a lista selecionada
  const getPrecoLista = (produto) => {
    if (!listaAtiva) return produto.valor;
    if (listaAtiva.tipo === 'selecionados') {
      const item = (listaAtiva.itens || []).find(i => i.produto_id === produto.id);
      return item ? item.preco_customizado : produto.valor;
    }
    // tipo 'geral'
    const aj = listaAtiva.ajuste_valor || 0;
    if (listaAtiva.ajuste_tipo === 'percentual') return produto.valor * (1 + aj / 100);
    return produto.valor + aj;
  };

  const UNIDADE_AUTO_PORTAS_ID = '69ea76b72f920804f5d68eab';

  // Filtra localmente: registros da unidade atual + legados (sem unidade_id) apenas no Auto Portas
  const produtos = useMemo(() => {
    if (!unidadeAtual) return produtosBrutos;
    return produtosBrutos.filter(p => {
      if (p.unidade_id) return p.unidade_id === unidadeAtual.id;
      return unidadeAtual.id === UNIDADE_AUTO_PORTAS_ID;
    });
  }, [produtosBrutos, unidadeAtual]);

  const categoriaLabel = (c) => CATEGORIAS.find(x => x.value === c)?.label || c;

  const categoriasFiltro = useMemo(() => {
    const set = new Set();
    produtos.forEach(p => { if (p.categoria) set.add(p.categoria); });
    return Array.from(set).sort();
  }, [produtos]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Produto.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['produtos']);
      toast.success('Produto criado!');
      closeModal();
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Produto.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['produtos']);
      toast.success('Produto atualizado!');
      closeModal();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Produto.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['produtos']);
      toast.success('Produto excluído!');
      setDeleteId(null);
    }
  });

  const deleteMultipleMutation = useMutation({
    mutationFn: async (ids) => {
      setDeleteProgress(0);
      setDeleteStats({
        total: ids.length,
        processed: 0,
        success: 0,
        errors: 0,
        errorDetails: []
      });

      const total = ids.length;
      let sucessos = 0;
      const erros = [];
      
      for (let i = 0; i < ids.length; i++) {
        try {
          const produto = produtos.find(p => p.id === ids[i]);
          await base44.entities.Produto.delete(ids[i]);
          sucessos++;
        } catch (error) {
          const produto = produtos.find(p => p.id === ids[i]);
          erros.push({
            codigo: produto?.codigo || 'N/A',
            nome: produto?.nome || 'Produto não encontrado',
            erro: 'Erro ao excluir (pode estar vinculado a orçamentos)'
          });
        }
        
        setDeleteStats({
          total,
          processed: i + 1,
          success: sucessos,
          errors: erros.length,
          errorDetails: erros
        });
        setDeleteProgress(((i + 1) / total) * 100);
      }

      return { sucessos, erros };
    },
    onSuccess: ({ sucessos, erros }) => {
      queryClient.invalidateQueries(['produtos']);
      
      if (erros.length === 0) {
        toast.success(`✅ ${sucessos} produto(s) excluído(s) com sucesso!`);
      } else {
        toast.warning(`⚠️ ${sucessos} excluídos, ${erros.length} com erro. Veja o relatório.`);
      }
      
      setSelectedIds([]);
      setTimeout(() => {
        if (erros.length === 0) {
          setShowDeleteMultiple(false);
          setDeleteProgress(0);
          setDeleteStats({ total: 0, processed: 0, success: 0, errors: 0, errorDetails: [] });
        }
      }, 3000);
    },
    onError: () => {
      toast.error('Erro crítico ao processar exclusões');
    }
  });

  const categoriaMassaMutation = useMutation({
    mutationFn: async ({ ids, categoria }) => {
      const TAMANHO_LOTE = 500;
      for (let i = 0; i < ids.length; i += TAMANHO_LOTE) {
        const lote = ids.slice(i, i + TAMANHO_LOTE).map(id => ({ id, categoria }));
        await base44.entities.Produto.bulkUpdate(lote);
      }
      return { quantidade: ids.length, categoria };
    },
    onSuccess: ({ quantidade, categoria }) => {
      queryClient.invalidateQueries(['produtos']);
      toast.success(`${quantidade} produto(s) na categoria "${categoria}"`);
      setSelectedIds([]);
      setShowCategoriaModal(false);
    },
    onError: () => {
      toast.error('Erro ao alterar a categoria dos produtos');
    }
  });

  const bulkCreateMutation = useMutation({
    mutationFn: (data) => base44.entities.Produto.bulkCreate(data),
    onSuccess: (result) => {
      queryClient.invalidateQueries(['produtos']);
      toast.success(`${result.length} produtos importados!`);
    }
  });

  const duplicarProduto = (produto) => {
    const { id, created_date, updated_date, created_by, ...dados } = produto;
    const novoCodigo = `${produto.codigo || 'PROD'}_COPIA_${Date.now().toString().slice(-4)}`;
    createMutation.mutate({
      ...dados,
      codigo: novoCodigo,
      nome: `${produto.nome} (Cópia)`,
      estoque_atual: 0,
    });
  };

  const POR_PAGINA = 20;

  const filteredProdutos = produtos
    .filter(p => {
      const matchSearch = matchProduto(p, search);
      const matchCategoria = categoriaFilter === 'all' || p.categoria === categoriaFilter;
      return matchSearch && matchCategoria;
    })
    .sort((a, b) => {
      if (ordenacao === 'nome_asc') return (a.nome || '').localeCompare(b.nome || '', 'pt-BR');
      if (ordenacao === 'nome_desc') return (b.nome || '').localeCompare(a.nome || '', 'pt-BR');
      if (ordenacao === 'data_desc') return new Date(b.updated_date || 0) - new Date(a.updated_date || 0);
      if (ordenacao === 'data_asc') return new Date(a.updated_date || 0) - new Date(b.updated_date || 0);
      return 0;
    });

  const totalPaginas = Math.ceil(filteredProdutos.length / POR_PAGINA);
  const produtosPaginados = filteredProdutos.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredProdutos.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProdutos.map(p => p.id));
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const openModal = (produto = null) => {
    if (produto) {
      setEditingProduto(produto);
      setFormData({
        codigo: produto.codigo || '',
        nome: produto.nome,
        categoria: produto.categoria,
        unidade: produto.unidade || 'unidade',
        tipo_item: produto.tipo_item || 'peca',
        tempo_horas: produto.tempo_horas ?? '',
        valor_manual: !!produto.valor_manual,
        mao_de_obra_id: produto.mao_de_obra_id || '',
        valor: produto.valor,
        usar_faixa_preco: produto.usar_faixa_preco || false,
        valor_minimo: produto.valor_minimo ?? '',
        valor_maximo: produto.valor_maximo ?? '',
        descricao: produto.descricao || '',
        vantagens: produto.vantagens || '',
        desvantagens: produto.desvantagens || '',
        peca_externa: produto.peca_externa || false,
        aplicacao_universal: produto.aplicacao_universal !== false,
        modelos_compativeis: produto.modelos_compativeis || [],
        ativo: produto.ativo !== false,
        controla_estoque: produto.controla_estoque || false,
        estoque_atual: produto.estoque_atual ?? 0,
        estoque_minimo: produto.estoque_minimo ?? 0,
        estoque_desejado: produto.estoque_desejado ?? 0,
        localizacao_estoque: produto.localizacao_estoque || '',
        fornecedores: produto.fornecedores || [],
        fotos: produto.fotos || [],
        composicao: produto.composicao || [],
        variacoes: produto.variacoes || []
      });
    } else {
      setEditingProduto(null);
      setFormData({
        codigo: '',
        nome: '',
        categoria: '',
        unidade: 'unidade',
        tipo_item: 'peca',
        tempo_horas: '',
        valor_manual: false,
        mao_de_obra_id: '',
        valor: '',
    usar_faixa_preco: false,
    valor_minimo: '',
    valor_maximo: '',
        descricao: '',
        vantagens: '',
        desvantagens: '',
        peca_externa: false,
        aplicacao_universal: false,
        modelos_compativeis: [],
        ativo: true,
        controla_estoque: false,
        estoque_atual: 0,
        estoque_minimo: 0,
        estoque_desejado: 0,
        fotos: []
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduto(null);
    setFormData({
      codigo: '',
        nome: '',
        categoria: '',
        unidade: 'unidade',
        tipo_item: 'peca',
        tempo_horas: '',
        valor_manual: false,
        mao_de_obra_id: '',
        valor: '',
    usar_faixa_preco: false,
    valor_minimo: '',
    valor_maximo: '',
        descricao: '',
        vantagens: '',
        desvantagens: '',
        peca_externa: false,
        aplicacao_universal: false,
        modelos_compativeis: [],
        ativo: true,
        controla_estoque: false,
        estoque_atual: 0,
        estoque_minimo: 0,
        estoque_desejado: 0,
        localizacao_estoque: '',
        fornecedores: [],
        fotos: []
      });
      };

  // Detectar modelos automaticamente no texto
  const detectarModelos = (texto) => {
    if (!texto) return [];
    const textoLower = texto.toLowerCase();
    const modelosComuns = [
      'gol', 'palio', 'uno', 'celta', 'corsa', 'onix', 'prisma', 'voyage', 
      'fox', 'up', 'polo', 'saveiro', 'strada', 'montana', 'ka', 'fiesta',
      'ecosport', 'fusion', 'focus', 'civic', 'city', 'fit', 'hr-v', 'crv',
      'corolla', 'etios', 'hilux', 'sw4', 'kicks', 'march', 'versa', 'sentra',
      'sandero', 'logan', 'duster', 'kwid', 'clio', 'megane', 'fluence',
      'hb20', 'creta', 'ix35', 'tucson', 'azera', 'i30', 'tracker', 'cruze',
      'cobalt', 'spin', 's10', 'trailblazer', 'astra', 'vectra', 'meriva',
      'doblo', 'toro', 'argo', 'mobi', 'fiorino', 'ducato', 'l200', 'outlander',
      'asx', 'pajero', '208', '308', '408', '2008', '3008', 'hoggar'
    ];
    
    return modelosComuns.filter(modelo => {
      const regex = new RegExp(`\\b${modelo}\\b`, 'i');
      return regex.test(textoLower);
    });
  };

  const atualizarModelosDetectados = () => {
    const textoCompleto = `${formData.nome} ${formData.descricao}`.toLowerCase();
    const modelosDetectados = detectarModelos(textoCompleto);
    
    if (modelosDetectados.length > 0 && !formData.aplicacao_universal) {
      // Mesclar com modelos já adicionados manualmente
      const modelosAtuais = Array.isArray(formData.modelos_compativeis) 
        ? formData.modelos_compativeis 
        : [];
      const todosModelos = [...new Set([...modelosAtuais, ...modelosDetectados])];
      setFormData(prev => ({ ...prev, modelos_compativeis: todosModelos }));
    }
  };

  const handleSave = async () => {
    if (!formData.codigo || !formData.nome || !formData.categoria) {
      toast.error('Preencha todos os campos obrigatórios (código, nome, categoria)');
      return;
    }
    if (formData.usar_faixa_preco) {
      const min = parseFloat(formData.valor_minimo);
      const max = parseFloat(formData.valor_maximo);
      if (!min || !max || min <= 0 || max <= 0) {
        toast.error('Informe o valor mínimo e o máximo da faixa de preço');
        return;
      }
      if (min > max) {
        toast.error('O valor mínimo não pode ser maior que o máximo');
        return;
      }
    } else if (!formData.valor) {
      toast.error('Informe o valor do produto');
      return;
    }

    const ehMaoDeObraItem = formData.tipo_item === 'mao_de_obra';
    const data = {
      ...formData,
      tipo_item: ehMaoDeObraItem ? 'mao_de_obra' : 'peca',
      tempo_horas: ehMaoDeObraItem ? (parseFloat(formData.tempo_horas) || 0) : 0,
      valor_manual: ehMaoDeObraItem ? !!formData.valor_manual : false,
      mao_de_obra_id: ehMaoDeObraItem ? '' : (formData.mao_de_obra_id || ''),
      valor: formData.usar_faixa_preco ? parseFloat(formData.valor_minimo) : parseFloat(formData.valor),
      valor_minimo: formData.usar_faixa_preco ? parseFloat(formData.valor_minimo) : null,
      valor_maximo: formData.usar_faixa_preco ? parseFloat(formData.valor_maximo) : null,
      ...(!editingProduto && { unidade_id: unidadeAtual?.id || null })
    };

    try {
      if (editingProduto) {
        const precoAntigo = Number(editingProduto.valor) || 0;
        await updateMutation.mutateAsync({ id: editingProduto.id, data });
        registrarAvisoPreco([{
          produto_id: editingProduto.id,
          codigo: data.codigo,
          nome: data.nome,
          preco_antigo: precoAntigo,
          preco_novo: data.valor,
        }], { origem: 'cadastro manual' }).catch(() => {});
      } else {
        const criado = await createMutation.mutateAsync(data);
        registrarAvisoPreco([{
          produto_id: criado?.id,
          codigo: data.codigo,
          nome: data.nome,
          preco_antigo: 0,
          preco_novo: data.valor,
        }], { origem: 'cadastro manual' }).catch(() => {});
      }
    } catch (err) {
      toast.error('Não foi possível salvar o produto: ' + (err.message || err));
    }
  };

  const validateAndPrepareImport = async (file) => {
    console.log('🔍 Iniciando validação do arquivo:', file.name);
    
    try {
      const fileName = file.name.toLowerCase();
      const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');
      
      let lines = [];
      
      if (isExcel) {
        console.log('📊 Processando arquivo Excel...');
        try {
          const arrayBuffer = await file.arrayBuffer();
          const workbook = XLSX.read(arrayBuffer, { 
            type: 'array',
            codepage: 65001, // UTF-8
            raw: false // Processar como strings, não números brutos
          });
          
          if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            throw new Error('Arquivo Excel vazio ou sem planilhas');
          }
          
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          
          // Ler direto como matriz de células (preserva quebras de linha dentro das células)
          const rows = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: '',
            blankrows: false
          });
          lines = rows.filter(r => Array.isArray(r) && r.some(c => c != null && String(c).trim() !== ''));
          console.log(`✅ Excel processado: ${lines.length} linhas`);
        } catch (excelError) {
          console.error('❌ Erro ao processar Excel:', excelError);
          throw new Error(`Erro ao ler Excel: ${excelError.message}`);
        }
      } else {
        console.log('📄 Processando arquivo CSV...');
        const text = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            let result = e.target.result;
            
            // Remover BOM UTF-8 se presente (0xFEFF)
            if (result.charCodeAt(0) === 0xFEFF) {
              result = result.substring(1);
            }
            
            resolve(result);
          };
          reader.onerror = (error) => {
            console.error('❌ Erro ao ler arquivo:', error);
            reject(error);
          };
          reader.readAsText(file, 'UTF-8');
        });
        lines = text.split('\n').filter(line => line.trim());
        console.log(`✅ CSV lido: ${lines.length} linhas`);
      }
      
      if (lines.length < 2) {
        toast.error('Arquivo vazio ou inválido');
        return null;
      }

      // Parser CSV robusto que respeita aspas e vírgulas dentro de campos
      // CRÍTICO: Preservar UTF-8 - não fazer nenhuma conversão de encoding
      const parseCSVLine = (line) => {
        if (Array.isArray(line)) {
          return line.map(c => c == null ? '' : String(c));
        }
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          const nextChar = line[i + 1];
          
          if (char === '"') {
            if (inQuotes && nextChar === '"') {
              current += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if ((char === ',' || char === ';') && !inQuotes) {
            // Remover aspas duplas do início e fim, mas preservar o conteúdo UTF-8
            const trimmed = current.trim();
            result.push(trimmed.startsWith('"') && trimmed.endsWith('"') 
              ? trimmed.slice(1, -1) 
              : trimmed);
            current = '';
          } else {
            current += char;
          }
        }
        // Processar último campo
        const trimmed = current.trim();
        result.push(trimmed.startsWith('"') && trimmed.endsWith('"') 
          ? trimmed.slice(1, -1) 
          : trimmed);
        return result;
      };

      // Normalizar APENAS headers (não o conteúdo!) removendo acentos para mapeamento
      // CRÍTICO: Esta normalização é APENAS para comparar nomes de colunas, NÃO para dados
      const normalizeHeader = (header) => {
        return header
          .toLowerCase()
          .trim()
          .replace(/"/g, '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/\s+/g, '_');
      };
      
      const rawHeaders = parseCSVLine(lines[0]);
      const headers = rawHeaders.map(normalizeHeader);
      
      // Log para debug - mostrar mapeamento detectado
      console.log('📋 Headers detectados:', headers);
      
      // Criar mapa de índices com validação estrita de nomes
      const getHeaderIndex = (possibleNames) => {
        for (const name of possibleNames) {
          const idx = headers.findIndex(h => h === normalizeHeader(name));
          if (idx !== -1) return idx;
        }
        return -1;
      };
      
      const codigoIdx = getHeaderIndex(['codigo', 'código', 'code']);
      const nomeIdx = getHeaderIndex(['nome', 'name', 'produto', 'servico', 'serviço']);
      const categoriaIdx = getHeaderIndex(['categoria', 'category', 'tipo']);
      const unidadeIdx = getHeaderIndex(['unidade', 'unit', 'tipo_unidade']);
      const valorIdx = getHeaderIndex(['valor', 'preco', 'preço', 'price']);
      const custoIdx = getHeaderIndex(['custo', 'cost', 'preco_custo', 'preço_custo']);
      const controlaEstoqueIdx = getHeaderIndex(['controla_estoque', 'estoque', 'controla estoque']);
      const estoqueAtualIdx = getHeaderIndex(['estoque_atual', 'quantidade', 'qtd', 'qty']);
      const estoqueMinimoIdx = getHeaderIndex(['estoque_minimo', 'minimo', 'mínimo', 'min']);
      const localizacaoIdx = getHeaderIndex(['localizacao_estoque', 'localizacao', 'localização', 'posicao', 'posição']);
      const fornecedorIdx = getHeaderIndex(['fornecedor', 'fornecedor_principal', 'supplier']);
      const codigoFornecedorIdx = getHeaderIndex(['codigo_fornecedor', 'código_fornecedor', 'cod_fornecedor']);
      const descricaoIdx = getHeaderIndex(['descricao', 'descrição', 'description', 'obs', 'observacao', 'observação']);
      const vantagensIdx = getHeaderIndex(['vantagens', 'beneficios', 'benefícios', 'vantagens_de_fazer', 'vantagens_fazer']);
      const desvantagensIdx = getHeaderIndex(['desvantagens', 'riscos', 'desvantagens_nao_fazer', 'desvantagens_de_nao_fazer']);
      const usarFaixaIdx = getHeaderIndex(['usar_faixa_preco', 'usar_faixa', 'faixa_preco', 'faixa']);
      const valorMinIdx = getHeaderIndex(['valor_minimo', 'valor_min', 'preco_minimo', 'preço_minimo', 'minimo']);
      const valorMaxIdx = getHeaderIndex(['valor_maximo', 'valor_max', 'preco_maximo', 'preço_maximo', 'maximo']);

      // Validação de colunas obrigatórias
      const temFaixaCols = valorMinIdx !== -1 && valorMaxIdx !== -1;
      if (codigoIdx === -1 || nomeIdx === -1 || (valorIdx === -1 && !temFaixaCols)) {
        toast.error('❌ Arquivo inválido: colunas obrigatórias "codigo", "nome" e "valor" (ou "valor_minimo"/"valor_maximo") não encontradas');
        console.error('Headers esperados:', ['codigo', 'nome', 'valor']);
        console.error('Headers encontrados:', rawHeaders);
        return null;
      }
      
      // Log do mapeamento final
      console.log('🗺️ Mapeamento de colunas:', {
        codigo: rawHeaders[codigoIdx],
        nome: rawHeaders[nomeIdx],
        categoria: categoriaIdx !== -1 ? rawHeaders[categoriaIdx] : 'N/A',
        valor: rawHeaders[valorIdx],
        descricao: descricaoIdx !== -1 ? rawHeaders[descricaoIdx] : 'N/A',
        vantagens: vantagensIdx !== -1 ? rawHeaders[vantagensIdx] : 'N/A',
        desvantagens: desvantagensIdx !== -1 ? rawHeaders[desvantagensIdx] : 'N/A'
      });

      // Parse e validação de produtos
      const produtosValidos = [];
      const produtosComAviso = [];
      const errosCriticos = [];
      const codigosNaPlanilha = new Set();
      let autoCodeCounter = 1;
      
      // Mapear produtos existentes por código para UPSERT
      const produtosExistentesMap = new Map(produtos.map(p => [p.codigo, p]));
      
      for (let i = 1; i < lines.length; i++) {
        const lineNumber = i + 1;
        try {
          const values = parseCSVLine(lines[i]);
          let codigo = values[codigoIdx]?.trim();
          const nome = values[nomeIdx]?.trim();
          const valorStr = values[valorIdx]?.trim();
          
          // Validações CRÍTICAS (impedem importação)
          let avisos = [];
          
          // Se não tem código, gerar automaticamente
          if (!codigo) {
            codigo = `AUTO_${String(autoCodeCounter++).padStart(4, '0')}`;
            avisos.push('Código gerado automaticamente');
          }
          
          if (codigosNaPlanilha.has(codigo)) {
            errosCriticos.push({ 
              linha: lineNumber, 
              codigo, 
              nome: nome || '-',
              erro: 'Código duplicado na planilha',
              motivo: `O código "${codigo}" aparece mais de uma vez no arquivo`
            });
            continue;
          }
          codigosNaPlanilha.add(codigo);
          
          if (!nome) {
            errosCriticos.push({ 
              linha: lineNumber, 
              codigo, 
              nome: '-',
              erro: 'Nome obrigatório faltando',
              motivo: 'Todo produto precisa de um nome descritivo'
            });
            continue;
          }
          
          // Validar tamanho do nome (aviso se muito longo)
          if (nome.length > 150) {
            avisos.push(`Nome muito longo (${nome.length} caracteres), será truncado para 150`);
          }

          // Validar vantagens e desvantagens (limite 500 caracteres)
          let vantagens = (vantagensIdx !== -1 ? values[vantagensIdx] : '') || '';
          let desvantagens = (desvantagensIdx !== -1 ? values[desvantagensIdx] : '') || '';
          
          vantagens = vantagens.trim();
          desvantagens = desvantagens.trim();

          if (vantagens.length > 500) {
            errosCriticos.push({ 
              linha: lineNumber, 
              codigo, 
              nome,
              erro: `Vantagens muito longas (${vantagens.length} caracteres)`,
              motivo: 'O campo "vantagens" deve ter no máximo 500 caracteres'
            });
            continue;
          }

          if (desvantagens.length > 500) {
            errosCriticos.push({ 
              linha: lineNumber, 
              codigo, 
              nome,
              erro: `Desvantagens muito longas (${desvantagens.length} caracteres)`,
              motivo: 'O campo "desvantagens" deve ter no máximo 500 caracteres'
            });
            continue;
          }
          
          const usarFaixaRaw = (usarFaixaIdx !== -1 ? (values[usarFaixaIdx] || '') : '').trim().toLowerCase();
          const usarFaixa = ['sim', 'yes', 'true', '1', 'x'].includes(usarFaixaRaw);
          const valorMinParse = valorMinIdx !== -1 ? parseFloat((values[valorMinIdx] || '').toString().replace(',', '.')) : NaN;
          const valorMaxParse = valorMaxIdx !== -1 ? parseFloat((values[valorMaxIdx] || '').toString().replace(',', '.')) : NaN;

          let valor;
          let valorMinimoFinal = null;
          let valorMaximoFinal = null;
          if (usarFaixa) {
            if (!valorMinParse || valorMinParse <= 0 || !valorMaxParse || valorMaxParse <= 0) {
              errosCriticos.push({
                linha: lineNumber,
                codigo,
                nome,
                erro: 'Faixa de preço incompleta',
                motivo: 'Quando usar_faixa_preco=sim, informe valor_minimo e valor_maximo maiores que zero'
              });
              continue;
            }
            if (valorMinParse > valorMaxParse) {
              errosCriticos.push({
                linha: lineNumber,
                codigo,
                nome,
                erro: 'Faixa de preço inválida',
                motivo: 'valor_minimo não pode ser maior que valor_maximo'
              });
              continue;
            }
            valor = valorMinParse;
            valorMinimoFinal = valorMinParse;
            valorMaximoFinal = valorMaxParse;
          } else {
            valor = parseFloat(valorStr?.replace(',', '.'));
            if (!valor || valor <= 0) {
              errosCriticos.push({
                linha: lineNumber,
                codigo,
                nome,
                erro: `Valor inválido: "${valorStr}"`,
                motivo: 'O valor deve ser um número maior que zero (ex: 150.00 ou 89,90)'
              });
              continue;
            }
          }
          
          // Validações COM AVISO (permite importação)
          const categoria = (values[categoriaIdx]?.trim() || 'outros');
          const categoriaFinal = categoria;
          
          if (!values[descricaoIdx]?.trim()) {
            avisos.push('Sem descrição');
          }
          
          const unidadeRaw = (unidadeIdx !== -1 ? values[unidadeIdx] : '').trim().toLowerCase();
          const unidadesValidas = ['unidade', 'par', 'jogo', 'kit'];
          const unidadeFinal = unidadesValidas.includes(unidadeRaw) ? unidadeRaw : 'unidade';
          if (unidadeRaw && !unidadesValidas.includes(unidadeRaw)) {
            avisos.push(`Unidade "${unidadeRaw}" inválida, usada "unidade"`);
          }

          const custoRaw = (custoIdx !== -1 ? values[custoIdx] : '').trim();
          const custo = custoRaw ? parseFloat(custoRaw.replace(',', '.')) || 0 : 0;

          const controlaEstoqueRaw = (controlaEstoqueIdx !== -1 ? values[controlaEstoqueIdx] : '').trim().toLowerCase();
          const controlaEstoque = ['sim', 'yes', 'true', '1'].includes(controlaEstoqueRaw);
          const estoqueAtual = estoqueAtualIdx !== -1 ? parseFloat(values[estoqueAtualIdx]) || 0 : 0;
          const estoqueMinimo = estoqueMinimoIdx !== -1 ? parseFloat(values[estoqueMinimoIdx]) || 0 : 0;
          const localizacao = (localizacaoIdx !== -1 ? values[localizacaoIdx] : '').trim();
          const fornecedorNome = (fornecedorIdx !== -1 ? values[fornecedorIdx] : '').trim();
          const codigoFornecedor = (codigoFornecedorIdx !== -1 ? values[codigoFornecedorIdx] : '').trim();

          // Montar array de fornecedores se houver dados
          const fornecedoresArr = [];
          if (fornecedorNome || codigoFornecedor) {
            fornecedoresArr.push({
              fornecedor_nome: fornecedorNome,
              codigo_fornecedor: codigoFornecedor,
              principal: true
            });
          }

          const produto = {
            codigo,
            nome: nome.substring(0, 150),
            categoria: categoriaFinal,
            unidade: unidadeFinal,
            valor,
            usar_faixa_preco: usarFaixa,
            valor_minimo: valorMinimoFinal,
            valor_maximo: valorMaximoFinal,
            custo,
            controla_estoque: controlaEstoque,
            estoque_atual: estoqueAtual,
            estoque_minimo: estoqueMinimo,
            localizacao_estoque: localizacao,
            fornecedores: fornecedoresArr,
            descricao: (values[descricaoIdx] || '').trim(),
            vantagens: vantagens.substring(0, 500),
            desvantagens: desvantagens.substring(0, 500),
            ativo: true
          };
          
          if (avisos.length > 0) {
            produtosComAviso.push({
              ...produto,
              _avisos: avisos,
              _linha: lineNumber
            });
          } else {
            produtosValidos.push(produto);
          }
        } catch (err) {
          console.error(`❌ Erro na linha ${lineNumber}:`, err);
          errosCriticos.push({ 
            linha: lineNumber, 
            codigo: '-', 
            nome: '-',
            erro: 'Erro ao processar linha',
            motivo: err.message || 'Formato de dados inválido ou corrompido'
          });
        }
      }

      const totalValidos = produtosValidos.length + produtosComAviso.length;
      
      console.log('📊 Resultado da validação:', {
        validos: produtosValidos.length,
        comAvisos: produtosComAviso.length,
        erros: errosCriticos.length,
        total: totalValidos
      });
      
      if (totalValidos === 0) {
        const msgErro = errosCriticos.length > 0 
          ? `Nenhum produto válido. ${errosCriticos.length} erro(s) encontrado(s). Veja os detalhes.`
          : 'Nenhum produto válido encontrado no arquivo';
        toast.error(msgErro);
        
        // Retornar com erros para mostrar no modal
        if (errosCriticos.length > 0) {
          return {
            validos: 0,
            comAvisos: 0,
            novos: 0,
            atualizacoes: 0,
            erros: errosCriticos.length,
            errorDetails: errosCriticos,
            avisoDetails: [],
            data: { novos: [], atualizacoes: [], novosComAviso: [], atualizacoesComAviso: [] }
          };
        }
        return null;
      }

      if (totalValidos > 2000) {
        toast.error(`Limite de 2000 produtos por importação. Arquivo contém ${totalValidos} produtos.`);
        return null;
      }

      // Detectar novos vs atualizações (UPSERT)
      const novos = [];
      const atualizacoes = [];
      const novosComAviso = [];
      const atualizacoesComAviso = [];
      
      // Produtos 100% válidos
      for (const prod of produtosValidos) {
        if (produtosExistentesMap.has(prod.codigo)) {
          const existente = produtosExistentesMap.get(prod.codigo);
          atualizacoes.push({ id: existente.id, data: prod, produtoExistente: existente });
        } else {
          novos.push(prod);
        }
      }
      
      // Produtos com avisos
      for (const prod of produtosComAviso) {
        const { _avisos, _linha, ...produtoLimpo } = prod;
        if (produtosExistentesMap.has(produtoLimpo.codigo)) {
          const existente = produtosExistentesMap.get(produtoLimpo.codigo);
          atualizacoesComAviso.push({ id: existente.id, data: produtoLimpo, avisos: _avisos, linha: _linha, produtoExistente: existente });
        } else {
          novosComAviso.push({ ...produtoLimpo, _avisos, _linha });
        }
      }

      return {
        validos: produtosValidos.length,
        comAvisos: produtosComAviso.length,
        novos: novos.length,
        atualizacoes: atualizacoes.length,
        erros: errosCriticos.length,
        errorDetails: errosCriticos,
        avisoDetails: produtosComAviso.map(p => ({
          linha: p._linha,
          codigo: p.codigo,
          nome: p.nome,
          avisos: p._avisos
        })),
        data: { novos, atualizacoes, novosComAviso, atualizacoesComAviso },
        // Adicionar informação do mapeamento de colunas para exibir na validação
        columnMapping: {
          codigo: codigoIdx !== -1 ? rawHeaders[codigoIdx] : null,
          nome: nomeIdx !== -1 ? rawHeaders[nomeIdx] : null,
          categoria: categoriaIdx !== -1 ? rawHeaders[categoriaIdx] : null,
          valor: valorIdx !== -1 ? rawHeaders[valorIdx] : null,
          usar_faixa_preco: usarFaixaIdx !== -1 ? rawHeaders[usarFaixaIdx] : null,
          valor_minimo: valorMinIdx !== -1 ? rawHeaders[valorMinIdx] : null,
          valor_maximo: valorMaxIdx !== -1 ? rawHeaders[valorMaxIdx] : null,
          descricao: descricaoIdx !== -1 ? rawHeaders[descricaoIdx] : null,
          vantagens: vantagensIdx !== -1 ? rawHeaders[vantagensIdx] : null,
          desvantagens: desvantagensIdx !== -1 ? rawHeaders[desvantagensIdx] : null
        }
      };

    } catch (error) {
      console.error('❌ Erro crítico na validação:', error);
      
      let errorMsg = '❌ Erro ao processar arquivo: ';
      if (error.message?.includes('Excel')) {
        errorMsg += 'Arquivo Excel inválido ou corrompido. Tente salvar como CSV.';
      } else if (error.message === 'ENCODING_ERROR') {
        errorMsg += 'Caracteres corrompidos detectados. Salve como UTF-8.';
      } else {
        errorMsg += error.message || 'Formato inválido. Verifique o arquivo.';
      }
      
      toast.error(errorMsg, { duration: 5000 });
      
      // Mostrar erro técnico no console para debug
      console.error('Detalhes do erro:', {
        nome_arquivo: file?.name,
        tamanho: file?.size,
        tipo: file?.type,
        erro_completo: error
      });
      
      return null;
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    console.log('📁 Arquivo selecionado:', file.name, `(${(file.size / 1024).toFixed(2)} KB)`);
    
    try {
      // PRÉ-VALIDAÇÃO
      const validation = await validateAndPrepareImport(file);
      
      if (!validation) {
        e.target.value = '';
        return;
      }

      console.log('✅ Validação concluída, abrindo modal de confirmação');
      
      // Mostrar modal de confirmação
      setPreValidation(validation);
      setPendingImport(validation.data);
      setShowValidationModal(true);
      setShowAvisos(false);
    } catch (error) {
      console.error('❌ Erro no handleFileUpload:', error);
      toast.error('Erro inesperado ao processar arquivo. Veja o console.');
    }
    
    e.target.value = '';
  };

  const executeImport = async (incluirAvisos = false) => {
    if (!pendingImport) return;

    setShowValidationModal(false);
    setIsImporting(true);
    setImportProgress(0);
    
    let novos = [...pendingImport.novos];
    let atualizacoes = [...pendingImport.atualizacoes];
    
    if (incluirAvisos) {
      novos = [...novos, ...pendingImport.novosComAviso.map(p => {
        const { _avisos, _linha, ...prod } = p;
        return prod;
      })];
      atualizacoes = [...atualizacoes, ...pendingImport.atualizacoesComAviso];
    }
    
    setImportStats({
      total: novos.length + atualizacoes.length,
      processed: 0,
      success: 0,
      updated: 0,
      errors: preValidation.erros,
      errorDetails: preValidation.errorDetails
    });

    try {
      const total = novos.length + atualizacoes.length;
      
      const batchSize = 50;
      let processados = 0;
      let sucessos = 0;
      let atualizados = 0;
      const errosImportacao = [...preValidation.errorDetails];

      // Processar novos produtos em lotes
      for (let i = 0; i < novos.length; i += batchSize) {
        const batch = novos.slice(i, i + batchSize).map(p => ({ ...p, unidade_id: unidadeAtual?.id || null }));
        try {
          const resultado = await bulkCreateMutation.mutateAsync(batch);
          sucessos += batch.length;
          console.log(`✅ Lote ${Math.floor(i/batchSize) + 1} criado: ${batch.length} produtos`);
        } catch (err) {
          console.error(`❌ Erro no lote ${Math.floor(i/batchSize) + 1}:`, err);
          for (const item of batch) {
            errosImportacao.push({ 
              linha: '-',
              codigo: item.codigo,
              nome: item.nome,
              erro: `Erro ao criar: ${err.message || 'Erro desconhecido'}`
            });
          }
        }
        processados += batch.length;
        
        setImportStats(prev => ({
          ...prev,
          processed: processados,
          success: sucessos,
          errors: errosImportacao.length,
          errorDetails: errosImportacao
        }));
        setImportProgress((processados / total) * 100);
      }

      // Processar atualizações individualmente
      for (const { id, data } of atualizacoes) {
        try {
          await updateMutation.mutateAsync({ id, data });
          atualizados++;
          console.log(`🔄 Atualizado: ${data.codigo} - ${data.nome}`);
        } catch (err) {
          console.error(`❌ Erro ao atualizar ${data.codigo}:`, err);
          errosImportacao.push({ 
            linha: '-',
            codigo: data.codigo,
            nome: data.nome,
            erro: `Erro ao atualizar: ${err.message || 'Erro desconhecido'}`
          });
        }
        processados++;
        
        setImportStats(prev => ({
          ...prev,
          processed: processados,
          updated: atualizados,
          errors: errosImportacao.length,
          errorDetails: errosImportacao
        }));
        setImportProgress((processados / total) * 100);
      }

      // Finalizar
      await queryClient.invalidateQueries(['produtos']);
      
      setTimeout(() => {
        const msg = sucessos + atualizados > 0 
          ? `✅ Importação concluída! ${sucessos} criados, ${atualizados} atualizados${errosImportacao.length > 0 ? `, ${errosImportacao.length} com erro` : ''}`
          : '❌ Nenhum produto foi importado';
        
        if (sucessos + atualizados > 0) {
          toast.success(msg, { duration: 5000 });
        } else {
          toast.error(msg);
        }

        // Log resumo no console para debug
        console.log('📊 Resumo da Importação:', {
          novos_criados: sucessos,
          produtos_atualizados: atualizados,
          erros: errosImportacao.length,
          total_processado: sucessos + atualizados + errosImportacao.length
        });
        
        if (errosImportacao.length === 0) {
          setIsImporting(false);
          setImportProgress(0);
        }
      }, 500);

    } catch (error) {
      toast.error('Erro crítico durante importação');
      setIsImporting(false);
    }
    
    setPendingImport(null);
    setPreValidation(null);
  };

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const headers = ['codigo', 'nome', 'categoria', 'unidade', 'valor', 'usar_faixa_preco', 'valor_minimo', 'valor_maximo', 'custo', 'controla_estoque', 'estoque_atual', 'estoque_minimo', 'localizacao_estoque', 'fornecedor', 'codigo_fornecedor', 'descricao', 'vantagens', 'desvantagens'];
    const rows = [
      ['P001', 'Troca de motor de vidro elétrico', 'eletrica', 'unidade', 150.00, 'nao', '', '', 80.00, 'sim', 5, 2, 'Prateleira A3', 'Auto Peças Silva', 'MVE-2024', 'Serviço completo de substituição', 'Restaura o funcionamento completo do vidro', 'Vidro pode travar aberto ou fechado'],
      ['P002', 'Regulagem de fechadura', 'portas', 'unidade', 89.90, 'nao', '', '', 0, 'não', 0, 0, '', '', '', 'Ajuste e lubrificação', 'Melhora o fechamento da porta', 'Porta pode não fechar corretamente'],
      ['P003', 'Kit película solar completo', 'estetica', 'kit', 350.00, 'nao', '', '', 120.00, 'sim', 10, 3, 'Gaveta 5', 'Películas Center', 'KIT-SOLAR-PRO', 'Proteção UV e privacidade', 'Reduz calor e protege o interior', 'Exposição prolongada danifica bancos e painel'],
      ['P004', 'Par de maçanetas externas', 'portas', 'par', 120.00, 'nao', '', '', 60.00, 'sim', 8, 2, 'Estante B2', 'Importados BR', 'MAC-EXT-2024', 'Reposição de peças originais', 'Melhora estética e funcionalidade', 'Maçaneta quebrada impede abertura da porta'],
      ['P005', 'Reparo de motor de porta (conforme dificuldade)', 'portas', 'unidade', 80.00, 'sim', 80.00, 250.00, 0, 'não', 0, 0, '', '', '', 'Reparo interno do motor/maçaneta', 'Restaura o funcionamento da porta', 'Porta pode parar de abrir/fechar'],
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    // Largura das colunas
    ws['!cols'] = headers.map((h, i) => ({ wch: [8, 40, 12, 10, 8, 14, 12, 12, 8, 16, 14, 15, 20, 25, 20, 35, 50, 50][i] || 20 }));
    XLSX.utils.book_append_sheet(wb, ws, 'Produtos');
    // Aba de instruções
    const wsInfo = XLSX.utils.aoa_to_sheet([
      ['INSTRUÇÕES DE PREENCHIMENTO'],
      [],
      ['Campo', 'Obrigatório', 'Valores Válidos', 'Exemplo'],
      ['codigo', 'Sim', 'Texto livre (único)', 'P001'],
      ['nome', 'Sim', 'Texto livre', 'Motor de vidro elétrico'],
      ['categoria', 'Sim', 'eletrica | portas | acessorios | estetica | seguranca | vidros | limpeza | outros', 'eletrica'],
      ['unidade', 'Não', 'unidade | par | jogo | kit', 'unidade'],
      ['valor', 'Sim (se não usar faixa)', 'Número (preço de venda fixo)', '150.00'],
      ['usar_faixa_preco', 'Não', 'sim | não (default não). Quando sim, usa valor_minimo e valor_maximo', 'sim'],
      ['valor_minimo', 'Sim se usar_faixa_preco=sim', 'Número (menor preço da faixa)', '80.00'],
      ['valor_maximo', 'Sim se usar_faixa_preco=sim', 'Número (maior preço da faixa)', '250.00'],
      ['custo', 'Não', 'Número (custo de compra)', '80.00'],
      ['controla_estoque', 'Não', 'sim | não', 'sim'],
      ['estoque_atual', 'Não', 'Número inteiro', '5'],
      ['estoque_minimo', 'Não', 'Número inteiro', '2'],
      ['localizacao_estoque', 'Não', 'Texto livre', 'Prateleira A3'],
      ['fornecedor', 'Não', 'Nome do fornecedor', 'Auto Peças Silva'],
      ['codigo_fornecedor', 'Não', 'Código no catálogo do fornecedor', 'MVE-2024'],
      ['descricao', 'Não', 'Texto livre', 'Serviço completo'],
      ['vantagens', 'Não', 'Texto livre (máx 500 chars)', 'Melhora a segurança'],
      ['desvantagens', 'Não', 'Texto livre (máx 500 chars)', 'Risco de...'],
    ]);
    wsInfo['!cols'] = [{ wch: 20 }, { wch: 12 }, { wch: 60 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, wsInfo, 'Instruções');
    XLSX.writeFile(wb, 'modelo_produtos.xlsx');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-orange-50/30">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Produtos e Serviços</h1>
              <p className="text-slate-500">
                {produtos.length} cadastrados
                {selectedIds.length > 0 && ` • ${selectedIds.length} selecionado(s)`}
                {(() => {
                  const comEstoque = produtos.filter(p => p.controla_estoque);
                  const estoqueBaixo = comEstoque.filter(p => (p.estoque_atual || 0) <= (p.estoque_minimo || 0) && (p.estoque_minimo || 0) > 0);
                  const semEstoque = comEstoque.filter(p => (p.estoque_atual || 0) <= 0);
                  if (semEstoque.length > 0) return <span className="ml-2 text-xs text-red-600 font-semibold">⚠ {semEstoque.length} sem estoque</span>;
                  if (estoqueBaixo.length > 0) return <span className="ml-2 text-xs text-orange-600 font-semibold">⚠ {estoqueBaixo.length} estoque baixo</span>;
                  return null;
                })()}
              </p>
            </div>
            <div className="flex gap-2">{selectedIds.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => setShowCategoriaModal(true)}
                  className="border-orange-300 text-orange-700 hover:bg-orange-50"
                >
                  <Tags className="w-4 h-4 mr-2" />
                  Categoria ({selectedIds.length})
                </Button>
              )}
              {selectedIds.length > 0 && (
                <Button
                  variant="destructive"
                  onClick={() => setShowDeleteMultiple(true)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Excluir ({selectedIds.length})
                </Button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx"
                onChange={handleFileUpload}
                className="hidden"
                disabled={isImporting}
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
              >
                {isImporting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4 mr-2" />
                )}
                Importar
              </Button>
              <Button
                variant="outline"
                onClick={downloadTemplate}
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Modelo
              </Button>
              <Button 
                onClick={() => openModal()}
                className="bg-orange-500 hover:bg-orange-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                Novo
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-4xl mx-auto px-4 py-4">
        {/* Barra de pesquisa — sempre em cima, largura total */}
        <div className="relative mb-3">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-400" />
          <Input
            placeholder="Buscar produto ou serviço..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPagina(1); }}
            className="pl-14 h-14 text-base w-full"
          />
        </div>
        {/* Filtros secundários */}
        <div className="flex flex-wrap gap-3">
          {filteredProdutos.length > 0 && (
            <label className="flex items-center gap-2 px-3 h-10 border rounded-lg bg-white cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={selectedIds.length === filteredProdutos.length}
                onChange={toggleSelectAll}
                className="w-4 h-4"
              />
              <span className="text-sm font-medium">Selecionar todos</span>
            </label>
          )}
          <Select value={categoriaFilter} onValueChange={(v) => { setCategoriaFilter(v); setPagina(1); }}>
            <SelectTrigger className="w-40 h-10">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas categorias</SelectItem>
              {categoriasFiltro.map(cat => (
                <SelectItem key={cat} value={cat}>{categoriaLabel(cat)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={ordenacao} onValueChange={setOrdenacao}>
            <SelectTrigger className="w-48 h-10">
              <SelectValue placeholder="Ordenar por" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nome_asc">Nome A→Z</SelectItem>
              <SelectItem value="nome_desc">Nome Z→A</SelectItem>
              <SelectItem value="data_desc">Última alteração (mais recente)</SelectItem>
              <SelectItem value="data_asc">Última alteração (mais antiga)</SelectItem>
            </SelectContent>
          </Select>
          {listasPrecos.length > 0 && (
            <Select value={listaPrecoId} onValueChange={setListaPrecoId}>
              <SelectTrigger className="w-48 h-10 border-orange-300 text-orange-700">
                <SelectValue placeholder="Lista de preços" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="padrao">💰 Preço padrão</SelectItem>
                {listasPrecos.filter(l => l.ativa !== false).map(l => (
                  <SelectItem key={l.id} value={l.id}>🏷️ {l.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {listaAtiva && (
          <div className="mt-2 px-1 flex items-center gap-2 text-sm text-orange-700 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
            <span>🏷️</span>
            <span>Lista ativa: <strong>{listaAtiva.nome}</strong></span>
            {listaAtiva.tipo === 'geral' && listaAtiva.ajuste_valor !== 0 && (
              <span className="text-xs text-slate-500">
                ({listaAtiva.ajuste_valor > 0 ? '+' : ''}{listaAtiva.ajuste_valor}{listaAtiva.ajuste_tipo === 'percentual' ? '%' : ' R$'})
              </span>
            )}
            <button onClick={() => setListaPrecoId('padrao')} className="ml-auto text-xs underline text-slate-500 hover:text-red-500">Remover</button>
          </div>
        )}
      </div>

      {/* Import Progress */}
      {isImporting && (
        <div className="max-w-4xl mx-auto px-4 py-4">
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-orange-900">
                  Importação em andamento...
                </span>
                <span className="text-lg font-bold text-orange-700">
                  {Math.round(importProgress)}%
                </span>
              </div>
              
              <div className="w-full bg-orange-200 rounded-full h-4 overflow-hidden">
                <div 
                  className="bg-orange-500 h-full transition-all duration-300 rounded-full flex items-center justify-end pr-2"
                  style={{ width: `${importProgress}%` }}
                >
                  {importProgress > 10 && (
                    <span className="text-xs font-semibold text-white">
                      {Math.round(importProgress)}%
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-orange-800 font-medium">
                  Importando item {importStats.processed} de {importStats.total}
                </span>
                <span className="text-orange-700">
                  {importStats.total > 0 && Math.max(1, Math.round((importStats.total - importStats.processed) / 10))} seg restantes
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="bg-green-100 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-green-700">{importStats.success}</div>
                  <div className="text-xs text-green-600">Criados</div>
                </div>
                <div className="bg-blue-100 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-blue-700">{importStats.updated}</div>
                  <div className="text-xs text-blue-600">Atualizados</div>
                </div>
                <div className="bg-red-100 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-red-700">{importStats.errors}</div>
                  <div className="text-xs text-red-600">Erros</div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 pt-2 border-t border-orange-300">
                <Loader2 className="w-4 h-4 animate-spin text-orange-700" />
                <p className="text-sm text-orange-800 font-medium">
                  Não saia desta página durante a importação
                </p>
              </div>

              {importStats.errorDetails.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-red-700 font-semibold hover:text-red-800">
                    Ver detalhes dos erros ({importStats.errorDetails.length})
                  </summary>
                  <div className="mt-2 max-h-32 overflow-y-auto bg-white rounded p-2 space-y-1">
                    {importStats.errorDetails.slice(0, 10).map((err, idx) => (
                      <div key={idx} className="text-xs text-red-600">
                        <strong>Linha {err.linha}:</strong> {err.erro}
                      </div>
                    ))}
                    {importStats.errorDetails.length > 10 && (
                      <div className="text-xs text-red-500 italic">
                        ... e mais {importStats.errorDetails.length - 10} erro(s)
                      </div>
                    )}
                  </div>
                </details>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* List */}
      <div className="max-w-4xl mx-auto px-4 pb-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        ) : filteredProdutos.length === 0 ? (
          <Card className="py-12">
            <CardContent className="text-center">
              <Package className="w-12 h-12 mx-auto mb-4 text-slate-300" />
              <p className="text-slate-500 mb-4">Nenhum produto encontrado</p>
              <Button onClick={() => openModal()} className="bg-orange-500 hover:bg-orange-600">
                <Plus className="w-4 h-4 mr-2" />
                Adicionar Primeiro Produto
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
          <div className="grid gap-3">
            {produtosPaginados.map((produto, index) => (
              <motion.div
                key={produto.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
              >
                <Card className="hover:shadow-md transition-all">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(produto.id)}
                          onChange={() => toggleSelect(produto.id)}
                          className="w-4 h-4 cursor-pointer"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <button
                          type="button"
                          onClick={() => produto.fotos?.length && setFotoViewer({ fotos: produto.fotos, index: 0 })}
                          className="w-12 h-12 bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center shrink-0"
                        >
                          {produto.fotos?.length > 0 ? (
                            <img src={produto.fotos[0].url} alt={produto.nome} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-6 h-6 text-slate-600" />
                          )}
                        </button>
                        <div>
                         <div className="flex items-center gap-2 mb-1">
                           <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                             {produto.codigo || 'S/C'}
                           </span>
                           <h3 className="font-semibold text-slate-800">{produto.nome}</h3>
                         </div>
                         <div className="flex items-center gap-2 flex-wrap">
                          <Badge className={getCategoriaColor(produto.categoria)}>
                            {categoriaLabel(produto.categoria)}
                          </Badge>
                          {produto.tipo_item === 'mao_de_obra' && (
                            <Badge className="bg-purple-100 text-purple-800 text-xs">Mão de obra</Badge>
                          )}
                          {produto.unidade && produto.unidade !== 'unidade' && (
                            <Badge variant="outline" className="text-xs">{produto.unidade}</Badge>
                          )}
                          {produto.controla_estoque && (
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              (produto.estoque_atual || 0) <= 0 ? 'bg-red-100 text-red-700' :
                              (produto.estoque_atual || 0) <= (produto.estoque_minimo || 0) ? 'bg-orange-100 text-orange-700' :
                              'bg-green-100 text-green-700'
                            }`}>
                              Estoque: {produto.estoque_atual || 0}
                            </span>
                          )}
                          <SeloCompatibilidade produto={produto} termo={search} />
                         </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          {produto.usar_faixa_preco ? (
                            <p className="font-bold text-green-600 text-lg">
                              R$ {(produto.valor_minimo || 0).toFixed(2)} – R$ {(produto.valor_maximo || 0).toFixed(2)}
                            </p>
                          ) : listaAtiva ? (
                            <>
                              <p className="font-bold text-orange-600 text-lg">
                                R$ {getPrecoLista(produto).toFixed(2)}
                              </p>
                              {getPrecoLista(produto) !== produto.valor && (
                                <p className="text-xs text-slate-400 line-through">R$ {produto.valor?.toFixed(2)}</p>
                              )}
                            </>
                          ) : (
                            <p className="font-bold text-green-600 text-lg">
                              R$ {produto.valor?.toFixed(2)}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1">
                         <Button
                           variant="ghost"
                           size="icon"
                           onClick={() => openModal(produto)}
                           title="Editar"
                         >
                           <Edit className="w-4 h-4" />
                         </Button>
                         <Button
                           variant="ghost"
                           size="icon"
                           onClick={() => duplicarProduto(produto)}
                           className="text-blue-500 hover:text-blue-700"
                           title="Duplicar"
                           disabled={createMutation.isPending}
                         >
                           <Copy className="w-4 h-4" />
                         </Button>
                         <Button
                           variant="ghost"
                           size="icon"
                           onClick={() => setDeleteId(produto.id)}
                           className="text-red-500 hover:text-red-700"
                           title="Excluir"
                         >
                           <Trash2 className="w-4 h-4" />
                         </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
          <Paginacao
            paginaAtual={pagina}
            totalPaginas={totalPaginas}
            onMudar={(p) => { setPagina(p); window.scrollTo(0, 0); }}
            totalRegistros={filteredProdutos.length}
            porPagina={POR_PAGINA}
          />
          </>
        )}
      </div>

      {/* Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduto ? 'Editar Produto' : 'Novo Produto'}
            </DialogTitle>
          </DialogHeader>
          <FormularioProduto
            formData={formData}
            setFormData={setFormData}
            atualizarModelosDetectados={atualizarModelosDetectados}
          />
          <DialogFooter>
            <Button variant="outline" onClick={closeModal}>
              Cancelar
            </Button>
            <Button 
              onClick={handleSave}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="bg-orange-500 hover:bg-orange-600"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ModalCategoriaMassa
        open={showCategoriaModal}
        onOpenChange={setShowCategoriaModal}
        quantidade={selectedIds.length}
        categorias={categoriasFiltro.map(cat => ({ value: cat, label: categoriaLabel(cat) }))}
        salvando={categoriaMassaMutation.isPending}
        onConfirm={(categoria) => categoriaMassaMutation.mutate({ ids: selectedIds, categoria })}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deleteMutation.mutate(deleteId)}
              className="bg-red-500 hover:bg-red-600"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Multiple Confirmation */}
      <AlertDialog open={showDeleteMultiple} onOpenChange={setShowDeleteMultiple}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {selectedIds.length} produto(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Todos os produtos selecionados serão excluídos permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          
          {deleteMultipleMutation.isPending && (
            <div className="space-y-3 py-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">
                  Excluindo item {deleteStats.processed} de {deleteStats.total}
                </span>
                <span className="text-sm font-bold text-slate-900">{Math.round(deleteProgress)}%</span>
              </div>
              
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div 
                  className="bg-red-500 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${deleteProgress}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="bg-green-50 rounded p-2 text-center">
                  <div className="text-lg font-bold text-green-700">{deleteStats.success}</div>
                  <div className="text-xs text-green-600">Excluídos</div>
                </div>
                <div className="bg-red-50 rounded p-2 text-center">
                  <div className="text-lg font-bold text-red-700">{deleteStats.errors}</div>
                  <div className="text-xs text-red-600">Erros</div>
                </div>
              </div>

              <p className="text-xs text-slate-500 text-center">
                Por favor, aguarde. Não feche esta janela.
              </p>
            </div>
          )}

          {!deleteMultipleMutation.isPending && deleteStats.errorDetails.length > 0 && (
            <div className="border-t pt-4">
              <h4 className="text-sm font-semibold text-red-700 mb-2">
                ⚠️ Relatório de Erros ({deleteStats.errorDetails.length})
              </h4>
              <div className="max-h-40 overflow-y-auto bg-red-50 rounded p-3 space-y-1">
                {deleteStats.errorDetails.map((err, idx) => (
                  <div key={idx} className="text-xs">
                    <strong className="text-red-800">{err.codigo} - {err.nome}:</strong>
                    <span className="text-red-600 ml-1">{err.erro}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-600 mt-2">
                💡 Produtos podem estar vinculados a orçamentos existentes
              </p>
            </div>
          )}
          
          <AlertDialogFooter>
            <AlertDialogCancel 
              disabled={deleteMultipleMutation.isPending}
              onClick={() => {
                setDeleteProgress(0);
                setDeleteStats({ total: 0, processed: 0, success: 0, errors: 0, errorDetails: [] });
              }}
            >
              {deleteStats.errorDetails.length > 0 ? 'Fechar' : 'Cancelar'}
            </AlertDialogCancel>
            {deleteStats.errorDetails.length === 0 && (
              <AlertDialogAction 
                onClick={() => deleteMultipleMutation.mutate(selectedIds)}
                disabled={deleteMultipleMutation.isPending}
                className="bg-red-500 hover:bg-red-600"
              >
                {deleteMultipleMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  'Confirmar Exclusão'
                )}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Validation Modal */}
      <Dialog open={showValidationModal} onOpenChange={setShowValidationModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {preValidation?.erros === 0 ? '✅' : '⚠️'} Validação da Importação
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Column Mapping Preview */}
            {preValidation?.columnMapping && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                  🗺️ Mapeamento de Colunas Detectado
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  {Object.entries(preValidation.columnMapping).map(([campo, coluna]) => (
                    coluna && (
                      <div key={campo} className="bg-white rounded p-2 border border-blue-100">
                        <span className="font-mono text-xs text-blue-700">{coluna}</span>
                        <span className="text-slate-500 mx-2">→</span>
                        <span className="font-semibold text-slate-700">{campo}</span>
                      </div>
                    )
                  ))}
                </div>
                <p className="text-xs text-blue-700 mt-3">
                  ✓ Verifique se o mapeamento está correto antes de prosseguir
                </p>
              </div>
            )}
            
            {/* Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-green-50 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-green-700">{preValidation?.validos || 0}</div>
                <div className="text-xs text-green-600">100% válidos</div>
              </div>
              <div className="bg-amber-50 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-amber-700">{preValidation?.comAvisos || 0}</div>
                <div className="text-xs text-amber-600">Com avisos</div>
              </div>
              <div className="bg-blue-50 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-blue-700">
                  {(preValidation?.novos || 0) + (preValidation?.data?.novosComAviso?.length || 0)}
                </div>
                <div className="text-xs text-blue-600">🆕 Novos</div>
              </div>
              <div className="bg-purple-50 rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-purple-700">
                  {(preValidation?.atualizacoes || 0) + (preValidation?.data?.atualizacoesComAviso?.length || 0)}
                </div>
                <div className="text-xs text-purple-600">🔄 Atualizar</div>
              </div>
            </div>

            {((preValidation?.atualizacoes || 0) + (preValidation?.data?.atualizacoesComAviso?.length || 0)) > 0 && (
              <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
                <p className="text-sm text-purple-800 font-semibold">
                  🔄 {(preValidation?.atualizacoes || 0) + (preValidation?.data?.atualizacoesComAviso?.length || 0)} produto(s) já existem e serão atualizados com as novas informações
                </p>
                <p className="text-xs text-purple-600 mt-1">
                  Os produtos existentes serão localizados pelo código e terão seus dados substituídos pelos valores da planilha
                </p>
              </div>
            )}

            {preValidation?.erros > 0 && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-800 font-semibold">
                  ❌ {preValidation.erros} produto(s) com erros críticos NÃO serão importados
                </p>
              </div>
            )}

            {/* Warnings Details */}
            {preValidation?.comAvisos > 0 && (
              <div className="border border-amber-200 rounded-lg p-4 bg-amber-50">
                <button
                  onClick={() => setShowAvisos(!showAvisos)}
                  className="w-full flex items-center justify-between font-semibold text-amber-800 mb-2"
                >
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Produtos com Avisos ({preValidation.comAvisos})
                  </span>
                  <span className="text-xs">
                    {showAvisos ? '▼ Ocultar' : '▶ Ver detalhes'}
                  </span>
                </button>
                <p className="text-xs text-amber-700 mb-2">
                  Estes produtos podem ser importados, mas contêm dados incompletos ou ajustados automaticamente.
                </p>
                {showAvisos && (
                  <div className="max-h-64 overflow-y-auto space-y-2 mt-3">
                    {preValidation.avisoDetails?.slice(0, 20).map((item, idx) => (
                      <div key={idx} className="text-sm bg-white rounded p-2 border border-amber-100">
                        <div className="flex items-start gap-2 mb-1">
                          <span className="font-mono text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded">
                            Linha {item.linha}
                          </span>
                          <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                            {item.codigo}
                          </span>
                        </div>
                        <p className="text-slate-700 text-xs font-medium">{item.nome}</p>
                        <ul className="mt-1 space-y-0.5">
                          {item.avisos.map((aviso, i) => (
                            <li key={i} className="text-amber-600 text-xs">⚠️ {aviso}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    {preValidation.avisoDetails?.length > 20 && (
                      <p className="text-xs text-amber-600 text-center italic">
                        ... e mais {preValidation.avisoDetails.length - 20} produto(s)
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Error Details */}
            {preValidation?.erros > 0 && (
              <div className="border border-red-200 rounded-lg p-4 bg-red-50">
                <h4 className="font-semibold text-red-800 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Erros Críticos - Não Podem Ser Importados ({preValidation.erros})
                </h4>
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {preValidation.errorDetails.slice(0, 20).map((err, idx) => (
                    <div key={idx} className="text-sm bg-white rounded p-3 border border-red-100">
                      <div className="flex items-start gap-2 mb-1">
                        <span className="font-mono text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">
                          Linha {err.linha}
                        </span>
                        {err.codigo !== '-' && (
                          <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                            {err.codigo}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-700 text-xs font-medium mb-1">{err.nome}</p>
                      <p className="text-red-600 font-semibold text-xs">❌ {err.erro}</p>
                      <p className="text-red-500 text-xs mt-1">💡 {err.motivo}</p>
                    </div>
                  ))}
                  {preValidation.errorDetails.length > 20 && (
                    <p className="text-xs text-red-600 text-center italic mt-2">
                      ... e mais {preValidation.errorDetails.length - 20} erro(s)
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Confirmation Message */}
            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
              <p className="text-sm font-semibold text-slate-900 mb-2">
                📋 Resumo da Operação
              </p>
              <div className="space-y-1 text-sm text-slate-700">
                {preValidation?.erros === 0 && preValidation?.comAvisos === 0 ? (
                  <>
                    <p>✅ <strong>Todos os {preValidation?.validos} registros estão 100% válidos!</strong></p>
                    <p className="text-xs text-slate-500 mt-1">
                      {(preValidation?.novos || 0) > 0 && `🆕 ${preValidation.novos} novos produtos`}
                      {(preValidation?.novos || 0) > 0 && (preValidation?.atualizacoes || 0) > 0 && ' • '}
                      {(preValidation?.atualizacoes || 0) > 0 && `🔄 ${preValidation.atualizacoes} atualizações`}
                    </p>
                  </>
                ) : (
                  <>
                    {preValidation?.validos > 0 && (
                      <p>✅ {preValidation.validos} produto(s) 100% válidos</p>
                    )}
                    {preValidation?.comAvisos > 0 && (
                      <p>⚠️ {preValidation.comAvisos} produto(s) com avisos (podem ser importados)</p>
                    )}
                    {preValidation?.erros > 0 && (
                      <p>❌ {preValidation.erros} produto(s) com erros críticos (não serão importados)</p>
                    )}
                    <p className="text-xs text-slate-500 mt-2">
                      {(preValidation?.novos || 0) + (preValidation?.data?.novosComAviso?.length || 0) > 0 && 
                        `🆕 ${(preValidation?.novos || 0) + (preValidation?.data?.novosComAviso?.length || 0)} novos`}
                      {((preValidation?.novos || 0) + (preValidation?.data?.novosComAviso?.length || 0) > 0) && 
                       ((preValidation?.atualizacoes || 0) + (preValidation?.data?.atualizacoesComAviso?.length || 0) > 0) && ' • '}
                      {(preValidation?.atualizacoes || 0) + (preValidation?.data?.atualizacoesComAviso?.length || 0) > 0 && 
                        `🔄 ${(preValidation?.atualizacoes || 0) + (preValidation?.data?.atualizacoesComAviso?.length || 0)} atualizações`}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowValidationModal(false);
                setPendingImport(null);
                setPreValidation(null);
                setShowAvisos(false);
              }}
            >
              Cancelar
            </Button>
            
            {preValidation?.comAvisos > 0 && (
              <Button 
                onClick={() => executeImport(true)}
                className="bg-amber-500 hover:bg-amber-600"
                disabled={(preValidation?.validos + preValidation?.comAvisos) === 0}
              >
                Importar Tudo ({(preValidation?.validos || 0) + (preValidation?.comAvisos || 0)})
              </Button>
            )}
            
            <Button 
              onClick={() => executeImport(false)}
              className="bg-orange-500 hover:bg-orange-600"
              disabled={preValidation?.validos === 0}
            >
              {preValidation?.comAvisos > 0 
                ? `Importar Válidos (${preValidation.validos})` 
                : `✓ Confirmar Importação (${preValidation?.validos || 0})`
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {fotoViewer.fotos.length > 0 && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4" onClick={() => setFotoViewer({ fotos: [], index: 0 })}>
          <button className="absolute top-4 right-4 text-white text-3xl leading-none w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-full" onClick={(e) => { e.stopPropagation(); setFotoViewer({ fotos: [], index: 0 }); }}>×</button>
          {fotoViewer.fotos.length > 1 && (
            <>
              <button className="absolute left-4 text-white text-4xl w-12 h-12 flex items-center justify-center hover:bg-white/10 rounded-full" onClick={(e) => { e.stopPropagation(); setFotoViewer(v => ({ ...v, index: (v.index - 1 + v.fotos.length) % v.fotos.length })); }}>‹</button>
              <button className="absolute right-4 text-white text-4xl w-12 h-12 flex items-center justify-center hover:bg-white/10 rounded-full" onClick={(e) => { e.stopPropagation(); setFotoViewer(v => ({ ...v, index: (v.index + 1) % v.fotos.length })); }}>›</button>
            </>
          )}
          <img src={fotoViewer.fotos[fotoViewer.index].url} alt="Foto do produto" className="max-w-full max-h-full object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
          {fotoViewer.fotos.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white text-sm bg-black/40 px-3 py-1 rounded-full">{fotoViewer.index + 1} / {fotoViewer.fotos.length}</div>
          )}
        </div>
      )}
    </div>
  );
}