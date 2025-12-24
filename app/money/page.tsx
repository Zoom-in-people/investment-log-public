'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Wallet, Edit3, Trash2, Check, X, DollarSign, Coins } from 'lucide-react';
import Link from 'next/link';

export default function MoneyPage() {
  const router = useRouter();
  const [history, setHistory] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ date: '', type: '', currency: 'KRW', amount: '', memo: '' });

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/'); return; }

    const { data, error } = await supabase
      .from('capital_history')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false });

    if (!error) setHistory(data || []);
  };

  // 통화별 원금 계산
  const totalKRW = history.filter(h => h.currency === 'KRW').reduce((acc, cur) => cur.type === '입금' ? acc + cur.amount : acc - cur.amount, 0);
  const totalUSD = history.filter(h => h.currency === 'USD').reduce((acc, cur) => cur.type === '입금' ? acc + cur.amount : acc - cur.amount, 0);

  const startEditing = (item: any) => {
    setEditingId(item.id);
    setEditForm({ 
      date: item.date, 
      type: item.type, 
      currency: item.currency || 'KRW', // 기존 데이터가 없으면 KRW로
      amount: item.amount, 
      memo: item.memo || '' 
    });
  };

  const saveEdit = async (id: number) => {
    const { error } = await supabase.from('capital_history').update({
      date: editForm.date, 
      type: editForm.type, 
      currency: editForm.currency,
      amount: Number(editForm.amount), 
      memo: editForm.memo
    }).eq('id', id);
    if (!error) { setEditingId(null); fetchHistory(); }
  };

  const deleteItem = async (id: number) => {
    if (!confirm('삭제하시겠습니까?')) return;
    const { error } = await supabase.from('capital_history').delete().eq('id', id);
    if (!error) fetchHistory();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="bg-white p-2 rounded-full shadow-sm hover:bg-gray-100"><ArrowLeft size={24} /></Link>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Wallet className="text-blue-600"/> 입출금(원금) 관리</h1>
        </div>

        {/* 요약 카드 (KRW / USD 분리) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-2xl shadow-md border-l-4 border-slate-600">
            <div className="flex items-center gap-2 text-slate-500 mb-2"><Coins size={20}/> 원화 투자 원금</div>
            <div className="text-2xl font-bold text-slate-800">{totalKRW.toLocaleString()}원</div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-md border-l-4 border-green-600">
            <div className="flex items-center gap-2 text-green-600 mb-2"><DollarSign size={20}/> 달러 투자 원금</div>
            <div className="text-2xl font-bold text-green-800">${totalUSD.toLocaleString()}</div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm">
          <h2 className="font-bold mb-4">입출금 내역</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[600px]">
              <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">날짜</th>
                  <th className="px-4 py-3">구분</th>
                  <th className="px-4 py-3">통화</th>
                  <th className="px-4 py-3">금액</th>
                  <th className="px-4 py-3">메모</th>
                  <th className="px-4 py-3 text-center">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    {editingId === item.id ? (
                      <>
                        <td className="px-2 py-3"><input type="date" value={editForm.date} onChange={e=>setEditForm({...editForm, date: e.target.value})} className="border rounded p-1 w-full"/></td>
                        <td className="px-2 py-3">
                          <select value={editForm.type} onChange={e=>setEditForm({...editForm, type: e.target.value})} className="border rounded p-1">
                            <option value="입금">입금</option><option value="출금">출금</option>
                          </select>
                        </td>
                        <td className="px-2 py-3">
                          <select value={editForm.currency} onChange={e=>setEditForm({...editForm, currency: e.target.value})} className="border rounded p-1 font-bold">
                            <option value="KRW">KRW (₩)</option><option value="USD">USD ($)</option>
                          </select>
                        </td>
                        <td className="px-2 py-3"><input type="number" value={editForm.amount} onChange={e=>setEditForm({...editForm, amount: e.target.value})} className="border rounded p-1 w-full"/></td>
                        <td className="px-2 py-3"><input type="text" value={editForm.memo} onChange={e=>setEditForm({...editForm, memo: e.target.value})} className="border rounded p-1 w-full"/></td>
                        <td className="px-2 py-3 text-center flex justify-center gap-2">
                          <button onClick={()=>saveEdit(item.id)} className="bg-green-100 text-green-600 p-1 rounded"><Check size={16}/></button>
                          <button onClick={()=>setEditingId(null)} className="bg-gray-100 text-gray-600 p-1 rounded"><X size={16}/></button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3">{item.date}</td>
                        <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-bold ${item.type === '입금' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>{item.type}</span></td>
                        <td className="px-4 py-3 font-bold text-gray-500">{item.currency || 'KRW'}</td>
                        <td className="px-4 py-3 font-bold">
                          {item.currency === 'USD' ? '$' : ''}{item.amount.toLocaleString()}{item.currency === 'KRW' || !item.currency ? '원' : ''}
                        </td>
                        <td className="px-4 py-3 text-gray-500">{item.memo}</td>
                        <td className="px-4 py-3 text-center flex justify-center gap-2">
                          <button onClick={()=>startEditing(item)} className="text-gray-400 hover:text-blue-600"><Edit3 size={16}/></button>
                          <button onClick={()=>deleteItem(item.id)} className="text-gray-400 hover:text-red-600"><Trash2 size={16}/></button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {history.length === 0 && <p className="text-center py-10 text-gray-400">내역이 없습니다. 대시보드에서 추가해주세요.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}