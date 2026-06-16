/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Target, Copy, Repeat, FileSpreadsheet, Activity, 
  Smartphone, PieChart, Check, ShieldCheck, User 
} from 'lucide-react';

interface LandingPageProps {
  onStartAuth: () => void;
}

export default function LandingPage({ onStartAuth }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#020617] text-white antialiased overflow-x-hidden relative font-sans">
      
      {/* GLOW DE RETROPLANO DA HERO */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80vw] h-[500px] bg-[radial-gradient(circle,rgba(96,165,250,0.08)_0%,rgba(0,0,0,0)_70%)] pointer-events-none z-0" />

      {/* HEADER */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#020617]/85 backdrop-blur-md border-b border-[#1e293b]">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Target className="text-[#60a5fa] w-8 h-8" />
            <h1 className="text-2xl font-black text-white tracking-tighter">
              FIN<span className="text-[#60a5fa]">HUB</span>
            </h1>
          </div>
          <nav className="hidden md:flex space-x-8 text-sm font-medium text-slate-400">
            <a href="#funcionalidades" className="hover:text-white transition-colors">Funcionalidades</a>
            <a href="#como-funciona" className="hover:text-white transition-colors">Metodologia</a>
            <a href="#planos" className="hover:text-white transition-colors">Plano Único</a>
          </nav>
          <div>
            <button 
              onClick={onStartAuth} 
              className="flex items-center text-sm font-semibold text-white bg-[#1e293b] hover:bg-[#1e293b]/80 px-5 py-2.5 rounded-xl transition-all border border-[#1e293b]/50 cursor-pointer"
            >
              <User className="w-4 h-4 mr-2 text-[#60a5fa]" /> Acesso do Usuário
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative pt-40 pb-20 px-6 min-h-[90vh] flex flex-col justify-center items-center text-center z-10">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center space-x-2 bg-[#60a5fa]/10 border border-[#60a5fa]/20 text-[#60a5fa] px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest mb-8">
            <span className="w-2 h-2 rounded-full bg-[#60a5fa] animate-pulse"></span>
            <span>O Fim do Caos Financeiro Familiar</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-black text-white mb-6 leading-tight tracking-tight">
            Seu orçamento sob <br />
            <span className="bg-gradient-to-r from-[#60a5fa] to-blue-400 bg-clip-text text-transparent">Controle Absoluto.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            A única plataforma de gestão familiar que cruza automaticamente o seu <strong>Orçamento Previsto</strong> com os seus <strong>Gastos Reais</strong>. Sem duplicação de dados, sem planilhas complexas, simples e prático.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-4">
            <button 
              onClick={onStartAuth} 
              className="w-full sm:w-auto bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white text-lg font-bold py-4 px-8 rounded-xl transition-all shadow-[0_0_20px_rgba(96,165,250,0.15)] hover:shadow-[0_0_30px_rgba(96,165,250,0.25)] cursor-pointer"
            >
              Começar 3 Dias Grátis
            </button>
            <a 
              href="#funcionalidades" 
              className="w-full sm:w-auto bg-transparent border border-[#1e293b] hover:bg-[#1e293b]/20 text-white text-lg font-bold py-4 px-8 rounded-xl transition-colors flex items-center justify-center"
            >
              Ver Recursos
            </a>
          </div>
          
          <p className="text-sm text-slate-500 mt-8 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 mr-2 text-[#60a5fa]" /> Seus dados financeiros encriptados, seguros e salvos em nuvem.
          </p>
        </div>
      </section>

      {/* RECURSOS / FEATURES */}
      <section id="funcionalidades" className="py-24 bg-[#020617] border-t border-[#1e293b]/50 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Desenvolvido para poupar o seu tempo</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">
              Esqueça a digitação manual redobrada ou planilhas confusas. O FinHub possui automações inteligentes projetadas para a vida financeira real.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            {/* Feature 1 */}
            <div className="bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl hover:border-[#60a5fa]/40 transition-[border-color] shadow-lg">
              <div className="w-12 h-12 bg-[#60a5fa]/10 text-[#60a5fa] rounded-xl flex items-center justify-center mb-6">
                <Copy className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Espelhamento de Parcelas</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Comprou parcelado? Lance apenas uma vez no "Orçamento". O FinHub projeta automaticamente todas as parcelas nos meses seguintes e <strong>espelha a compra para as suas Despesas Reais</strong>.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl hover:border-[#60a5fa]/40 transition-[border-color] shadow-lg">
              <div className="w-12 h-12 bg-emerald-500/10 text-[#4ade80] rounded-xl flex items-center justify-center mb-6">
                <Repeat className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Lançamentos Recorrentes</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Água, luz, internet ou aluguel. Defina a recorrência informando o mês final e nosso motor gerará automaticamente a previsão para o ano de forma instantânea.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl hover:border-[#60a5fa]/40 transition-[border-color] shadow-lg">
              <div className="w-12 h-12 bg-purple-500/10 text-purple-400 rounded-xl flex items-center justify-center mb-6">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Importação Smart CSV</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Gostou das suas tabelas de Excel? Sem problemas. Baixe nosso modelo padrão estruturado, preencha no computador e envie. O FinHub lê e salva tudo na hora.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl hover:border-[#60a5fa]/40 transition-[border-color] shadow-lg">
              <div className="w-12 h-12 bg-amber-500/10 text-amber-400 rounded-xl flex items-center justify-center mb-6">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Dashboard de Controle e Alertas</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Defina limites mensais de gastos por categoria e use o novo painel de controle de limites. Receba alertas de atenção ou estouro (Verde, Amarelo, Vermelho) para se planejar preventivamente.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl hover:border-[#60a5fa]/40 transition-[border-color] shadow-lg">
              <div className="w-12 h-12 bg-[#fb7185]/10 text-[#fb7185] rounded-xl flex items-center justify-center mb-6">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Lançamento Expresso Mobile</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Fez uma compra rápida? Abra pelo celular e o app irá iniciar direto em um formulário simplificado sem gráficos poluindo. Lance a despesa em 5 segundos no próprio estabelecimento.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl hover:border-[#60a5fa]/40 transition-[border-color] shadow-lg">
              <div className="w-12 h-12 bg-cyan-500/10 text-cyan-400 rounded-xl flex items-center justify-center mb-6">
                <PieChart className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">Resumos Anuais e Gráficos</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                Tenha uma visão holística do seu ano comercial. Gráficos de evolução de saldo, percentual de custos por categoria de forma inteligente para sua família economizar mais.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* METODOLOGIA PASSO A PASSO */}
      <section id="como-funciona" className="py-24 bg-[#020617] scroll-mt-20 border-t border-[#1e293b]/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Metodologia FinHub em 3 Passos</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">Como organizamos a bagunça financeira da sua casa de forma eficiente.</p>
          </div>

          <div className="flex flex-col md:flex-row gap-8 justify-center">
            
            {/* Passo 1 */}
            <div className="flex-1 bg-[#0f172a] border border-[#1e293b] rounded-3xl text-center p-8 relative shadow-lg">
              <div className="w-16 h-16 mx-auto bg-slate-950 border border-[#1e293b] rounded-full flex items-center justify-center text-xl font-black text-[#60a5fa] mb-6 z-10 relative">
                1
              </div>
              <h4 className="text-xl font-bold text-white mb-3">O Orçamento</h4>
              <p className="text-slate-400 text-sm">
                No início do mês, você estabelece as previsões. Assinaturas, custos fixos, e metas de despesas com alimentação ou lazer.
              </p>
            </div>

            {/* Passo 2 */}
            <div className="flex-1 bg-[#0f172a] border border-[#1e293b] rounded-3xl text-center p-8 relative shadow-lg">
              <div className="w-16 h-16 mx-auto bg-slate-950 border border-[#1e293b] rounded-full flex items-center justify-center text-xl font-black text-[#4ade80] mb-6 z-10 relative">
                2
              </div>
              <h4 className="text-xl font-bold text-white mb-3">A Execução Real</h4>
              <p className="text-slate-400 text-sm">
                Durante o dia a dia, você registra os gastos de forma rápida pelo telefone no momento em que acontecem, ou via importação.
              </p>
            </div>

            {/* Passo 3 */}
            <div className="flex-1 bg-[#0f172a] border border-[#1e293b] rounded-3xl text-center p-8 relative shadow-lg">
              <div className="w-16 h-16 mx-auto bg-slate-950 border border-[#1e293b] rounded-full flex items-center justify-center text-xl font-black text-purple-400 mb-6 z-10 relative">
                3
              </div>
              <h4 className="text-xl font-bold text-white mb-3">O Cruzamento</h4>
              <p className="text-slate-400 text-sm">
                O nosso dashboard cruza os dados planejados com os reais na hora. Você visualiza alertas de estouro e toma decisões seguras antes do fim do mês.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="py-24 bg-[#020617] border-y border-[#1e293b]/50 relative overflow-hidden scroll-mt-20">
        <div className="max-w-4xl mx-auto px-6 relative z-10">
          <div className="bg-[#0f172a] border border-[#1e293b] rounded-3xl p-8 md:p-12 text-center shadow-[0_0_50px_rgba(96,165,250,0.03)]">
            
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Simples. Sem pegadinhas.</h2>
            <p className="text-slate-400 mb-8 max-w-xl mx-auto">
              Tenha acesso completo e seguro a todas as ferramentas financeiras familiares, sem contratos longos.
            </p>

            <div className="flex justify-center items-end mb-8">
              <span className="text-2xl font-bold text-slate-500 mr-2">R$</span>
              <span className="text-6xl font-black text-white">9</span>
              <span className="text-xl font-medium text-slate-500 ml-1 mb-2">,90 / mês</span>
            </div>

            <div className="space-y-4 text-left max-w-sm mx-auto mb-10">
              <p className="flex items-center text-slate-350">
                <Check className="text-[#60a5fa] w-5 h-5 mr-3 flex-shrink-0" /> Acesso total ao Orçamento e Despesas Reais
              </p>
              <p className="flex items-center text-slate-350">
                <Check className="text-[#60a5fa] w-5 h-5 mr-3 flex-shrink-0" /> Dashboard completo de alertas e controle de limites
              </p>
              <p className="flex items-center text-slate-350">
                <Check className="text-[#60a5fa] w-5 h-5 mr-3 flex-shrink-0" /> Importação ilimitada de planilhas CSV
              </p>
              <p className="flex items-center text-slate-350">
                <Check className="text-[#60a5fa] w-5 h-5 mr-3 flex-shrink-0" /> Suporte a parcelamentos e recorrências inteligentes
              </p>
            </div>

            <button 
              onClick={onStartAuth} 
              className="w-full md:w-auto bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/55 text-white text-lg font-bold py-4 px-12 rounded-xl transition-all cursor-pointer shadow-[0_4px_20px_rgba(96,165,250,0.1)]"
            >
              Criar Conta e Começar Teste Grátis
            </button>
            <p className="text-xs text-slate-500 mt-4">Não exigimos cartão de crédito para testar por 3 dias.</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#020617] py-12 border-t border-[#1e293b]/50">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center">
          <div className="flex items-center space-x-2 mb-4 md:mb-0 text-slate-600">
            <Target className="w-6 h-6 text-slate-600" />
            <span className="text-xl font-black tracking-tighter">
              FIN<span>HUB</span>
            </span>
          </div>
          <div className="text-sm text-slate-500">
            &copy; 2026 FinHub. Todos os direitos reservados para você e sua família.
          </div>
        </div>
      </footer>

    </div>
  );
}
