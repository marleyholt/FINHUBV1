/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, collection, onSnapshot } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { Transaction, SubscriptionInfo } from './types';

// Componentes modulares internos
import LandingPage from './components/LandingPage';
import Auth from './components/Auth';
import Paywall from './components/Paywall';
import Dashboard from './components/Dashboard';
import BudgetManager from './components/BudgetManager';
import SettingsPage from './components/Settings';
import AdminPanel from './components/AdminPanel';

import { 
  Target, Wallet, Settings, Shield, LogOut, 
  Loader2, Activity, Menu, X, Plus
} from 'lucide-react';

const ADMIN_EMAIL = 'admin@finhub.com';
const INITIAL_CATEGORIES = ['Habitação', 'Alimentação', 'Lazer', 'Transporte', 'Saúde', 'Educação', 'Outros'];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState('dashboard');

  // Estados sincronizados com o banco
  const [plannedTransactions, setPlannedTransactions] = useState<Transaction[]>([]);
  const [actualTransactions, setActualTransactions] = useState<Transaction[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<string[]>(INITIAL_CATEGORIES);
  const [categoryLimits, setCategoryLimits] = useState<{ [category: string]: number }>({});
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [pierreApiKey, setPierreApiKey] = useState('');

  // Monitorar autenticação do Firebase
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      // Reseta abas e telas se deslogar
      if (!currentUser) {
        setShowAuthForm(false);
        setCurrentTab('dashboard');
      }
    });
    return () => unsubscribe();
  }, []);

  // Monitorar resolução de tela para responsividade (mobile vs desktop)
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile && (currentTab === 'settings' || currentTab === 'admin')) {
        setCurrentTab('dashboard');
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [currentTab]);

  // Sincronizar dados em tempo real quando logado
  useEffect(() => {
    if (!user) {
      setPlannedTransactions([]);
      setActualTransactions([]);
      setExpenseCategories(INITIAL_CATEGORIES);
      setCategoryLimits({});
      setSubscription(null);
      return;
    }

    // Carregar transações previstas (plannedTransactions)
    const unsubPlans = onSnapshot(collection(db, 'users', user.uid, 'plannedTransactions'), (snapshot) => {
      setPlannedTransactions(snapshot.docs.map(document => ({
        id: document.id,
        ...document.data()
      })) as Transaction[]);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/plannedTransactions`);
    });

    // Carregar transações reais (actualTransactions)
    const unsubActuals = onSnapshot(collection(db, 'users', user.uid, 'actualTransactions'), (snapshot) => {
      setActualTransactions(snapshot.docs.map(document => ({
        id: document.id,
        ...document.data()
      })) as Transaction[]);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/actualTransactions`);
    });

    // Carregar categorias customizadas
    const unsubCats = onSnapshot(doc(db, 'users', user.uid, 'settings', 'categories'), (docSnap) => {
      if (docSnap.exists() && docSnap.data().list) {
        setExpenseCategories(docSnap.data().list);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/settings/categories`);
    });

    // Carregar limites de gastos mensais por categoria para os alertas
    const unsubLimits = onSnapshot(doc(db, 'users', user.uid, 'settings', 'limits'), (docSnap) => {
      if (docSnap.exists() && docSnap.data().limits) {
        setCategoryLimits(docSnap.data().limits);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/settings/limits`);
    });

    // Carregar plano e subscrição
    const unsubSub = onSnapshot(doc(db, 'users', user.uid, 'subscription', 'info'), (docSnap) => {
      if (docSnap.exists()) {
        setSubscription(docSnap.data() as SubscriptionInfo);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/subscription/info`);
    });

    // Carregar chave do Pierre IA
    const unsubPierre = onSnapshot(doc(db, 'users', user.uid, 'settings', 'pierre'), (docSnap) => {
      if (docSnap.exists() && docSnap.data().apiKey) {
        setPierreApiKey(docSnap.data().apiKey);
      } else {
        setPierreApiKey(import.meta.env.VITE_PIERRE_API_KEY || '');
      }
    }, () => {
      setPierreApiKey(import.meta.env.VITE_PIERRE_API_KEY || '');
    });

    return () => {
      unsubPlans();
      unsubActuals();
      unsubCats();
      unsubLimits();
      unsubSub();
      unsubPierre();
    };
  }, [user]);

  const isAdmin = useMemo(() => {
    return user?.email === ADMIN_EMAIL;
  }, [user]);

  const daysLeft = useMemo(() => {
    if (!subscription?.expiresAt) return 0;
    const diff = new Date(subscription.expiresAt).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }, [subscription]);

  const isPaywallActive = useMemo(() => {
    return !isAdmin && daysLeft <= 0 && subscription !== null;
  }, [isAdmin, daysLeft, subscription]);

  // Logout helper
  const handleLogout = async () => {
    setMobileMenuOpen(false);
    try {
      await signOut(auth);
    } catch (e) {
      console.error("Erro ao fazer logout:", e);
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-black text-green-500 font-sans">
        <Loader2 className="animate-spin" size={48} />
      </div>
    );
  }

  // Modo visitante: LandingPage ou Login/Cadastro
  if (!user) {
    if (showAuthForm) {
      return <Auth onBackToLanding={() => setShowAuthForm(false)} />;
    }
    return <LandingPage onStartAuth={() => setShowAuthForm(true)} />;
  }

  // Se a assinatura expirou, exibe Paywall para bloqueio
  if (isPaywallActive) {
    return <Paywall user={user} onLogout={handleLogout} />;
  }

  return (
    <div className="flex h-screen bg-[#020617] font-sans overflow-hidden text-slate-150">
      
      {/* DESKTOP SIDEBAR */}
      {!isMobile && (
        <aside className="w-64 bg-black border-r border-[#1e293b] flex flex-col z-20">
          <div className="p-6">
            <h1 className="text-2xl font-black text-white tracking-tighter">
              FinHub<span className="text-[#60a5fa]">V2</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">Gestão Orçamentária Familiar</p>
          </div>
          
          <nav className="flex-1 px-4 space-y-2 overflow-y-auto custom-scrollbar">
            <button 
              onClick={() => setCurrentTab('dashboard')} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-semibold cursor-pointer ${currentTab === 'dashboard' ? 'bg-[#1e293b] text-white' : 'text-slate-450 hover:bg-[#1e293b]/40 hover:text-white'}`}
            >
              <Activity size={18} className={currentTab === 'dashboard' ? 'text-[#60a5fa]' : 'text-slate-400'} />
              <span>Visão Geral & Alertas</span>
            </button>
            
            <button 
              onClick={() => setCurrentTab('budget')} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-semibold cursor-pointer ${currentTab === 'budget' ? 'bg-[#1e293b] text-white' : 'text-slate-450 hover:bg-[#1e293b]/40 hover:text-white'}`}
            >
              <Target size={18} className={currentTab === 'budget' ? 'text-[#60a5fa]' : 'text-slate-400'} />
              <span>Gastos Previstos</span>
            </button>
            
            <button 
              onClick={() => setCurrentTab('actual')} 
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-semibold cursor-pointer ${currentTab === 'actual' ? 'bg-[#1e293b] text-white' : 'text-slate-450 hover:bg-[#1e293b]/40 hover:text-white'}`}
            >
              <Wallet size={18} className={currentTab === 'actual' ? 'text-[#60a5fa]' : 'text-slate-400'} />
              <span>Lançamentos Reais</span>
            </button>
          </nav>
          
          <div className="border-t border-[#1e293b] flex flex-col justify-end">
            {isAdmin && (
              <div className="px-4 py-2 mt-2">
                <button 
                  onClick={() => setCurrentTab('admin')} 
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-semibold cursor-pointer ${currentTab === 'admin' ? 'bg-[#1e293b] text-red-405' : 'text-red-400 hover:bg-red-950/20'}`}
                >
                  <Shield size={18} />
                  <span>Painel Admin</span>
                </button>
              </div>
            )}
            
            <div className="px-4 py-2">
              <button 
                onClick={() => setCurrentTab('settings')} 
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-semibold cursor-pointer ${currentTab === 'settings' ? 'bg-[#1e293b] text-white' : 'text-slate-455 hover:bg-[#1e293b]/40 hover:text-white'}`}
              >
                <Settings size={18} className={currentTab === 'settings' ? 'text-[#60a5fa]' : 'text-slate-400'} />
                <span>Configurações</span>
              </button>
            </div>
            
            <div className="p-4 flex items-center justify-between border-t border-[#1e293b] mt-2 bg-slate-950/60">
              <div className="flex items-center space-x-3 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center text-[#60a5fa] font-bold border border-[#1e293b] text-xs flex-shrink-0">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="overflow-hidden">
                  <p className="text-sm font-medium text-white truncate max-w-28">{user.displayName || 'Usuário FinHub'}</p>
                </div>
              </div>
              <button onClick={handleLogout} className="text-slate-500 hover:text-red-400 p-2 transition-colors cursor-pointer" title="Fazer logout">
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* ÁREA DE CONTEÚDO PRINCIPAL COM GESTÃO RESPONSIVA */}
      <main className="flex-1 overflow-y-auto bg-[#020617] text-slate-100 relative custom-scrollbar flex flex-col justify-between">
        
        {/* MOBILE HEADER */}
        {isMobile && (
          <header className="bg-black border-b border-[#1e293b] p-4 flex justify-between items-center sticky top-0 z-30 shadow-md">
            <div className="flex items-center space-x-2">
              <Target className="text-[#60a5fa] w-6 h-6 animate-pulse" />
              <h1 className="text-lg font-black text-white tracking-tighter">
                FinHub<span className="text-[#60a5fa]">V2</span>
              </h1>
            </div>
            
            <div className="flex items-center space-x-2">
              <button 
                onClick={handleLogout} 
                className="text-slate-400 hover:text-red-400 bg-[#0f172a] p-2 rounded-lg border border-[#1e293b] transition-colors"
                title="Sair"
              >
                <LogOut size={16} />
              </button>
            </div>
          </header>
        )}

        {/* CONTAINER DO CONTEÚDO DAS ABAS */}
        <div className="p-4 md:p-8 flex-1">
          {currentTab === 'dashboard' && (
            <Dashboard 
              plannedTransactions={plannedTransactions}
              actualTransactions={actualTransactions}
              expenseCategories={expenseCategories}
              categoryLimits={categoryLimits}
            />
          )}

          {currentTab === 'budget' && (
            <BudgetManager 
              key="budget-tab"
              user={user}
              transactions={plannedTransactions}
              expenseCategories={expenseCategories}
              collectionName="plannedTransactions"
              title="Orçamento - Planejamento Mensal"
              subtitle="Gerencie seus gastos previstos e previsões automáticas de caixa."
              typeLabel="Previsto"
              newLabel="Nova Previsão"
              pierreApiKey={pierreApiKey}
            />
          )}

          {currentTab === 'actual' && (
            <BudgetManager 
              key="actual-tab"
              user={user}
              transactions={actualTransactions}
              expenseCategories={expenseCategories}
              collectionName="actualTransactions"
              title="Execução - Despesas Reais"
              subtitle="Registre o que efetivamente pagou ou recebeu ao longo de suas rotinas."
              typeLabel="Realizado"
              newLabel="Adicionar Despesa Real"
              mobileInputOnly={isMobile} // No mobile esconde os gráficos de faturamento pesado e abre direto o formulário de fluxo de caixa expresso!
              pierreApiKey={pierreApiKey}
            />
          )}

          {currentTab === 'settings' && (
            <SettingsPage 
              user={user}
              categories={expenseCategories}
              subscription={subscription}
              categoryLimits={categoryLimits}
              pierreApiKey={pierreApiKey}
            />
          )}

          {currentTab === 'admin' && isAdmin && (
            <AdminPanel />
          )}
        </div>

        {/* MOBILE FOOTER NAVIGATION BAR */}
        {isMobile && (
          <nav className="fixed bottom-0 left-0 right-0 bg-[#0f172a] border-t border-[#1e293b] flex justify-around p-3 pb-safe z-30 shadow-[0_-4px_15px_rgba(0,0,0,0.5)]">
            <button 
              onClick={() => setCurrentTab('dashboard')} 
              className={`flex flex-col items-center bg-transparent border-none ${currentTab === 'dashboard' ? 'text-[#60a5fa]' : 'text-slate-500'}`}
            >
              <Activity size={20} />
              <span className="text-[10px] mt-1 font-semibold">Dashboard</span>
            </button>
            
            <button 
              onClick={() => setCurrentTab('actual')} 
              className={`flex flex-col items-center bg-transparent border-none ${currentTab === 'actual' ? 'text-[#60a5fa]' : 'text-slate-500'}`}
            >
              <div className="bg-[#60a5fa]/10 p-1 rounded-full border border-[#60a5fa]/20 -mt-2">
                <Plus size={20} className="text-[#60a5fa]" />
              </div>
              <span className="text-[10px] mt-0.5 font-semibold">Lançar Reais</span>
            </button>
          </nav>
        )}

      </main>
    </div>
  );
}
