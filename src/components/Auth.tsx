/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  updateProfile 
} from 'firebase/auth';
import { doc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Lock, Loader2, ArrowLeft } from 'lucide-react';

const INITIAL_CATEGORIES = ['Habitação', 'Alimentação', 'Lazer', 'Transporte', 'Saúde', 'Educação', 'Outros'];
const PAYMENT_LINK = 'https://mpago.la/2qMAkeh';

interface AuthProps {
  onBackToLanding: () => void;
}

export default function Auth({ onBackToLanding }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, formData.email, formData.password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
        const uid = userCredential.user.uid;

        try {
          await updateProfile(userCredential.user, { displayName: formData.name });
          
          // Criar configuração inicial no Firestore via batch
          const batch = writeBatch(db);
          
          // Categorias iniciais
          batch.set(doc(db, 'users', uid, 'settings', 'categories'), { list: INITIAL_CATEGORIES });
          
          // Limites iniciais (vazio ou 0)
          const initialLimits: { [key: string]: number } = {};
          INITIAL_CATEGORIES.forEach(cat => {
            initialLimits[cat] = 0; // 0 significa ilimitado ou sem limite cadastrado
          });
          batch.set(doc(db, 'users', uid, 'settings', 'limits'), { limits: initialLimits });

          // Expira em 3 dias
          const trialExpiry = new Date();
          trialExpiry.setDate(trialExpiry.getDate() + 3);
          const trialExpiryISO = trialExpiry.toISOString();

          // Subscrição local
          batch.set(doc(db, 'users', uid, 'subscription', 'info'), {
            status: 'active',
            expiresAt: trialExpiryISO,
            plan: 'trial'
          });

          // Registro central para o admin gerenciar
          batch.set(doc(db, 'admin_registry', uid), {
            name: formData.name,
            email: formData.email,
            expiresAt: trialExpiryISO,
            status: 'active',
            createdAt: new Date().toISOString()
          });

          await batch.commit();
        } catch (firestoreErr) {
          console.error("Erro ao estruturar banco de dados da conta:", firestoreErr);
        }
      }
    } catch (err: any) {
      console.error(err);
      let errMsg = 'Ocorreu um erro ao realizar a autenticação.';
      if (err.code === 'auth/email-already-in-use') {
        errMsg = 'Este e-mail já está em uso. Tente fazer login.';
      } else if (err.code === 'auth/invalid-credential') {
        errMsg = 'E-mail ou senha incorretos.';
      } else if (err.code === 'auth/weak-password') {
        errMsg = 'A senha precisa ter pelo menos 6 caracteres.';
      } else if (err.code === 'auth/invalid-email') {
        errMsg = 'Por favor, insira um endereço de e-mail válido.';
      }
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#020617] p-4 relative font-sans">
      <button 
        onClick={onBackToLanding}
        className="absolute top-6 left-6 text-slate-400 hover:text-white transition-colors flex items-center text-sm font-medium"
      >
        <ArrowLeft size={16} className="mr-2" /> Voltar ao Início
      </button>

      <div className="w-full max-w-md bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl shadow-2xl relative">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black text-white tracking-tighter mb-2">
            FIN<span className="text-[#60a5fa]">HUB</span>
          </h1>
          <p className="text-slate-400 text-sm">
            {isLogin ? 'Faça login para gerenciar suas contas familiarmente' : 'Crie sua conta para planejar suas economias'}
          </p>
        </div>

        {error && (
          <div className="bg-[#fb7185]/10 border border-[#fb7185]/20 text-[#fb7185] text-sm p-4 rounded-xl mb-4 text-center">
            {error}
          </div>
        )}

        {!isLogin && (
          <div className="bg-[#60a5fa]/10 border border-[#60a5fa]/20 p-4 rounded-xl mb-6 text-sm text-[#60a5fa] text-center">
            Cadastre-se hoje e ganhe <strong>3 dias de avaliação grátis</strong> com acesso completo.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label htmlFor="name-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Nome Completo</label>
              <input 
                id="name-input"
                type="text" 
                required 
                value={formData.name} 
                onChange={e => setFormData({ ...formData, name: e.target.value })} 
                className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 focus:border-[#60a5fa] focus:outline-none text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="email-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Endereço de E-mail</label>
            <input 
              id="email-input"
              type="email" 
              required 
              value={formData.email} 
              onChange={e => setFormData({ ...formData, email: e.target.value })} 
              className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 focus:border-[#60a5fa] focus:outline-none text-sm"
            />
          </div>

          <div>
            <label htmlFor="password-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Senha</label>
            <input 
              id="password-input"
              type="password" 
              required 
              minLength={6}
              placeholder="Mínimo de 6 caracteres"
              value={formData.password} 
              onChange={e => setFormData({ ...formData, password: e.target.value })} 
              className="w-full bg-slate-950 border border-[#1e293b] text-white rounded-xl p-3 focus:border-[#60a5fa] focus:outline-none text-sm"
            />
          </div>

          <button 
            type="submit" 
            disabled={loading} 
            className="w-full bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl transition-all flex items-center justify-center mt-6 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <>
                <Lock size={18} className="mr-2" /> 
                {isLogin ? 'Entrar com Segurança' : 'Criar Conta Gratuita'}
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center space-y-3">
          <button 
            onClick={() => { 
              setIsLogin(!isLogin); 
              setError(''); 
              setFormData({ name: '', email: '', password: '' }); 
            }} 
            className="text-sm text-[#60a5fa] hover:text-[#60a5fa]/80 block w-full bg-transparent border-none cursor-pointer"
          >
            {isLogin ? 'Não possui uma conta? Cadastre-se' : 'Já possui uma conta? Faça Login'}
          </button>
          
          {!isLogin && (
            <a 
              href={PAYMENT_LINK} 
              target="_blank" 
              rel="noreferrer" 
              className="text-xs text-slate-500 hover:text-slate-300 underline block mt-4"
            >
              Quer realizar o pagamento da mensalidade diretamente?
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
