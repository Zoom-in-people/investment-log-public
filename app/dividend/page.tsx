'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import { ArrowLeft, DollarSign, Edit3, Trash2, Check, X, Coins, BarChart2 } from 'lucide-react';
import Link from 'next/link';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function DividendPage() {
  const router = useRouter();
  const [dividends, setDividends] = useState<any[]>([]);
  const [exchangeRate, setExchangeRate] = useState<number>(1);
  
  // 필터 상태
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedMonth, setSelectedMonth] = useState('All');

  // 수정 모드 상태
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ date: '', amount: '', currency: 'KRW', memo: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/'); return; }

    fetch('/api/exchange').then(res=>res.json()).then(d=>setExchangeRate(d.rate||1));

    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .eq('type', '배당') 
      .order('date', { ascending: false });

    if (!error) setDividends(data || []);
  };

  // --- 데이터 가공 ---
  
  // 1. 필터링된 목록
  const filteredList = dividends.filter(d => {
    const dYear = d.date.split('-')[0];
    const dMonth = d.date.split('-')[1];
    if (selectedYear !== 'All' && dYear !== selectedYear) return false;
    if (selectedMonth !== 'All' && dMonth !== selectedMonth) return false;
    return true;
  });

  // 2. 합계 계산 (전체 기준 vs 필터 기준 - 여기선 필터된 기준을 보여줌)
  const totalKRW = filteredList.filter(d => (!d.currency || d.currency === 'KRW')).reduce((acc, cur) => acc + cur.amount, 0);
  const totalUSD = filteredList.filter(d => d.currency === 'USD').reduce((acc, cur) => acc + cur.amount, 0);
  const grandTotalKRW = totalKRW + (totalUSD * exchangeRate);

  // 3. 차트용 데이터 (월별 합산)
  const chartMap: any = {};
  dividends.forEach(d => {
    const monthKey = d.date.slice(0, 7); // "2024-05"
    if (!chartMap[monthKey]) chartMap[monthKey] = 0;
    
    // 원화 환산해서 더하기
    const val = (d.currency === 'USD') ? d.amount * exchangeRate : d.amount;
    chartMap[monthKey] += val;
  });
  
  const chartData = Object.keys(chartMap).sort().map(key => ({
    date: key,
    amount: Math.round(chartMap[key])
  }));

  // 연도 목록 생성 (필터용)
  const years = Array.from(new Set(dividends.map(d => d.date.split('-')[0]))).sort().reverse();

  // --- 유틸리티 ---
  const formatNumber = (value: string) => {
    const num = value.replace(/[^0-9.]/g, '');
    if (!num) return '';
    return Number(num).toLocaleString();
  };

  // --- 핸들러 ---
  const startEditing = (item: any) => {
    setEditingId(item.id);
    setEditForm({ date: item.date, amount: item.amount.toLocaleString(), currency: item.currency || 'KRW', memo: item.memo || '' });
  };
  const saveEdit = async (id: number) => {
    const numAmount = Number(editForm.amount.replace(/,/g, ''));
    const { error } = await supabase.from('transactions').update({
        date: editForm.date, amount: numAmount, currency: editForm.currency, memo: editForm.memo
      }).eq('id', id);
    if (!error) { setEditingId(null); fetchData(); }
  };
  const deleteItem = async (id: number) => {
    if (!confirm('삭제하시겠습니까?')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) fetchData();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="bg-white p-2 rounded-full shadow-sm hover:bg-gray-100"><ArrowLeft size={24} /></Link>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><DollarSign className="text-purple-600"/> 배당금 관리</h1>
        </div>

        {/* 1. 월별 차트 (상단) */}
        <div className="bg-white p-6 rounded-2xl shadow-sm h-[300px]">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><BarChart2 className="text-blue-500"/> 월별 배당 흐름 (원화 환산)</h2>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false}/>
                    <XAxis dataKey="date" tick={{fontSize:12}} tickFormatter={(v)=>v.slice(2)}/>
                    <YAxis tickFormatter={(val)=>`${(val/10000).toFixed(0)}만`} width={50} tick={{fontSize:12}}/>
                    <Tooltip formatter={(value:any)=>`${value.toLocaleString()}원`}/>
                    <Bar dataKey="amount" fill="#8884d8" radius={[4, 4, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </div>

        {/* 2. 합계 요약 (통합) */}
        <div className="bg-indigo-600 p-6 rounded-2xl shadow-lg text-white">
            <div className="flex justify-between items-end mb-2">
                <div className="opacity-90 text-sm">총 합계 배당금 (환산)</div>
                <div className="text-xs bg-indigo-700 px-2 py-1 rounded">환율 {exchangeRate.toLocaleString()}원 적용</div>
            </div>
            <div className="text-4xl font-bold mb-4">{Math.round(grandTotalKRW).toLocaleString()}원</div>
            <div className="flex gap-4 border-t border-indigo-500 pt-3">
                <div className="flex items-center gap-2"><Coins size={16} className="text-indigo-200"/> 원화: {totalKRW.toLocaleString()}원</div>
                <div className="flex items-center gap-2"><DollarSign size={16} className="text-green-300"/> 달러: ${totalUSD.toLocaleString()}</div>
            </div>
        </div>

        {/* 3. 리스트 및 필터 */}
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
             <h2 className="font-bold text-gray-700">배당 내역</h2>
             <div className="flex gap-2">
                 <select value={selectedYear} onChange={e=>setSelectedYear(e.target.value)} className="border p-1.5 rounded text-sm">
                     <option value="All">전체 연도</option>
                     {years.map(y=><option key={y} value={y}>{y}년</option>)}
                 </select>
                 <select value={selectedMonth} onChange={e=>setSelectedMonth(e.target.value)} className="border p-1.5 rounded text-sm">
                     <option value="All">전체 월</option>
                     {Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=><option key={m} value={m}>{m}월</option>)}
                 </select>
             </div>
          </div>

          <div className="overflow-x-auto custom-scrollbar pb-2">
            <table className="w-full text-sm text-left min-w-[700px]">
              <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg">날짜</th>
                  <th className="px-4 py-3">출처</th>
                  <th className="px-4 py-3">종목</th>
                  <th className="px-4 py-3">통화</th>
                  <th className="px-4 py-3">금액(세후)</th>
                  <th className="px-4 py-3">메모</th>
                  <th className="px-4 py-3 rounded-r-lg text-center">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredList.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    {editingId === item.id ? (
                      <>
                        <td className="px-2 py-3"><input type="date" value={editForm.date} onChange={e => setEditForm({...editForm, date: e.target.value})} className="border rounded p-1 w-full"/></td>
                        <td className="px-2 py-3 text-gray-400 select-none">{item.category}</td>
                        <td className="px-2 py-3 text-gray-400 select-none font-bold">{item.symbol}</td>
                        <td className="px-2 py-3">
                           <select value={editForm.currency} onChange={e => setEditForm({...editForm, currency: e.target.value})} className="border rounded p-1">
                             <option value="KRW">KRW</option><option value="USD">USD</option>
                           </select>
                        </td>
                        <td className="px-2 py-3"><input type="text" value={editForm.amount} onChange={e => setEditForm({...editForm, amount: formatNumber(e.target.value)})} className="border rounded p-1 w-full font-bold text-right" /></td>
                        <td className="px-2 py-3"><input type="text" value={editForm.memo} onChange={e => setEditForm({...editForm, memo: e.target.value})} className="border rounded p-1 w-full"/></td>
                        <td className="px-2 py-3 text-center flex justify-center gap-2">
                          <button onClick={() => saveEdit(item.id)} className="bg-green-100 text-green-600 p-1 rounded"><Check size={16}/></button>
                          <button onClick={() => setEditingId(null)} className="bg-gray-100 text-gray-600 p-1 rounded"><X size={16}/></button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3">{item.date}</td>
                        <td className="px-4 py-3"><span className="bg-gray-100 px-2 py-1 rounded text-xs font-bold text-gray-600">{item.category}</span></td>
                        <td className="px-4 py-3 font-bold">{item.symbol}</td>
                        <td className="px-4 py-3 text-xs font-bold text-gray-400">{item.currency || 'KRW'}</td>
                        <td className={`px-4 py-3 font-bold text-right ${item.currency === 'USD' ? 'text-green-600' : 'text-slate-700'}`}>
                          {item.currency === 'USD' ? '$' : ''}{item.amount.toLocaleString()}{item.currency !== 'USD' ? '원' : ''}
                        </td>
                        <td className="px-4 py-3 text-gray-500 truncate max-w-[150px]">{item.memo}</td>
                        <td className="px-4 py-3 text-center flex justify-center gap-2">
                          <button onClick={() => startEditing(item)} className="text-gray-400 hover:text-blue-600"><Edit3 size={16}/></button>
                          <button onClick={() => deleteItem(item.id)} className="text-gray-400 hover:text-red-600"><Trash2 size={16}/></button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredList.length === 0 && <p className="text-center py-10 text-gray-400">해당 기간 배당 내역이 없습니다.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}