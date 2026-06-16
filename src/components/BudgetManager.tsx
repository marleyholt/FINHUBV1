/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { 
  collection, doc, setDoc, deleteDoc, updateDoc, writeBatch 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Transaction } from '../types';
import { 
  PieChart, Target, Calendar, ListPlus, Tag, Trash2, Edit2, 
  Plus, Download, Upload, Loader2, TrendingUp, TrendingDown,
  BarChart4, ArrowUpRight, ArrowDownRight, Sparkles, Check, X 
} from 'lucide-react';

interface BudgetManagerProps {
  key?: string;
  user: User;
  transactions: Transaction[];
  expenseCategories: string[];
  collectionName: 'plannedTransactions' | 'actualTransactions';
  title: string;
  subtitle: string;
  typeLabel: string;
  newLabel: string;
  mobileInputOnly?: boolean;
  pierreApiKey?: string;
}

// Helpers reutilizados do código original
const addMonthsToPeriod = (periodStr: string, monthsToAdd: number): string => {
  if (!periodStr) return '';
  const [year, month] = periodStr.split('-').map(Number);
  const date = new Date(year, month - 1 + monthsToAdd, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const formatPeriodLabel = (periodStr: string): string => {
  if (!periodStr) return '';
  const [year, month] = periodStr.split('-');
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${meses[parseInt(month) - 1]}/${year.substring(2)}`;
};

export default function BudgetManager({
  user,
  transactions,
  expenseCategories,
  collectionName,
  title,
  subtitle,
  typeLabel,
  newLabel,
  mobileInputOnly = false,
  pierreApiKey = ''
}: BudgetManagerProps) {
  const currentYearMonth = new Date().toISOString().slice(0, 7);
  
  const availablePeriods = useMemo(() => {
    if (transactions.length === 0) return [currentYearMonth];
    return Array.from(new Set(transactions.map(p => p.period))).sort();
  }, [transactions]);

  const [selectedPeriod, setSelectedPeriod] = useState(currentYearMonth);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const incomeCategories = ['Salário', 'Fonte diversa'];

  const defaultForm = {
    type: 'expense' as 'income' | 'expense',
    description: '',
    amount: '',
    category: expenseCategories[0] || 'Outros',
    isInstallment: false,
    installmentsCount: 2,
    isRecurring: false,
    recurringEndPeriod: ''
  };

  const [formData, setFormData] = useState(defaultForm);

  // --- ESTADOS DO ASSISTENTE PIERRE IA ---
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggested, setAiSuggested] = useState<{
    type: 'income' | 'expense';
    description: string;
    amount: number;
    category: string;
    period: string;
  } | null>(null);
  const [aiError, setAiError] = useState('');

  const handleAIAnalyze = async () => {
    const keyToUse = pierreApiKey || import.meta.env.VITE_PIERRE_API_KEY || '';
    if (!keyToUse) {
      setAiError('Configure sua chave de API do Pierre IA nas Configurações!');
      return;
    }

    if (!aiPrompt.trim()) {
      setAiError('Por favor, digite o que você comprou ou recebeu primeiro.');
      return;
    }

    setAiLoading(true);
    setAiError('');
    setAiSuggested(null);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${keyToUse}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `Você é o Pierre IA, assistente inteligente de gestão financeira integrado ao FinHub. Seu trabalho é ler anotações ou falas transcritas em português brasileiro sobre transações financeiras e devolvê-las estruturadas no formato JSON solicitado.

Você DEVE responder com um JSON estrito contendo obrigatoriamente os seguintes campos:
- "type": "expense" (para despesas, pagamentos, custos, almoços, contas de luz) ou "income" (para receitas, pix recebidos, ganhos, salários).
- "amount": número decimal contendo o valor total da transação.
- "category": sugestão de categoria de despesa ou receita (conforme aplicável) mais lógica entre as que foram fornecidas nas listas permitidas.
- "description": frase curta limpa de no máximo 4 palavras identificando o destino do gasto ou origem da receita (ex: "iFood (Jantar)" ao invés de "gastei com iFood ontem", "Supermercado" ao invés de "fui no mercado fazer compras").
- "period": data no formato "YYYY-MM" (por exemplo, "2026-06"). Se o usuário indicar que foi ontem ou no mês passado, analise a diferença e determine o mês e ano correspondentes, caso contrário use o período corrente de referência "${selectedPeriod}".

Suas categorias de RECEITA permitidas são: ${JSON.stringify(incomeCategories)}.
Suas categorias de DESPESA permitidas são: ${JSON.stringify(expenseCategories)}.
Mês corrente de referência do sistema: ${selectedPeriod}.`
            },
            {
              role: 'user',
              content: `Frase descriptiva ou comando do usuário: "${aiPrompt}"`
            }
          ],
          temperature: 0.1
        })
      });

      if (!response.ok) {
        throw new Error('Chave inválida ou limite de créditos da API excedido.');
      }

      const rawData = await response.json();
      const contentStr = rawData.choices?.[0]?.message?.content;
      if (!contentStr) {
        throw new Error('Sem resposta da API de IA.');
      }

      const parsed = JSON.parse(contentStr);
      if (parsed && typeof parsed.amount === 'number' && parsed.type && parsed.category && parsed.description) {
        // Garantir categoria válida
        let matchedCat = parsed.category;
        const targetCats = parsed.type === 'income' ? incomeCategories : expenseCategories;
        if (!targetCats.includes(matchedCat)) {
          matchedCat = targetCats[0] || 'Outros';
        }

        setAiSuggested({
          type: parsed.type,
          description: parsed.description,
          amount: parsed.amount,
          category: matchedCat,
          period: parsed.period || selectedPeriod
        });
        setAiPrompt('');
      } else {
        throw new Error('A IA respondeu, mas os dados estruturados vieram incompletos.');
      }
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || 'Erro ao conectar ou interpretar com o Pierre IA. Certifique-se de que sua chave é válida.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAIConfirm = async () => {
    if (!aiSuggested) return;
    try {
      const newId = Date.now().toString();
      await setDoc(doc(db, 'users', user.uid, collectionName, newId), {
        type: aiSuggested.type,
        category: aiSuggested.category,
        amount: aiSuggested.amount,
        period: aiSuggested.period || selectedPeriod,
        description: aiSuggested.description,
        isInstallment: false,
        isRecurring: false
      });
      setAiSuggested(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/${collectionName}`);
    }
  };

  const handleAIApplyToForm = () => {
    if (!aiSuggested) return;
    setFormData({
      type: aiSuggested.type,
      description: aiSuggested.description,
      amount: String(aiSuggested.amount),
      category: aiSuggested.category,
      isInstallment: false,
      installmentsCount: 2,
      isRecurring: false,
      recurringEndPeriod: ''
    });
    setAiSuggested(null);
  };

  const activeCategoryList = formData.type === 'income' ? incomeCategories : expenseCategories;
  
  const currentMonthTransactions = useMemo(() => {
    return transactions.filter(p => p.period === selectedPeriod);
  }, [transactions, selectedPeriod]);

  // Cálculos do mês atual
  const totalExpense = currentMonthTransactions.reduce((acc, curr) => curr.type === 'expense' ? acc + curr.amount : acc, 0);
  const totalIncome = currentMonthTransactions.reduce((acc, curr) => curr.type === 'income' ? acc + curr.amount : acc, 0);
  const monthBalance = totalIncome - totalExpense;

  // Cálculos Anuais
  const currentYear = selectedPeriod.split('-')[0];
  const currentYearTransactions = useMemo(() => {
    return transactions.filter(p => p.period.startsWith(currentYear));
  }, [transactions, currentYear]);

  const annualIncome = currentYearTransactions.reduce((acc, curr) => curr.type === 'income' ? acc + curr.amount : acc, 0);
  const annualExpense = currentYearTransactions.reduce((acc, curr) => curr.type === 'expense' ? acc + curr.amount : acc, 0);
  const annualBalance = annualIncome - annualExpense;

  const annualExpensesByCategory = useMemo(() => {
    const categories = currentYearTransactions
      .filter(p => p.type === 'expense')
      .reduce((acc: { [key: string]: number }, curr) => {
        acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
        return acc;
      }, {});
    return Object.entries(categories).sort((a, b) => (b[1] as number) - (a[1] as number));
  }, [currentYearTransactions]);

  useEffect(() => {
    if (!availablePeriods.includes(selectedPeriod)) {
      setSelectedPeriod(availablePeriods[0] || currentYearMonth);
    }
  }, [availablePeriods, selectedPeriod, currentYearMonth]);

  const handleAddMonth = () => {
    const lastPeriod = availablePeriods[availablePeriods.length - 1] || currentYearMonth;
    setSelectedPeriod(addMonthsToPeriod(lastPeriod, 1));
  };

  const handleTypeChange = (newType: 'income' | 'expense') => {
    setFormData({
      ...formData,
      type: newType,
      category: newType === 'income' ? incomeCategories[0] : (expenseCategories[0] || 'Outros')
    });
  };

  const handleEdit = (item: Transaction) => {
    setEditingId(item.id);
    setFormData({
      type: item.type,
      description: item.description,
      amount: String(item.amount),
      category: item.category,
      isInstallment: false,
      installmentsCount: 2,
      isRecurring: false,
      recurringEndPeriod: ''
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Tem certeza de que deseja apagar este lançamento?')) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, collectionName, id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}/${collectionName}/${id}`);
    }
  };

  // --- MODELO CSV GERAÇÃO ---
  const downloadCSVTemplate = () => {
    const bom = "\uFEFF"; // Garante abertura correta no Excel brasileiro
    const headers = "Tipo;Descricao;Valor;Categoria;Periodo;Parcelado;Qtd_Parcelas;Recorrente;Fim_Recorrencia\n";
    const row1 = "Despesa;Conta da Luz;150,50;Habitação;2026-06;Nao;;Nao;\n";
    const row2 = "Receita;Salário Fixo;5500,00;Salário;2026-06;Nao;;Sim;2026-12\n";
    const row3 = "Despesa;Televisor Novo;1800,00;Lazer;2026-06;Sim;6;Nao;\n";
    const row4 = "Despesa;Mensalidade da Academia;120,00;Saúde;2026-06;Nao;;Sim;2026-12\n";

    const csvContent = bom + headers + row1 + row2 + row3 + row4;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `finhub_modelo_importacao_${collectionName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- PROCESSAR ARQUIVO CSV ---
  const processCSV = async (csvText: string) => {
    setIsImporting(true);
    try {
      const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
      if (lines.length < 2) {
        alert("O arquivo CSV enviado de exemplo está vazio ou incorreto.");
        setIsImporting(false);
        return;
      }

      const delimiter = lines[0].includes(';') ? ';' : ',';
      const headers = lines[0].split(delimiter).map(h => h.trim().toLowerCase());

      let batch = writeBatch(db);
      let operationCount = 0;
      let totalAdded = 0;

      const commitBatchIfNeeded = async () => {
        if (operationCount > 400) {
          await batch.commit();
          batch = writeBatch(db);
          operationCount = 0;
        }
      };

      for (let i = 1; i < lines.length; i++) {
        const splitRegex = new RegExp(`${delimiter}(?=(?:(?:[^"]*"){2})*[^"]*$)`);
        const row = lines[i].split(splitRegex).map(v => v.replace(/^"|"$/g, '').trim());

        const getVal = (colName: string): string => {
          const idx = headers.findIndex(h => h.includes(colName));
          return idx !== -1 && row[idx] ? row[idx] : '';
        };

        const tipoStr = getVal('tipo').toLowerCase();
        const type = tipoStr.includes('receita') || tipoStr.includes('income') ? 'income' : 'expense';
        const description = getVal('descricao') || 'Importado via CSV';

        let rawAmount = getVal('valor').replace(/R\$\s?/g, '').trim();
        if (rawAmount.includes(',') && rawAmount.includes('.')) {
          rawAmount = rawAmount.replace(/\./g, '').replace(',', '.');
        } else if (rawAmount.includes(',')) {
          rawAmount = rawAmount.replace(',', '.');
        }
        const amount = parseFloat(rawAmount) || 0;

        const category = getVal('categoria') || 'Outros';
        const period = getVal('periodo');
        const isInstallment = getVal('parcelado').toLowerCase() === 'sim';
        const installmentsCount = parseInt(getVal('qtd_parcelas')) || 2;
        const isRecurring = getVal('recorrente').toLowerCase() === 'sim';
        const recurringEndPeriod = getVal('fim_recorrencia');

        if (isNaN(amount) || !period || amount <= 0) continue;

        if (isRecurring && recurringEndPeriod >= period) {
          let currentIter = period;
          let iterCount = 0;
          while (currentIter <= recurringEndPeriod && iterCount < 120) {
            const newId = Date.now().toString() + "_" + i + "_" + iterCount;
            batch.set(doc(db, 'users', user.uid, collectionName, newId), {
              type,
              category,
              amount,
              period: currentIter,
              description,
              isInstallment: false,
              isRecurring: true
            });
            operationCount++;
            await commitBatchIfNeeded();

            currentIter = addMonthsToPeriod(currentIter, 1);
            iterCount++;
            totalAdded++;
          }
        } else if (isInstallment && installmentsCount > 1 && type === 'expense') {
          for (let j = 0; j < installmentsCount; j++) {
            const targetPeriod = addMonthsToPeriod(period, j);
            const newId = Date.now().toString() + "_" + i + "_" + j;
            const dataObj = {
              type,
              category,
              amount,
              period: targetPeriod,
              description: `${description} (${j + 1}/${installmentsCount})`,
              isInstallment: true
            };

            batch.set(doc(db, 'users', user.uid, collectionName, newId), dataObj);
            operationCount++;
            await commitBatchIfNeeded();

            if (collectionName === 'plannedTransactions') {
              batch.set(doc(db, 'users', user.uid, 'actualTransactions', newId), dataObj);
              operationCount++;
              await commitBatchIfNeeded();
            }
            totalAdded++;
          }
        } else {
          const newId = Date.now().toString() + "_" + i;
          batch.set(doc(db, 'users', user.uid, collectionName, newId), {
            type,
            category,
            amount,
            period,
            description,
            isInstallment: false,
            isRecurring: false
          });
          operationCount++;
          await commitBatchIfNeeded();
          totalAdded++;
        }
      }

      if (operationCount > 0) {
        await batch.commit();
      }
      alert(`Importação concluída com sucesso! ${totalAdded} lançamentos foram sincronizados.`);
    } catch (error) {
      console.error(error);
      alert("Erro ao ler/processar arquivo CSV. Verifique o delimitador (; ou ,) e se o padrão de colunas é idêntico ao modelo.");
    } finally {
      setIsImporting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files ? e.target.files[0] : null;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      if (event.target && event.target.result) {
        await processCSV(event.target.result as string);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  // --- SUBMISSÃO MANUAL ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const baseAmount = parseFloat(formData.amount);
    if (isNaN(baseAmount) || baseAmount < 0) {
      alert("Por favor, insira um valor monetário de transação positivo.");
      return;
    }

    if (editingId) {
      try {
        await updateDoc(doc(db, 'users', user.uid, collectionName, editingId), {
          type: formData.type,
          category: formData.category,
          description: formData.description,
          amount: baseAmount,
          period: selectedPeriod
        });
        setEditingId(null);
        setFormData(defaultForm);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/${collectionName}/${editingId}`);
      }
      return;
    }

    try {
      const batch = writeBatch(db);

      if (formData.isRecurring) {
        if (!formData.recurringEndPeriod || formData.recurringEndPeriod < selectedPeriod) {
          alert("Selecione um mês final para a recorrência válido.");
          return;
        }
        let currentIter = selectedPeriod;
        let iterCount = 0;
        while (currentIter <= formData.recurringEndPeriod && iterCount < 120) {
          const newId = Date.now().toString() + "_" + iterCount;
          const docRef = doc(db, 'users', user.uid, collectionName, newId);
          batch.set(docRef, {
            type: formData.type,
            category: formData.category,
            amount: baseAmount,
            period: currentIter,
            description: formData.description,
            isInstallment: false,
            isRecurring: true
          });
          currentIter = addMonthsToPeriod(currentIter, 1);
          iterCount++;
        }
        await batch.commit();

      } else if (formData.isInstallment && formData.installmentsCount > 1 && formData.type === 'expense') {
        for (let i = 0; i < formData.installmentsCount; i++) {
          const targetPeriod = addMonthsToPeriod(selectedPeriod, i);
          const newId = Date.now().toString() + "_" + i;
          const dataObj = {
            type: formData.type,
            category: formData.category,
            amount: baseAmount,
            period: targetPeriod,
            description: `${formData.description} (${i + 1}/${formData.installmentsCount})`,
            isInstallment: true
          };

          batch.set(doc(db, 'users', user.uid, collectionName, newId), dataObj);
          if (collectionName === 'plannedTransactions') {
            batch.set(doc(db, 'users', user.uid, 'actualTransactions', newId), dataObj);
          }
        }
        await batch.commit();

      } else {
        const newId = Date.now().toString();
        await setDoc(doc(db, 'users', user.uid, collectionName, newId), {
          type: formData.type,
          category: formData.category,
          amount: baseAmount,
          period: selectedPeriod,
          description: formData.description,
          isInstallment: false,
          isRecurring: false
        });
      }

      setFormData(defaultForm);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/${collectionName}`);
    }
  };

  const chartData = useMemo(() => {
    let runningTotal = 0;
    return availablePeriods.map(period => {
      const plans = transactions.filter(p => p.period === period);
      const inc = plans.filter(p => p.type === 'income').reduce((s, p) => s + p.amount, 0);
      const exp = plans.filter(p => p.type === 'expense').reduce((s, p) => s + p.amount, 0);
      const balance = inc - exp;
      runningTotal += balance;
      return { period, inc, exp, balance, acc: runningTotal };
    });
  }, [transactions, availablePeriods]);

  const maxBarValue = useMemo(() => {
    if (chartData.length === 0) return 100;
    return Math.max(...chartData.map(d => Math.max(d.inc, d.exp)), 100);
  }, [chartData]);

  const accMin = useMemo(() => {
    if (chartData.length === 0) return 0;
    return Math.min(0, ...chartData.map(d => d.acc));
  }, [chartData]);

  const accMax = useMemo(() => {
    if (chartData.length === 0) return 100;
    return Math.max(10, ...chartData.map(d => d.acc));
  }, [chartData]);

  const accRange = accMax - accMin || 1;
  const zeroLineY = 200 - ((0 - accMin) / accRange) * 200;

  const linePoints = useMemo(() => {
    return chartData.map((d, i) => {
      const x = i * 80 + 40;
      const y = 200 - ((d.acc - accMin) / accRange) * 200;
      return `${x},${y}`;
    }).join(' ');
  }, [chartData, accMin, accRange]);

  return (
    <div className="space-y-6 pb-24 md:pb-0 font-sans">
      {!mobileInputOnly && (
        <>
          <div>
            <h2 className="text-2xl font-bold text-white mb-1">{title}</h2>
            <p className="text-slate-400 text-sm">{subtitle}</p>
          </div>

          {/* ACUMULADO ANUAL CARD */}
          <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl relative overflow-hidden shadow-lg">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#60a5fa]/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
            <div className="flex items-center mb-6">
              <PieChart size={24} className="text-[#60a5fa] mr-3" />
              <h3 className="text-xl font-bold text-white flex items-center">
                Acumulado Anual ({currentYear}) <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-slate-950 text-slate-500 rounded font-normal uppercase tracking-wider">{typeLabel}</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
              <div className="space-y-4">
                <div className="bg-slate-950/40 border border-[#1e293b] p-4 rounded-2xl flex justify-between items-center">
                  <span className="text-sm font-medium text-slate-400 flex items-center">
                    <ArrowUpRight className="text-[#4ade80] mr-2" size={16} /> Receitas Acumuladas
                  </span>
                  <span className="text-xl font-bold text-[#4ade80]">
                    R$ {annualIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="bg-slate-950/40 border border-[#1e293b] p-4 rounded-2xl flex justify-between items-center">
                  <span className="text-sm font-medium text-slate-400 flex items-center">
                    <ArrowDownRight className="text-[#fb7185] mr-2" size={16} /> Despesas Acumuladas
                  </span>
                  <span className="text-xl font-bold text-[#fb7185]">
                    R$ {annualExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className={`border p-4 rounded-2xl flex justify-between items-center ${annualBalance >= 0 ? 'bg-[#60a5fa]/5 border-[#60a5fa]/20' : 'bg-[#fb7185]/5 border-[#fb7185]/20'}`}>
                  <span className="text-sm font-medium text-slate-300">Balanço Final Anual</span>
                  <span className={`text-2xl font-black ${annualBalance >= 0 ? 'text-[#60a5fa]' : 'text-[#fb7185]'}`}>
                    R$ {annualBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-4 uppercase tracking-wider flex items-center">
                  <BarChart4 size={14} className="mr-2 text-[#60a5fa]" /> 
                  Custo por Categoria ({currentYear})
                </h4>
                <div className="space-y-4 max-h-[220px] overflow-y-auto custom-scrollbar pr-3">
                  {annualExpensesByCategory.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-8 border border-dashed border-[#1e293b] rounded-2xl">
                      Nenhum lançamento de despesa registrado neste ano.
                    </p>
                  ) : (
                    annualExpensesByCategory.map(([cat, amount]) => {
                      const percentage = annualExpense > 0 ? (amount / annualExpense) * 100 : 0;
                      return (
                        <div key={cat} className="group">
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="font-semibold text-slate-300 group-hover:text-white transition-colors">{cat}</span>
                            <span className="text-slate-400 font-medium">
                              R$ {amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} 
                              <span className="text-slate-600 ml-1">({percentage.toFixed(1)}%)</span>
                            </span>
                          </div>
                          <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-[#1e293b]/30">
                            <div className="bg-slate-700 h-2 rounded-full group-hover:bg-[#60a5fa] transition-colors" style={{ width: `${percentage}%` }}></div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* HISTÓRICO GRÁFICO */}
          <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl mt-6 overflow-x-auto custom-scrollbar shadow-lg">
            <h3 className="text-white font-medium mb-6">Projeção Dinâmica de Saldo (Mês a Mês)</h3>
            {chartData.length === 0 || transactions.length === 0 ? (
              <div className="text-slate-500 text-sm py-12 border border-dashed border-[#1e293b] rounded-2xl text-center">
                Sem dados suficientes armazenados para renderizar a evolução do saldo.
              </div>
            ) : (
              <div className="relative" style={{ minWidth: `${Math.max(chartData.length * 80, 500)}px` }}>
                <svg width="100%" height={200} style={{ overflow: 'visible' }}>
                  {accMin < 0 && <line x1="0" y1={zeroLineY} x2="100%" y2={zeroLineY} stroke="#1e293b" strokeDasharray="4 4" strokeWidth="1" />}
                  {chartData.map((d, i) => {
                    const xCenter = i * 80 + 40;
                    const hInc = d.inc * (160 / maxBarValue);
                    const hExp = d.exp * (160 / maxBarValue);
                    return (
                      <g key={`bars-${i}`}>
                        <rect x={xCenter - 10} y={200 - hInc} width={8} height={hInc} fill="#4ade80" rx="1" opacity="0.8" />
                        <rect x={xCenter + 2} y={200 - hExp} width={8} height={hExp} fill="#fb7185" rx="1" opacity="0.8" />
                      </g>
                    );
                  })}
                  <polyline points={linePoints} fill="none" stroke="#60a5fa" strokeWidth="3" />
                  {chartData.map((d, i) => (
                    <circle key={`dot-${i}`} cx={i * 80 + 40} cy={200 - ((d.acc - accMin) / accRange) * 200} r="4" fill="#60a5fa" stroke="#000" strokeWidth="2" />
                  ))}
                </svg>
                <div className="flex mt-4 justify-start">
                  {chartData.map((d, i) => (
                    <div key={`label-${i}`} className="text-center text-[10px] text-slate-500 font-medium" style={{ width: '80px' }}>
                      {formatPeriodLabel(d.period)}
                      <div className={`mt-1 font-bold ${d.acc >= 0 ? 'text-[#60a5fa]' : 'text-[#fb7185]'}`}>
                        {d.acc >= 0 ? '+' : ''}{Math.round(d.acc)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* SELETOR DE PERÍODO MENSAL */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl mt-6 shadow-lg">
        <div>
          <h3 className="text-lg font-bold text-white mb-1">
            {mobileInputOnly ? 'Lançamento Rápido (Celular)' : 'Lista de Mapeamento Mensal'}
          </h3>
          <p className="text-slate-400 text-xs">
            {mobileInputOnly ? 'Adicione seus custos e receitas diretamente da sua carteira.' : 'Selecione abaixo o mês de controle para verificar ou editar lançamentos.'}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-2 bg-slate-950 border border-[#1e293b] rounded-xl p-1">
            <Calendar size={18} className="text-slate-500 ml-2" />
            <select 
              className="bg-transparent text-white p-2 outline-none font-medium text-sm cursor-pointer" 
              value={selectedPeriod} 
              onChange={(e) => setSelectedPeriod(e.target.value)}
            >
              {availablePeriods.includes(selectedPeriod) ? null : <option className="bg-[#0f172a] text-white" value={selectedPeriod}>{formatPeriodLabel(selectedPeriod)}</option>}
              {availablePeriods.map(p => <option className="bg-[#0f172a] text-white" key={p} value={p}>{formatPeriodLabel(p)} ({p})</option>)}
            </select>
          </div>
          {!mobileInputOnly && (
            <button 
              onClick={handleAddMonth} 
              className="flex items-center px-4 py-3 bg-[#1e293b] hover:bg-[#1e293b]/80 text-white rounded-xl transition-all border border-[#1e293b]/50 text-sm font-semibold cursor-pointer"
            >
              <Plus size={18} className="md:mr-2 flex-shrink-0" /><span className="hidden md:inline">Adicionar Novo Mês</span>
            </button>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-1 ${mobileInputOnly ? '' : 'lg:grid-cols-3'} gap-6`}>
        
        {/* COLUNA ESQUERDA: FORMULÁRIO MANUAL & ASSISTENTE PIERRE IA */}
        <div className={`${mobileInputOnly ? 'col-span-1' : 'lg:col-span-1'} space-y-6`}>
          
          {/* FORMULÁRIO DE ADICIONAR / EDITAR */}
          <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl h-fit shadow-lg">
            
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-3 border-b border-[#1e293b] pb-4">
              <h3 className="text-white font-semibold flex items-center text-sm">
                <ListPlus size={18} className="mr-2 text-[#60a5fa]" />
                {editingId ? 'Editar Transação' : newLabel}
              </h3>
              
              {collectionName === 'plannedTransactions' && !editingId && !mobileInputOnly && (
                <div className="flex space-x-1">
                  <button 
                    type="button" 
                    onClick={downloadCSVTemplate} 
                    className="flex items-center p-1.5 bg-slate-900 hover:bg-[#1e293b] text-slate-350 rounded-lg transition-colors border border-[#1e293b]" 
                    title="Baixar Modelo de Excel em formato CSV"
                  >
                    <Download size={14} className="mr-1" /> <span className="text-[10px] font-bold">Padrão</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => fileInputRef.current?.click()} 
                    className="flex items-center p-1.5 bg-[#4ade80]/10 hover:bg-[#4ade80]/20 text-[#4ade80] rounded-lg transition-colors border border-[#4ade80]/20" 
                    title="Importar planilhas preenchidas"
                  >
                    <Upload size={14} className="mr-1" />
                    <span className="text-[10px] font-bold">Planilha</span>
                  </button>
                  <input 
                    type="file" 
                    accept=".csv" 
                    ref={fileInputRef} 
                    onChange={handleFileUpload} 
                    className="hidden" 
                  />
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 font-medium mb-1 uppercase tracking-wider">Tipo</label>
                  <select 
                    className={`w-full bg-slate-950 border border-[#1e293b] rounded-xl p-3 text-sm outline-none focus:border-[#60a5fa] ${formData.type === 'income' ? 'text-[#4ade80]' : 'text-[#fb7185]'}`} 
                    value={formData.type} 
                    onChange={(e) => handleTypeChange(e.target.value as 'income' | 'expense')}
                  >
                    <option className="bg-[#0f172a] text-[#fb7185]" value="expense">Despesa</option>
                    <option className="bg-[#0f172a] text-[#4ade80]" value="income">Receita</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 font-medium mb-1 uppercase tracking-wider">Valor (R$)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    required 
                    placeholder="0.00" 
                    className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none" 
                    value={formData.amount} 
                    onChange={e => setFormData({ ...formData, amount: e.target.value })} 
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-[11px] text-slate-500 font-medium mb-1 uppercase tracking-wider">Descrição</label>
                <input 
                  type="text" 
                  required 
                  placeholder="Ex: Conta de Energia" 
                  className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none" 
                  value={formData.description} 
                  onChange={e => setFormData({ ...formData, description: e.target.value })} 
                />
              </div>
              
              <div>
                <label className="block text-[11px] text-slate-500 font-medium mb-1 uppercase tracking-wider">Categoria</label>
                <select 
                  className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none cursor-pointer" 
                  value={formData.category} 
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                >
                  {activeCategoryList.map(c => <option className="bg-[#0f172a] text-white" key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {!editingId && (
                <div className="pt-4 border-t border-[#1e293b] space-y-3 mt-4">
                  {formData.type === 'expense' && (
                    <label className="flex items-center space-x-2 text-sm text-slate-300 cursor-pointer">
                      <input 
                        type="checkbox" 
                        className="rounded bg-slate-950 border-[#1e293b] text-[#60a5fa] focus:ring-[#60a5fa] w-4 h-4" 
                        checked={formData.isInstallment} 
                        onChange={e => setFormData({ ...formData, isInstallment: e.target.checked, isRecurring: false })} 
                      />
                      <span>Compra parcelada?</span>
                    </label>
                  )}
                  
                  {formData.isInstallment && formData.type === 'expense' && (
                    <div className="bg-slate-950/50 p-3 rounded-xl border border-[#1e293b] mt-2">
                      <label className="block text-xs text-slate-400 mb-1">Quantidade de Parcelas</label>
                      <input 
                        type="number" 
                        min="2" 
                        max="48" 
                        className="w-full bg-slate-900 border border-[#1e293b]/70 text-white rounded-xl p-2 text-sm outline-none" 
                        value={formData.installmentsCount} 
                        onChange={e => setFormData({ ...formData, installmentsCount: parseInt(e.target.value) || 2 })} 
                      />
                    </div>
                  )}
                  
                  <label className="flex items-center space-x-2 text-sm text-slate-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="rounded bg-slate-950 border-[#1e293b] text-[#60a5fa] focus:ring-[#60a5fa] w-4 h-4" 
                      checked={formData.isRecurring} 
                      onChange={e => setFormData({ ...formData, isRecurring: e.target.checked, isInstallment: false, recurringEndPeriod: formData.recurringEndPeriod || addMonthsToPeriod(selectedPeriod, 11) })} 
                    />
                    <span>Lançamento fixo recorrente?</span>
                  </label>
                  
                  {formData.isRecurring && (
                    <div className="bg-slate-950/50 p-3 rounded-xl border border-[#1e293b] mt-2">
                      <label className="block text-xs text-slate-400 mb-1">Até qual mês repetir?</label>
                      <input 
                        type="month" 
                        required 
                        className="w-full bg-slate-900 border border-[#1e293b]/70 text-white rounded-xl p-2 text-sm outline-none focus:border-[#60a5fa]" 
                        value={formData.recurringEndPeriod} 
                        min={selectedPeriod} 
                        onChange={e => setFormData({ ...formData, recurringEndPeriod: e.target.value })} 
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex space-x-2 pt-4">
                {editingId && (
                  <button 
                    type="button" 
                    onClick={() => { setEditingId(null); setFormData(defaultForm); }} 
                    className="w-1/3 bg-slate-900 hover:bg-[#1e293b] text-white text-sm font-semibold py-3 rounded-xl border border-[#1e293b] transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button 
                  type="submit" 
                  className={`flex-1 text-white text-sm font-bold py-3 rounded-xl transition-colors cursor-pointer ${editingId ? 'bg-blue-600 hover:bg-blue-500' : 'bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]'}`}
                >
                  {editingId ? 'Salvar Alterações' : 'Salvar no Florest'}
                </button>
              </div>
            </form>
          </div>

          {/* WIDGET DO ASSISTENTE PIERRE IA */}
          <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl h-fit shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#60a5fa]/5 rounded-full blur-2xl pointer-events-none" />
            
            <div className="flex items-center justify-between mb-4 border-b border-[#1e293b] pb-3">
              <h3 className="text-white font-bold flex items-center text-sm">
                <Sparkles size={16} className="text-[#60a5fa] mr-2 animate-pulse" />
                Assistente Pierre IA 🌟
              </h3>
              <span className="text-[9px] bg-[#60a5fa]/10 text-[#60a5fa] border border-[#60a5fa]/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                Automático
              </span>
            </div>

            <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
              Digite livremente o que gastou ou recebeu (Ex: <em>"recebi pix de 120 da maria"</em> ou <em>"gastei 45 no almoço"</em>) e deixa o Pierre estruturar e lançar para você!
            </p>

            <div className="space-y-3">
              <div>
                <textarea 
                  rows={2}
                  placeholder="Ex: Paguei 35 reais de uber agora de tarde..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  disabled={aiLoading}
                  className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none placeholder:text-slate-600 resize-none font-medium leading-relaxed"
                />
              </div>

              {aiError && (
                <p className="text-[11px] text-[#fb7185] bg-[#fb7185]/10 border border-[#fb7185]/20 p-2.5 rounded-lg leading-relaxed">
                  {aiError}
                </p>
              )}

              {/* RETORNO SUGERIDO COM MICRO-BOTÕES DE DECISÃO */}
              {aiSuggested && (
                <div className="bg-slate-950/60 border border-[#60a5fa]/35 p-4 rounded-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-16 h-16 bg-[#60a5fa]/10 rounded-full blur-xl pointer-events-none" />
                  <p className="text-[10px] text-[#60a5fa] font-bold uppercase tracking-wider mb-2 flex items-center">
                    <Sparkles size={10} className="mr-1" /> Pierre IA Sugere:
                  </p>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400">Tipo:</span>
                      <span className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase tracking-wider ${aiSuggested.type === 'income' ? 'bg-[#4ade80]/10 text-[#4ade80]' : 'bg-[#fb7185]/10 text-[#fb7185]'}`}>
                        {aiSuggested.type === 'income' ? 'Receita' : 'Despesa'}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400">Descrição:</span>
                      <span className="font-semibold text-white max-w-[150px] truncate">{aiSuggested.description}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400">Valor:</span>
                      <span className={`font-bold font-mono text-sm ${aiSuggested.type === 'income' ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
                        R$ {aiSuggested.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400">Categoria:</span>
                      <span className="font-medium text-slate-200">{aiSuggested.category}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400">Mês Ref:</span>
                      <span className="font-mono text-slate-300">{aiSuggested.period}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#1e293b] flex gap-2">
                    <button 
                      onClick={handleAIConfirm}
                      className="flex-1 bg-[#4ade80]/15 hover:bg-[#4ade80]/25 text-[#4ade80] py-2 rounded-xl transition-all font-bold text-xs flex items-center justify-center cursor-pointer border border-[#4ade80]/20"
                    >
                      <Check size={13} className="mr-1" /> Lançar Direto
                    </button>
                    <button 
                      onClick={handleAIApplyToForm}
                      className="flex-1 bg-slate-900 hover:bg-[#1e293b] text-slate-200 py-2 rounded-xl transition-colors font-semibold text-xs flex items-center justify-center cursor-pointer border border-[#1e293b]"
                    >
                      Editar Lançam.
                    </button>
                    <button 
                      onClick={() => setAiSuggested(null)}
                      title="Descartar"
                      className="bg-transparent hover:bg-[#fb7185]/15 text-slate-550 hover:text-[#fb7185] p-2 rounded-xl transition-all cursor-pointer border border-transparent hover:border-[#fb7185]/20 flex items-center justify-center"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}

              <button 
                onClick={handleAIAnalyze}
                disabled={aiLoading}
                className="w-full bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white font-bold py-3.5 text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="animate-spin mr-2" size={14} />
                    Pierre Interpretando...
                  </>
                ) : (
                  <>
                    <Sparkles size={14} className="mr-2 text-[#60a5fa]" />
                    Analisar com Pierre IA
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* LISTAGEM DE TRANSAÇÕES */}
        {!mobileInputOnly && (
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-3 gap-3 md:gap-4">
              <div className="bg-[#0f172a] border border-[#1e293b] p-4 rounded-2xl flex flex-col justify-between shadow-lg">
                <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2 font-semibold">Receitas do Mês</p>
                <p className="text-lg font-bold text-[#4ade80]">
                  R$ {totalIncome.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-[#0f172a] border border-[#1e293b] p-4 rounded-2xl flex flex-col justify-between shadow-lg">
                <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2 font-semibold">Despesas do Mês</p>
                <p className="text-lg font-bold text-[#fb7185]">
                  R$ {totalExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className={`border p-4 rounded-2xl flex flex-col justify-between shadow-lg ${monthBalance >= 0 ? 'bg-[#60a5fa]/5 border-[#60a5fa]/20' : 'bg-[#fb7185]/5 border-[#fb7185]/20'}`}>
                <p className="text-[10px] text-slate-400 tracking-wider mb-2 font-semibold uppercase">Saldo do Mês</p>
                <p className={`text-lg font-bold ${monthBalance >= 0 ? 'text-[#60a5fa]' : 'text-[#fb7185]'}`}>
                  R$ {monthBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl shadow-lg">
              <h3 className="text-white font-medium mb-4 flex items-center text-sm">
                <Sparkles size={16} className="text-[#60a5fa] mr-2" />
                Lançamentos cadastrados para {formatPeriodLabel(selectedPeriod)}
              </h3>
              
              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {currentMonthTransactions.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-12 border border-dashed border-[#1e293b] rounded-2xl">
                    Nenhum lançamento planejado ou real foi cadastrado para este mês de faturamento.
                  </p>
                ) : (
                  currentMonthTransactions.map(item => (
                    <div 
                      key={item.id} 
                      className="flex justify-between items-center p-3.5 bg-slate-950/40 rounded-2xl border border-[#1e293b] hover:border-slate-800 transition-colors group"
                    >
                      <div className="flex items-center space-x-3 overflow-hidden">
                        <div className={`p-2 rounded-xl flex-shrink-0 ${item.type === 'income' ? 'bg-[#4ade80]/15 text-[#4ade80]' : 'bg-[#1e293b] text-slate-400'}`}>
                          {item.type === 'income' ? <TrendingUp size={16} /> : <Tag size={16} />}
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-sm font-medium text-white truncate max-w-[200px] md:max-w-xs">
                            {item.description}
                            {item.isRecurring && (
                              <span className="ml-2 text-[8px] bg-[#60a5fa]/10 text-[#60a5fa] border border-[#60a5fa]/20 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider">Lançam. Fixo</span>
                            )}
                            {item.isInstallment && (
                              <span className="ml-2 text-[8px] bg-yellow-950/40 text-yellow-500 border border-yellow-905/30 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider">Parcela</span>
                            )}
                          </p>
                          <p className="text-[10px] text-slate-500 uppercase font-semibold tracking-wider">{item.category}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4 pl-2">
                        <span className={`font-mono text-sm font-semibold flex-shrink-0 ${item.type === 'expense' ? 'text-[#fb7185]' : 'text-[#4ade80]'}`}>
                          {item.type === 'expense' ? '-' : '+'}R$ {item.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <div className="flex space-x-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => handleEdit(item)} 
                            className="p-2 bg-slate-900 hover:bg-[#1e293b] text-slate-400 hover:text-[#60a5fa] rounded-lg transition-colors border border-[#1e293b]"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button 
                            onClick={() => handleDelete(item.id)} 
                            className="p-2 bg-slate-900 hover:bg-[#1e293b] text-slate-400 hover:text-red-500 rounded-lg transition-colors border border-[#1e293b]"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
