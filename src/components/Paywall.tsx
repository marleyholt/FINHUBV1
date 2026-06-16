/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, Lock, Trash2, CreditCard } from 'lucide-react';
import { User } from 'firebase/auth';

const PAYMENT_LINK = 'https://mpago.la/22QhzkR';

interface PaywallProps {
  user: User;
  onLogout: () => void;
}

export default function Paywall({ user, onLogout }: PaywallProps) {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#020617] p-4 relative overflow-hidden font-sans">
      
      {/* GLOW DE BLOQUEIO */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#fb7185]/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
      
      <div className="w-full max-w-lg bg-[#0f172a] border border-[#1e293b] p-8 rounded-3xl shadow-2xl relative z-10 text-center">
        <div className="w-16 h-16 bg-[#fb7185]/10 text-[#fb7185] rounded-full flex items-center justify-center mx-auto mb-6 border border-[#fb7185]/20">
          <AlertTriangle size={32} />
        </div>
        
        <h1 className="text-2xl font-black text-white mb-2">Sua Assinatura Expirou</h1>
        
        <p className="text-slate-400 text-sm mb-6 leading-relaxed">
          Olá, <strong className="text-white">{user.displayName || 'membro FinHub'}</strong>. O período de testes ou de assinatura ativa da sua conta terminou. 
          Renove seu acesso para continuar gerenciando sua vida financeira e manter o orçamento doméstico sob controle absoluto.
        </p>
        
        <div className="bg-slate-950/40 p-4 rounded-2xl border border-[#1e293b] mb-6 text-left text-sm text-slate-300 space-y-2.5">
          <p className="flex items-center">
            <Lock size={14} className="mr-2 text-[#60a5fa] flex-shrink-0" /> Seus dados cadastrados estão totalmente criptografados e preservados.
          </p>
          <p className="flex items-center text-[#fb7185]">
            <Trash2 size={14} className="mr-2 text-[#fb7185] flex-shrink-0" /> Atenção: Contas inativas por mais de 30 dias poderão ser apagadas do servidor.
          </p>
        </div>
        
        <a 
          href={PAYMENT_LINK} 
          target="_blank" 
          rel="noreferrer" 
          className="w-full bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#1e293b]/50 text-white font-bold py-3.5 rounded-xl transition-all flex items-center justify-center mb-4 cursor-pointer no-underline text-base"
        >
          <CreditCard size={18} className="mr-2" /> Renovar Assinatura Agora
        </a>
        
        <button 
          onClick={onLogout} 
          className="text-sm text-slate-500 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
        >
          Sair da minha Conta
        </button>
      </div>
    </div>
  );
}
