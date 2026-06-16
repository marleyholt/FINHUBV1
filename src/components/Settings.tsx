/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User, updatePassword, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { SubscriptionInfo } from '../types';
import { 
  CreditCard, Key, Settings, Tag, User as UserIcon, Plus, Trash2, 
  Loader2, Check, AlertCircle, DollarSign
} from 'lucide-react';

const PAYMENT_LINK = 'https://mpago.la/22QhzkR';

interface SettingsProps {
  user: User;
  categories: string[];
  subscription: SubscriptionInfo | null;
  categoryLimits: { [category: string]: number };
  pierreApiKey: string;
}

const calculateDaysRemaining = (expiresAt: string | undefined): number => {
  if (!expiresAt) return 0;
  const diff = new Date(expiresAt).getTime() - new Date().getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

export default function SettingsPage({
  user,
  categories,
  subscription,
  categoryLimits,
  pierreApiKey
}: SettingsProps) {
  const [newCat, setNewCat] = useState('');
  const [name, setName] = useState(user.displayName || 'Utilizador');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState({ text: '', type: '' });
  const [loadingProfile, setLoadingProfile] = useState(false);
  
  const [localPierreKey, setLocalPierreKey] = useState(pierreApiKey);
  const [savingPierre, setSavingPierre] = useState(false);

  // Armazena limites locais temporários específicos das categorias
  const [localLimits, setLocalLimits] = useState<{ [cat: string]: string }>({});

  const daysLeft = calculateDaysRemaining(subscription?.expiresAt);

  // Inicializa limites locais baseado nas props vindas do banco
  useEffect(() => {
    const limitsMap: { [cat: string]: string } = {};
    categories.forEach(cat => {
      limitsMap[cat] = categoryLimits[cat] ? String(categoryLimits[cat]) : '';
    });
    setLocalLimits(limitsMap);
  }, [categories, categoryLimits]);

  useEffect(() => {
    setLocalPierreKey(pierreApiKey);
  }, [pierreApiKey]);

  const handleSavePierreKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPierre(true);
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'pierre'), { apiKey: localPierreKey.trim() });
      setMsg({ text: 'Chave de API Pierre IA atualizada no banco privado!', type: 'success' });
      setTimeout(() => setMsg({ text: '', type: '' }), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/settings/pierre`);
    } finally {
      setSavingPierre(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCat = newCat.trim();
    if (cleanCat && !categories.includes(cleanCat)) {
      const updatedCats = [...categories, cleanCat];
      try {
        await setDoc(doc(db, 'users', user.uid, 'settings', 'categories'), { list: updatedCats });
        setNewCat('');
        setMsg({ text: 'Categoria adicionada com sucesso!', type: 'success' });
        setTimeout(() => setMsg({ text: '', type: '' }), 2500);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/settings/categories`);
      }
    }
  };

  const handleDeleteCategory = async (catToRemove: string) => {
    if (!window.confirm(`Tem certeza de que deseja apagar a categoria "${catToRemove}"? Lançamentos ligados a ela não serão alterados.`)) return;
    const updatedCats = categories.filter(c => c !== catToRemove);
    
    // Deleta do limite local correspondente
    const updatedLimits = { ...categoryLimits };
    delete updatedLimits[catToRemove];

    try {
      const batchRef = doc(db, 'users', user.uid, 'settings', 'categories');
      await setDoc(batchRef, { list: updatedCats });

      const limitsDocRef = doc(db, 'users', user.uid, 'settings', 'limits');
      await setDoc(limitsDocRef, { limits: updatedLimits });

      setMsg({ text: 'Categoria removida com sucesso!', type: 'success' });
      setTimeout(() => setMsg({ text: '', type: '' }), 2500);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/settings/categories`);
    }
  };

  // Salva o limite de gastos para todas as categorias preenchidas
  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLimits: { [cat: string]: number } = {};
    
    categories.forEach(cat => {
      const val = parseFloat(localLimits[cat]);
      parsedLimits[cat] = !isNaN(val) && val >= 0 ? val : 0;
    });

    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'limits'), { limits: parsedLimits });
      setMsg({ text: 'Limites de gastos atualizados e ativados no dashboard!', type: 'success' });
      setTimeout(() => setMsg({ text: '', type: '' }), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/settings/limits`);
    }
  };

  const handleLimitChange = (cat: string, val: string) => {
    setLocalLimits({
      ...localLimits,
      [cat]: val
    });
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingProfile(true);
    setMsg({ text: 'Fazendo atualizações de perfil...', type: 'info' });
    try {
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: name });
        if (password) {
          await updatePassword(auth.currentUser, password);
          setPassword('');
        }
        setMsg({ text: 'Seus dados de perfil foram atualizados com sucesso!', type: 'success' });
        setTimeout(() => setMsg({ text: '', type: '' }), 3000);
      }
    } catch (error: any) {
      console.error(error);
      setMsg({ text: 'Erro ao redefinir seus dados. Certifique-se de que sua nova senha possua pelo menos 6 caracteres.', type: 'error' });
    } finally {
      setLoadingProfile(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-24 md:pb-0 font-sans">
      <div>
        <h2 className="text-2xl font-bold text-white mb-1">Configurações Gerais</h2>
        <p className="text-slate-400 text-sm">Faça o gerenciamento da sua carteira familiar e ajuste os limites de gastos.</p>
      </div>

      {/* PAINEL DE ASSINATURA */}
      <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden shadow-lg">
        <div className="absolute top-0 left-0 w-32 h-32 bg-[#60a5fa]/5 rounded-full blur-2xl pointer-events-none" />
        <div className="z-10">
          <h3 className="text-white font-bold flex items-center mb-1 text-sm">
            <CreditCard size={18} className="mr-2 text-[#60a5fa]" /> Plano e Controle de Cobrança
          </h3>
          <p className="text-xs text-slate-400">
            Acesso administrativo expira em: 
            <strong className={`ml-1 ${daysLeft > 5 ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
              {daysLeft > 0 ? `${daysLeft} dias restantes` : 'Expirado / Trial encerrado'}
            </strong>
          </p>
        </div>
        <a 
          href={PAYMENT_LINK} 
          target="_blank" 
          rel="noreferrer" 
          className="bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white text-xs font-bold py-3 px-6 rounded-xl transition-colors cursor-pointer no-underline z-10"
        >
          Minha Renovação Mensal
        </a>
      </div>

      {msg.text && (
        <div className={`p-4 rounded-xl text-sm border flex items-center ${msg.type === 'error' ? 'bg-[#fb7185]/10 border-[#fb7185]/25 text-[#fb7185]' : msg.type === 'info' ? 'bg-slate-900 border-[#1e293b] text-slate-300' : 'bg-[#4ade80]/15 border-[#4ade80]/20 text-[#4ade80]'}`}>
          <AlertCircle size={16} className="mr-2 flex-shrink-0" />
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* COLUNA ESQUERDA: PERFIL E PIERRE IA */}
        <div className="space-y-8 lg:col-span-1">
          {/* EDITAR SEU PERFIL */}
          <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl h-fit shadow-lg">
            <h3 className="text-white font-bold mb-6 flex items-center text-sm border-b border-[#1e293b] pb-3">
              <UserIcon size={18} className="mr-2 text-[#60a5fa]" /> Perfil de Usuário
            </h3>
            
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label htmlFor="displayname-input" className="block text-[11px] text-slate-500 font-semibold mb-1 uppercase tracking-wider">Nome de Exibição</label>
                <input 
                  id="displayname-input"
                  type="text" 
                  required 
                  value={name} 
                  onChange={e => setName(e.target.value)} 
                  className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none" 
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 font-semibold mb-1 uppercase tracking-wider">E-mail de Login (Imutável)</label>
                <input 
                  type="email" 
                  disabled 
                  value={user.email || ''} 
                  className="w-full bg-slate-950 border border-[#1e293b] text-slate-500 rounded-xl p-3 text-sm cursor-not-allowed outline-none" 
                />
              </div>
              
              <div className="pt-4 border-t border-[#1e293b]">
                <h4 className="text-sm font-bold text-white mb-4 flex items-center">
                  <Key size={16} className="mr-2 text-slate-400" /> Segurança de Acesso
                </h4>
                <label htmlFor="newpassword-input" className="block text-[11px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">Redefinir Nova Senha</label>
                <input 
                  id="newpassword-input"
                  type="password" 
                  minLength={6} 
                  placeholder="Deixe em branco para não alterar" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none" 
                />
              </div>

              <button 
                type="submit" 
                disabled={loadingProfile}
                className="w-full bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white text-xs font-bold py-3 rounded-xl transition-colors mt-4 flex items-center justify-center cursor-pointer"
              >
                {loadingProfile ? <Loader2 className="animate-spin mr-2" size={14} /> : <Check size={14} className="mr-2" />}
                Salvar Alterações
              </button>
            </form>
          </div>

          {/* INTEGRACAO PIERRE IA */}
          <div className="bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl h-fit shadow-lg block">
            <h3 className="text-white font-bold mb-4 flex items-center text-sm border-b border-[#1e293b] pb-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#60a5fa] animate-pulse mr-2"></span>
              Integração Pierre IA
            </h3>
            <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
              Configure seu token da API do Pierre IA para ativar os lançamentos expressos por linguagem natural. Seus textos e comandos serão interpretados de forma inteligente pela IA do Pierre para gerar lançamentos estruturados de gastos e receitas.
            </p>
            
            <form onSubmit={handleSavePierreKey} className="space-y-4">
              <div>
                <label htmlFor="pierrekey-input" className="block text-[11px] text-slate-500 font-semibold mb-1 uppercase tracking-wider">Sua API Key do Pierre IA</label>
                <input 
                  id="pierrekey-input"
                  type="password" 
                  placeholder="Insira sua chave sk-..." 
                  value={localPierreKey} 
                  onChange={e => setLocalPierreKey(e.target.value)} 
                  className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 text-sm focus:border-[#60a5fa] outline-none font-mono" 
                />
              </div>
              
              <button 
                type="submit" 
                disabled={savingPierre}
                className="w-full bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white text-xs font-bold py-3.5 rounded-xl transition-colors mt-2 flex items-center justify-center cursor-pointer shadow-md"
              >
                {savingPierre ? <Loader2 className="animate-spin mr-2" size={14} /> : <Check size={14} className="mr-2" />}
                Salvar Token Pierre IA
              </button>
            </form>
          </div>
        </div>

        {/* CONTROLE DE CATEGORIAS E SEUS LIMITES */}
        <div className="lg:col-span-2 bg-[#0f172a] border border-[#1e293b] p-6 rounded-3xl h-fit space-y-6 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#1e293b] pb-3">
            <h3 className="text-white font-bold flex items-center text-sm">
              <Tag size={18} className="mr-2 text-[#60a5fa]" />
              Gestão de Categorias e Limites Mensais
            </h3>
          </div>

          {/* Adicionar categoria */}
          <form onSubmit={handleAddCategory} className="flex space-x-2 bg-slate-950 border border-[#1e293b] rounded-xl p-1">
            <input 
              type="text" 
              placeholder="Digite um nome (Ex: PetShop, TV a Cabo)..." 
              value={newCat} 
              onChange={e => setNewCat(e.target.value)} 
              className="flex-1 bg-transparent text-white px-3 py-2 text-sm outline-none placeholder:text-slate-600" 
            />
            <button 
              type="submit" 
              className="bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white px-4 py-2 rounded-lg transition-colors flex items-center text-xs font-bold cursor-pointer"
            >
              <Plus size={16} className="mr-1" /> Criar Categoria
            </button>
          </form>

          {/* Listagem de categorias e limits */}
          <form onSubmit={handleSaveLimits} className="space-y-4">
            <div className="bg-slate-950/40 border border-[#1e293b] rounded-2xl max-h-[350px] overflow-y-auto custom-scrollbar pr-2 p-1 divide-y divide-[#1e293b]">
              {categories.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-10">Crie sua primeira categoria no campo acima.</p>
              ) : (
                categories.map((cat) => (
                  <div key={cat} className="flex flex-col sm:flex-row justify-between items-start sm:items-center py-3.5 px-2 gap-3">
                    <div className="flex items-center space-x-2">
                       <button 
                        type="button"
                        onClick={() => handleDeleteCategory(cat)} 
                        className="text-slate-550 hover:text-[#fb7185] p-2 hover:bg-[#fb7185]/10 rounded-lg transition-all cursor-pointer border border-transparent hover:border-[#fb7185]/20"
                        title={`Deletar categoria ${cat}`}
                      >
                        <Trash2 size={14} />
                      </button>
                      <span className="text-sm font-semibold text-white">{cat}</span>
                    </div>

                    <div className="flex items-center space-x-2 bg-slate-950 border border-[#1e293b] rounded-lg p-1 w-full sm:w-auto">
                      <DollarSign size={14} className="text-slate-500 ml-1.5" />
                      <input 
                        type="number"
                        placeholder="Sem Limite"
                        value={localLimits[cat] || ''}
                        onChange={(e) => handleLimitChange(cat, e.target.value)}
                        className="bg-transparent text-white font-mono text-xs p-1 outline-none w-full sm:w-28 text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            {categories.length > 0 && (
              <div className="flex justify-end pt-2 border-t border-[#1e293b]">
                <button 
                  type="submit" 
                  className="bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white text-xs font-bold py-3 px-6 rounded-xl transition-colors cursor-pointer"
                >
                  Salvar Limites de Gastos 
                </button>
              </div>
            )}
          </form>
        </div>

      </div>
    </div>
  );
}
