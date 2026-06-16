/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, doc, onSnapshot, writeBatch 
} from 'firebase/firestore';
import { AdminUserRegistry } from '../types';
import { Shield, Users, Trash2, Loader2, AlertTriangle } from 'lucide-react';

export default function AdminPanel() {
  const [usersList, setUsersList] = useState<AdminUserRegistry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Escuta em tempo real mudanças no registro de assinantes gerais
    const unsub = onSnapshot(collection(db, 'admin_registry'), (snapshot) => {
      const users = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      })) as AdminUserRegistry[];
      setUsersList(users);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admin_registry');
    });
    
    return () => unsub();
  }, []);

  const calculateDaysRemaining = (expiresAt: string) => {
    if (!expiresAt) return 0;
    const diff = new Date(expiresAt).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const handleRenew = async (uid: string, currentExpiry: string) => {
    const baseDate = new Date(currentExpiry).getTime() > Date.now() ? new Date(currentExpiry) : new Date();
    baseDate.setDate(baseDate.getDate() + 30);
    const newExpiry = baseDate.toISOString();

    try {
      // Atualiza no registro central de admin e na subscrição privada do respectivo usuário
      const batch = writeBatch(db);
      
      batch.update(doc(db, 'admin_registry', uid), { 
        expiresAt: newExpiry, 
        status: 'active' 
      });
      
      batch.update(doc(db, 'users', uid, 'subscription', 'info'), { 
        expiresAt: newExpiry, 
        status: 'active' 
      });
      
      await batch.commit();
      alert("Assinatura renovada com sucesso por 30 dias para o usuário!");
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `admin_registry/${uid}`);
    }
  };

  const handleDeleteUser = async (uid: string, name: string) => {
    if (window.confirm(`Tem CERTEZA ABSOLUTA que deseja remover o acesso de ${name}? O usuário será impossibilitado de entrar no sistema financeiro.`)) {
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'admin_registry', uid));
        
        batch.update(doc(db, 'users', uid, 'subscription', 'info'), { 
          status: 'deleted', 
          expiresAt: new Date().toISOString() 
        });
        
        await batch.commit();
        alert("Conta suspensa com sucesso!");
      } catch (e) {
        handleFirestoreError(e, OperationType.DELETE, `admin_registry/${uid}`);
      }
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-0 font-sans">
      <div>
        <h2 className="text-2xl font-bold text-white mb-1 flex items-center">
          <Shield className="mr-2 text-[#fb7185]" size={24} /> Painel de Controle de Administração
        </h2>
        <p className="text-slate-400 text-sm">Controle de renovações de assinaturas familiares da plataforma FinHub.</p>
      </div>

      <div className="bg-[#0f172a] border border-[#1e293b] rounded-3xl overflow-hidden shadow-lg">
        <div className="p-6 border-b border-[#1e293b] flex justify-between items-center bg-slate-950/40">
          <h3 className="text-white font-medium flex items-center text-sm">
            <Users size={18} className="mr-2 text-[#60a5fa]" /> Clientes Cadastrados
          </h3>
          <span className="bg-[#60a5fa]/10 text-[#60a5fa] px-3 py-10 rounded-full text-xs font-bold border border-[#60a5fa]/20 flex items-center h-6">
            Total: {usersList.length} usuários
          </span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs md:text-sm text-slate-300">
            <thead className="bg-slate-950/60 text-slate-500 uppercase text-[10px] tracking-wider border-b border-[#1e293b]/80">
              <tr>
                <th className="px-6 py-4 font-semibold">Nome Família</th>
                <th className="px-6 py-4 font-semibold">Endereço de E-mail</th>
                <th className="px-6 py-4 font-semibold">Status / Vigência</th>
                <th className="px-6 py-4 font-semibold text-right">Ações de Gestão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e293b]/50">
              {loading ? (
                <tr>
                   <td colSpan={4} className="text-center py-12">
                    <Loader2 className="animate-spin mx-auto text-slate-500" />
                  </td>
                </tr>
              ) : usersList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-12 text-slate-500">
                    Nenhum e-mail ou usuário cadastrado na base central.
                  </td>
                </tr>
              ) : (
                usersList.map((usr) => {
                  const daysRemaining = calculateDaysRemaining(usr.expiresAt);
                  const isExpired = daysRemaining <= 0;
                  return (
                    <tr key={usr.id} className="hover:bg-slate-950/20 transition-colors">
                      <td className="px-6 py-4 text-white font-semibold">{usr.name}</td>
                      <td className="px-6 py-4 font-mono text-slate-500">{usr.email}</td>
                      <td className="px-6 py-4">
                        {isExpired ? (
                          <span className="text-[#fb7185] font-bold bg-[#fb7185]/10 px-2.5 py-1 rounded-lg inline-flex items-center text-xs border border-[#fb7185]/20">
                            <AlertTriangle size={12} className="mr-1" /> Expirado ({Math.abs(daysRemaining)}d)
                          </span>
                        ) : (
                          <span className="text-[#4ade80] font-bold bg-[#4ade80]/10 px-2.5 py-1 rounded-lg inline-flex items-center text-xs border border-[#4ade80]/20">
                            Ativo ({daysRemaining} dias)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right space-x-2">
                        <button 
                          onClick={() => handleRenew(usr.id, usr.expiresAt)} 
                          className="px-3 py-1.5 bg-slate-950 hover:bg-[#60a5fa] hover:text-black text-slate-300 rounded-lg text-xs font-semibold border border-[#1e293b] hover:border-transparent transition-all cursor-pointer"
                        >
                          +30 Dias
                        </button>
                        <button 
                          onClick={() => handleDeleteUser(usr.id, usr.name)} 
                          className="p-1.5 bg-slate-950 hover:bg-[#fb7185]/10 text-slate-400 hover:text-[#fb7185] rounded-lg border border-[#1e293b] hover:border-[#fb7185]/25 transition-all inline-flex align-middle cursor-pointer"
                          title="Remover assinatura"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
