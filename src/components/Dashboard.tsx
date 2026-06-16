/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Transaction } from '../types';
import { 
  PieChart, Calendar, TrendingUp, TrendingDown, DollarSign, 
  AlertTriangle, CheckCircle2, ShieldAlert, Sparkles, AlertCircle,
  HelpCircle, ArrowUpRight, ArrowDownRight
} from 'lucide-react';

interface DashboardProps {
  plannedTransactions: Transaction[];
  actualTransactions: Transaction[];
  expenseCategories: string[];
  categoryLimits: { [category: string]: number };
}

const formatPeriodLabel = (periodStr: string): string => {
  if (!periodStr) return '';
  const [year, month] = periodStr.split('-');
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${meses[parseInt(month) - 1]}/${year.substring(2)}`;
};

export default function Dashboard({
  plannedTransactions,
  actualTransactions,
  expenseCategories,
  categoryLimits
}: DashboardProps) {
  const currentYearMonth = new Date().toISOString().slice(0, 7);

  const availablePeriods = useMemo(() => {
    const periods = new Set([
      currentYearMonth,
      ...plannedTransactions.map(p => p.period),
      ...actualTransactions.map(a => a.period)
    ]);
    return Array.from(periods).sort();
  }, [plannedTransactions, actualTransactions, currentYearMonth]);

  const [selectedPeriod, setSelectedPeriod] = useState(currentYearMonth);

  // Filtragem de transações planejadas e reais para o período selecionado
  const plannedMonth = useMemo(() => plannedTransactions.filter(t => t.period === selectedPeriod), [plannedTransactions, selectedPeriod]);
  const actualMonth = useMemo(() => actualTransactions.filter(t => t.period === selectedPeriod), [actualTransactions, selectedPeriod]);

  // Totais do mês
  const plannedIncomeSum = plannedMonth.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
  const plannedExpenseSum = plannedMonth.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const plannedBalance = plannedIncomeSum - plannedExpenseSum;

  const actualIncomeSum = actualMonth.filter(t => t.type === 'income').reduce((a, b) => a + b.amount, 0);
  const actualExpenseSum = actualMonth.filter(t => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const actualBalance = actualIncomeSum - actualExpenseSum;

  // Comparação de despesas reais por categoria frente aos Limites Cadastrados
  const categoryAlertData = useMemo(() => {
    return expenseCategories.map(cat => {
      const plannedExpense = plannedMonth.filter(t => t.type === 'expense' && t.category === cat).reduce((a, b) => a + b.amount, 0);
      const actualExpense = actualMonth.filter(t => t.type === 'expense' && t.category === cat).reduce((a, b) => a + b.amount, 0);
      const limit = categoryLimits[cat] || 0; // Limite padrão é 0 (sem configuração)
      
      const usagePercentage = limit > 0 ? (actualExpense / limit) * 100 : 0;
      
      let alertLevel: 'safe' | 'warning' | 'danger' | 'critical' | 'none' = 'none';
      let message = 'Nenhum limite de gastos cadastrado para esta categoria.';
      let colorClass = 'text-zinc-500';
      let progressColor = 'bg-zinc-800';

      if (limit > 0) {
        if (usagePercentage < 50) {
          alertLevel = 'safe';
          message = `Excelente! Você utilizou apenas ${usagePercentage.toFixed(0)}% do seu limite de R$ ${limit}. Continue assim!`;
          colorClass = 'text-green-400';
          progressColor = 'bg-green-500';
        } else if (usagePercentage >= 50 && usagePercentage < 80) {
          alertLevel = 'warning';
          message = `Atenção: Consumo moderado de ${usagePercentage.toFixed(0)}%. Sugerimos reavaliar despesas supérfluas de ${cat}.`;
          colorClass = 'text-yellow-400';
          progressColor = 'bg-yellow-500';
        } else if (usagePercentage >= 80 && usagePercentage <= 100) {
          alertLevel = 'critical';
          message = `Urgente: Você consumiu ${usagePercentage.toFixed(0)}% do orçamento da categoria. Freie novos gastos imediatamente.`;
          colorClass = 'text-amber-500';
          progressColor = 'bg-amber-500 animate-pulse';
        } else {
          alertLevel = 'danger';
          message = `Orçamento Estourado! Ultrapassou o limite máximo estipulado em R$ ${(actualExpense - limit).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`;
          colorClass = 'text-red-500';
          progressColor = 'bg-red-500';
        }
      } else if (actualExpense > 0) {
        alertLevel = 'none';
        message = `Gasto real de R$ ${actualExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} registrado sem limite definido.`;
        colorClass = 'text-zinc-400';
        progressColor = 'bg-zinc-700';
      }

      return {
        category: cat,
        planned: plannedExpense,
        actual: actualExpense,
        limit,
        usagePercentage,
        alertLevel,
        message,
        colorClass,
        progressColor
      };
    });
  }, [plannedMonth, actualMonth, expenseCategories, categoryLimits]);

  // Compilar alertas para o resumo inteligente superiores a 80% do consumo do limite
  const activeAlerts = useMemo(() => {
    return categoryAlertData.filter(item => item.alertLevel === 'critical' || item.alertLevel === 'danger');
  }, [categoryAlertData]);

  // Despesa total real versus limite global real somado das categorias
  const totalLimitDefined = useMemo(() => {
    return Object.values(categoryLimits).reduce((a, b) => a + b, 0);
  }, [categoryLimits]);

  const totalLimitPercentage = useMemo(() => {
    if (totalLimitDefined === 0) return 0;
    return (actualExpenseSum / totalLimitDefined) * 100;
  }, [actualExpenseSum, totalLimitDefined]);

  return (
    <div className="space-y-6 pb-24 md:pb-0 font-sans">
      <div>
        <h2 className="text-2xl font-bold text-white mb-1">Painel FinHub e Alertas</h2>
        <p className="text-slate-400 text-sm">Controle de orçamento e alertas inteligentes de gastos mensais por categoria.</p>
      </div>

      {/* SELETOR DE PERÍODO */}
      <div className="flex items-center space-x-2 bg-[#0f172a] border border-[#1e293b] p-4 rounded-2xl w-fit">
        <Calendar size={18} className="text-slate-400" />
        <select 
          className="bg-transparent text-white p-1 outline-none font-medium cursor-pointer text-sm" 
          value={selectedPeriod} 
          onChange={(e) => setSelectedPeriod(e.target.value)}
        >
          {availablePeriods.map(p => (
            <option className="bg-[#0f172a] text-white" key={p} value={p}>
              {formatPeriodLabel(p)} ({p})
            </option>
          ))}
        </select>
      </div>

      {/* COMPARAÇÃO DO MÊS BENTO-GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Card Receitas */}
        <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl relative overflow-hidden shadow-lg transition-transform duration-250 hover:scale-[1.01]">
          <h3 className="text-[#94a3b8] text-xs font-semibold uppercase tracking-wider mb-4 flex items-center">
            <TrendingUp size={16} className="mr-2 text-[#4ade80]" /> Receitas do Período
          </h3>
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Previsto</p>
              <p className="text-base font-medium text-slate-400">R$ {plannedIncomeSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Realizado</p>
              <p className="text-2xl font-black text-[#4ade80]">R$ {actualIncomeSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-3 pt-2 border-t border-[#1e293b]">
            <span>Diferença:</span>
            <span className={actualIncomeSum >= plannedIncomeSum ? 'text-[#4ade80] font-bold' : 'text-[#fb7185] font-bold'}>
              R$ {(actualIncomeSum - plannedIncomeSum).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* Card Despesas */}
        <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl relative overflow-hidden shadow-lg transition-transform duration-250 hover:scale-[1.01]">
          <h3 className="text-[#94a3b8] text-xs font-semibold uppercase tracking-wider mb-4 flex items-center">
            <TrendingDown size={16} className="mr-2 text-[#fb7185]" /> Despesas do Período
          </h3>
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Previsto</p>
              <p className="text-base font-medium text-slate-400">R$ {plannedExpenseSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Realizado</p>
              <p className={`text-2xl font-black ${actualExpenseSum > plannedExpenseSum ? 'text-[#fb7185]' : 'text-yellow-500'}`}>
                R$ {actualExpenseSum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
          <div className="w-full bg-[#1e293b] rounded-full h-2 mt-2 overflow-hidden">
            <div 
              className={`h-2 rounded-full transition-all duration-305 ${actualExpenseSum > plannedExpenseSum ? 'bg-[#fb7185]' : 'bg-yellow-500'}`} 
              style={{ width: `${plannedExpenseSum > 0 ? Math.min((actualExpenseSum / plannedExpenseSum) * 100, 100) : (actualExpenseSum > 0 ? 100 : 0)}%` }} 
            />
          </div>
        </div>

        {/* Card Saldo Líquido */}
        <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl relative overflow-hidden shadow-lg transition-transform duration-250 hover:scale-[1.01]">
          <h3 className="text-[#94a3b8] text-xs font-semibold uppercase tracking-wider mb-4 flex items-center">
            <DollarSign size={16} className="mr-2 text-[#60a5fa]" /> Saldo Líquido Restante
          </h3>
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Previsto</p>
              <p className="text-base font-medium text-slate-400">R$ {plannedBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Realizado</p>
              <p className={`text-2xl font-black ${actualBalance >= 0 ? 'text-[#60a5fa]' : 'text-[#fb7185]'}`}>
                R$ {actualBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-3 pt-2 border-t border-[#1e293b]">
            <span>Poupança Real:</span>
            <span className={actualBalance >= 0 ? 'text-[#60a5fa] font-bold' : 'text-[#fb7185] font-bold'}>
              {actualIncomeSum > 0 ? `${((actualBalance / actualIncomeSum) * 100).toFixed(0)}%` : '0%'}
            </span>
          </div>
        </div>

      </div>

      {/* SEÇÃO CENTRAL DE ALERTAS INTELIGENTES */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* CONTROLE DE ALERTAS POR CATEGORIA */}
        <div className="lg:col-span-2 bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#1e293b] pb-4">
            <h3 className="text-lg font-bold text-white flex items-center">
              <ShieldAlert className="text-[#60a5fa] mr-2 flex-shrink-0" size={20} />
              Termômetro de Limites Mensais
            </h3>
            {totalLimitDefined > 0 && (
              <span className="text-xs bg-[#1e293b] border border-[#1e293b]/50 text-slate-300 px-3 py-1 rounded-full font-semibold">
                Orçado Total: R$ {totalLimitDefined.toLocaleString('pt-BR')} ({totalLimitPercentage.toFixed(0)}% Gasto)
              </span>
            )}
          </div>

          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
            {categoryAlertData.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-10">Você precisa de categorias cadastradas para definir limites de gastos.</p>
            ) : (
              categoryAlertData.map((item) => {
                const isConfigured = item.limit > 0;
                return (
                  <div key={item.category} className="group bg-slate-950/40 border border-[#1e293b] p-4 rounded-2xl space-y-2">
                    <div className="flex justify-between items-start text-sm">
                      <div>
                        <span className="font-bold text-white block">{item.category}</span>
                        <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider block">
                          Gasto Real: R$ {item.actual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${isConfigured ? (item.alertLevel === 'safe' ? 'bg-green-950/40 text-[#4ade80]' : item.alertLevel === 'warning' ? 'bg-yellow-950/40 text-yellow-500' : item.alertLevel === 'critical' ? 'bg-[#fb7185]/10 text-orange-400 border border-[#fb7185]/20' : 'bg-[#fb7185]/20 text-[#fb7185] border border-[#fb7185]/30') : 'bg-[#1e293b] text-slate-500'}`}>
                          {isConfigured ? `${item.usagePercentage.toFixed(0)}%` : 'Sem Limite'}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium block mt-1 uppercase tracking-wider">
                          Limite: {isConfigured ? `R$ ${item.limit.toLocaleString('pt-BR')}` : 'Não cadastrado'}
                        </span>
                      </div>
                    </div>

                    {isConfigured && (
                      <div className="w-full bg-[#1e293b] rounded-full h-2 overflow-hidden">
                        <div 
                          className={`h-2 rounded-full transition-all duration-500 ${item.progressColor.replace('bg-green-500', 'bg-[#4ade80]').replace('bg-red-500', 'bg-[#fb7185]')}`} 
                          style={{ width: `${Math.min(item.usagePercentage, 100)}%` }} 
                        />
                      </div>
                    )}

                    <p className={`text-[11px] font-medium leading-relaxed flex items-center ${item.colorClass.replace('text-green-400', 'text-[#4ade80]').replace('text-red-500', 'text-[#fb7185]')}`}>
                      <AlertCircle size={12} className="mr-1.5 flex-shrink-0" />
                      {item.message.replace('R$', 'R$ ')}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* FEEDBACK INTELIGENTE / ALERTAS CRÍTICOS */}
        <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl h-fit space-y-6">
          <h3 className="text-white font-bold flex items-center text-sm border-b border-[#1e293b] pb-4">
            <Sparkles className="text-yellow-500 mr-2" size={18} />
            Conselhos e Alertas Ativos
          </h3>

          <div className="space-y-4">
            {activeAlerts.length === 0 ? (
              <div className="bg-green-950/10 border border-[#1e293b]/40 p-4 rounded-2xl flex flex-col items-center text-center space-y-2">
                <CheckCircle2 className="text-[#4ade80]" size={28} />
                <h4 className="text-xs font-bold text-[#4ade80] uppercase tracking-widest">Saúde Perfeita!</h4>
                <p className="text-slate-400 text-xs leading-relaxed">
                  Incível! Nenhuma categoria atingiu ou ultrapassou a marca de 80% do limite de gastos neste mês. Seu plano financeiro está sob controle saudável.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-[#fb7185]/10 border border-[#fb7185]/20 p-4 rounded-xl flex items-start space-x-3">
                  <AlertTriangle className="text-[#fb7185] flex-shrink-0" size={18} />
                  <div>
                    <h4 className="text-xs font-bold text-[#fb7185] uppercase tracking-wider mb-1">Cuidado Recomendado</h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Detector de estouro ativo. Você tem <strong>{activeAlerts.length} categoria(s)</strong> no vermelho ou limítrofe.
                    </p>
                  </div>
                </div>

                {activeAlerts.map(alert => (
                  <div key={alert.category + '_crit'} className="bg-slate-950/50 border border-[#1e293b] p-3 rounded-lg space-y-1">
                    <p className="text-xs font-bold text-white flex justify-between">
                      <span>{alert.category}</span>
                      <span className="text-[#fb7185]">R$ {alert.actual.toLocaleString('pt-BR')}</span>
                    </p>
                    <p className="text-[10px] text-slate-450 leading-relaxed">
                      {alert.alertLevel === 'critical' 
                        ? `Atingiu ${alert.usagePercentage.toFixed(0)}%. Evite despesas supérfluas adicionais neste período.` 
                        : `Estouro! Ultrapassou o orçado planejado em R$ ${(alert.actual - alert.limit).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-slate-950/30 p-4 rounded-2xl border border-[#1e293b] space-y-2">
              <h4 className="text-xs font-bold text-slate-300 flex items-center">
                <HelpCircle size={12} className="mr-1.5 text-slate-500" /> Dica FinHub Familiar
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                Configure limites de gastos para cada categoria na aba de <strong>Configurações</strong> do usuário. Deixar o limite livre não ativará o monitoramento inteligente de segurança de caixa.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
