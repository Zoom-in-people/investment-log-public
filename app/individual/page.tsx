'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Star, RefreshCw, TrendingUp, Edit3, Trash2, Check, X } from 'lucide-react';
import Link from 'next/link';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#FF6B6B', '#4ECDC4'];

export default function IndividualPage() {
  const router = useRouter();
  const [holdings, setHoldings] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]); // 원본 거래 내역
  const [currentPrices, setCurrentPrices] = useState<{[key: string]: number}>({});
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [exchangeRate, setExchangeRate] = useState<number>(1);

  // 수정 모드 상태
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ date: '', symbol: '', price: '', quantity: '', memo: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/'); return; }

    fetch('/api/exchange').then(res=>res.json()).then(d=>setExchangeRate(d.rate||1));

    const { data: txData } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .eq('category', '개별') 
      .neq('type', '배당')
      .order('date', { ascending: false });

    if (txData) {
      setTransactions(txData);
      calculateHoldings(txData);
      
      const tickers = Array.from(new Set(txData.filter(t=>t.ticker).map(t=>t.ticker)));
      if(tickers.length > 0) {
        setLoadingPrice(true);
        fetch('/api/ticker/price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tickers })
        })
        .then(res => res.json())
        .then(data => {
          setCurrentPrices(data.prices || {});
          setLoadingPrice(false);
        });
      }
    }
  };

  const calculateHoldings = (txList: any[]) => {
    const summary: any = {};
    // ... (기존 집계 로직 동일) ...
    txList.forEach(t => {
      if (!summary[t.symbol]) {
        summary[t.symbol] = {
          symbol: t.symbol,
          ticker: t.ticker,
          currency: t.currency || 'KRW',
          quantity: 0,
          totalCost: 0,
        };
      }
      if (t.type === '매수') {
        summary[t.symbol].quantity += t.quantity;
        summary[t.symbol].totalCost += t.amount;
      } else if (t.type === '매도') {
        if (summary[t.symbol].quantity > 0) {
            const avgPrice = summary[t.symbol].totalCost / summary[t.symbol].quantity;
            summary[t.symbol].totalCost -= (avgPrice * t.quantity);
        }
        summary[t.symbol].quantity -= t.quantity;
      }
    });
    setHoldings(Object.values(summary).filter((h: any) => h.quantity > 0));
  };

  // 수정/삭제 핸들러
  const startEditing = (t: any) => {
    setEditingId(t.id);
    setEditForm({ date: t.date, symbol: t.symbol, price: String(t.price), quantity: String(t.quantity), memo: t.memo||'' });
  };
  const saveEdit = async (id: number) => {
    const numPrice = Number(editForm.price);
    const numQty = Number(editForm.quantity);
    const amount = numPrice * numQty;
    
    const { error } = await supabase.from('transactions')
      .update({ date: editForm.date, symbol: editForm.symbol, price: numPrice, quantity: numQty, amount, memo: editForm.memo })
      .eq('id', id);
    
    if (!error) { setEditingId(null); fetchData(); }
  };
  const deleteTransaction = async (id: number) => {
    if (!confirm('삭제하시겠습니까?')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) fetchData();
  };

  // 렌더링 데이터 가공
  let totalEvalKRW = 0;
  const processedHoldings = holdings.map(h => {
    const curPrice = currentPrices[h.ticker] || 0;
    const evalValue = curPrice * h.quantity;
    const rate = h.currency === 'USD' ? exchangeRate : 1;
    totalEvalKRW += (evalValue * rate);
    
    return {
      ...h,
      curPrice,
      evalValue,
      returnRate: h.totalCost > 0 ? ((evalValue - h.totalCost) / h.totalCost) * 100 : 0,
      evalValueKRW: evalValue * rate
    };
  });

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="bg-white p-2 rounded-full shadow-sm hover:bg-gray-100"><ArrowLeft size={24} /></Link>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Star className="text-yellow-500" fill="#EAB308"/> 개별 투자 포트폴리오
          </h1>
        </div>

        {/* 1. 상단 차트 (크게) */}
        <div className="bg-white p-6 rounded-2xl shadow-lg border-t-4 border-yellow-400">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-bold text-xl flex items-center gap-2"><TrendingUp/> 포트폴리오 비중</h2>
                <div className="text-right">
                    <div className="text-sm text-gray-500">총 평가 자산 (환산)</div>
                    <div className="text-2xl font-bold text-gray-900">{Math.round(totalEvalKRW).toLocaleString()}원</div>
                </div>
            </div>
            <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie 
                    data={processedHoldings} 
                    dataKey="evalValueKRW" 
                    nameKey="symbol" 
                    cx="50%" cy="50%" 
                    outerRadius={140} 
                    label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                    {processedHoldings.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value:any) => `${Math.round(value).toLocaleString()}원`} />
                    <Legend />
                </PieChart>
                </ResponsiveContainer>
            </div>
        </div>

        {/* 2. 보유 종목 현황 */}
        <div className="bg-white p-6 rounded-2xl shadow-sm">
            <h2 className="font-bold text-lg mb-4 text-gray-700">보유 종목 현황</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {processedHoldings.map((item, idx) => (
                    <div key={idx} className="border rounded-xl p-4 hover:bg-gray-50 transition-colors">
                        <div className="flex justify-between items-center mb-2">
                            <span className="font-bold text-lg text-gray-800">{item.symbol}</span>
                            <span className={`text-sm font-bold ${item.returnRate >= 0 ? 'text-red-500' : 'text-blue-500'}`}>{item.returnRate >= 0 ? '+' : ''}{item.returnRate.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between text-sm text-gray-600 mb-1">
                            <span>평가금</span>
                            <span className="font-bold">{item.currency === 'USD' ? '$' : ''}{item.evalValue.toLocaleString(undefined, {maximumFractionDigits:0})}{item.currency === 'KRW' ? '원' : ''}</span>
                        </div>
                        <div className="flex justify-between text-xs text-gray-400">
                            <span>{item.quantity}주</span>
                            <span>현재가 {item.curPrice.toLocaleString()}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>

        {/* 3. 거래 내역 수정 (추가됨 ⭐) */}
        <div className="bg-white p-6 rounded-2xl shadow-sm">
            <h2 className="font-bold text-lg mb-4 text-gray-700 flex justify-between">
                <span>거래 내역 수정</span>
                <span className="text-xs font-normal text-gray-400 mt-1">개별 건 수정 가능</span>
            </h2>
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-sm text-left min-w-[700px]">
                    <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                        <tr>
                            <th className="px-4 py-3">날짜</th>
                            <th className="px-4 py-3">종목</th>
                            <th className="px-4 py-3">구분</th>
                            <th className="px-4 py-3">가격</th>
                            <th className="px-4 py-3">수량</th>
                            <th className="px-4 py-3">메모</th>
                            <th className="px-4 py-3 text-center">관리</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {transactions.map((t) => (
                            <tr key={t.id} className="hover:bg-gray-50">
                                {editingId === t.id ? (
                                    <>
                                        <td className="px-2"><input type="date" value={editForm.date} onChange={e=>setEditForm({...editForm, date: e.target.value})} className="border rounded p-1 w-full"/></td>
                                        <td className="px-2"><input type="text" value={editForm.symbol} onChange={e=>setEditForm({...editForm, symbol: e.target.value})} className="border rounded p-1 w-full"/></td>
                                        <td className="px-4 py-3 text-gray-500">{t.type}</td>
                                        <td className="px-2"><input type="number" value={editForm.price} onChange={e=>setEditForm({...editForm, price: e.target.value})} className="border rounded p-1 w-full"/></td>
                                        <td className="px-2"><input type="number" value={editForm.quantity} onChange={e=>setEditForm({...editForm, quantity: e.target.value})} className="border rounded p-1 w-full"/></td>
                                        <td className="px-2"><input type="text" value={editForm.memo} onChange={e=>setEditForm({...editForm, memo: e.target.value})} className="border rounded p-1 w-full"/></td>
                                        <td className="px-2 text-center flex justify-center gap-1 py-3">
                                            <button onClick={()=>saveEdit(t.id)} className="bg-green-100 text-green-600 p-1 rounded"><Check size={16}/></button>
                                            <button onClick={()=>setEditingId(null)} className="bg-gray-100 text-gray-600 p-1 rounded"><X size={16}/></button>
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td className="px-4 py-3">{t.date}</td>
                                        <td className="px-4 py-3 font-bold">{t.symbol}</td>
                                        <td className={`px-4 py-3 font-bold ${t.type==='매수'?'text-red-500':'text-blue-500'}`}>{t.type}</td>
                                        <td className="px-4 py-3">{t.price.toLocaleString()}</td>
                                        <td className="px-4 py-3">{t.quantity}</td>
                                        <td className="px-4 py-3 text-gray-500 truncate max-w-[150px]">{t.memo}</td>
                                        <td className="px-4 py-3 text-center flex justify-center gap-2">
                                            <button onClick={()=>startEditing(t)} className="text-gray-400 hover:text-blue-600"><Edit3 size={16}/></button>
                                            <button onClick={()=>deleteTransaction(t.id)} className="text-gray-400 hover:text-red-600"><Trash2 size={16}/></button>
                                        </td>
                                    </>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>

      </div>
    </div>
  );
}