'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { ArrowLeft, PlusCircle, Trash2, DollarSign, TrendingUp, BarChart3 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from 'recharts';

type Transaction = {
  id: number;
  date: string;
  type: string;
  ticker: string;
  price: number;
  quantity: number;
  total_amount: number;
  note?: string;
};

export default function SCHDPage() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  // 입력 폼
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0],
    type: '배당', // 기본값 배당
    ticker: 'SCHD',
    amount: '', // 배당금액 or 주당가격
    quantity: '', // 수량 (배당일 땐 1로 처리하거나 생략 가능하지만 여기선 입력받음)
  });

  // 1. 데이터 가져오기 (SCHD 관련 거래 OR 모든 배당 내역)
  const fetchData = useCallback(async () => {
    // 쿼리: ticker가 SCHD 이거나 type이 배당인 것들
    const { data } = await supabase
      .from('transactions')
      .select('*')
      .or('ticker.eq.SCHD,type.eq.배당') 
      .order('date', { ascending: true });

    if (data) setTransactions(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 저장 함수
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.amount) return;

    // 배당 입력일 경우 수량이 없으면 1로 취급, 매수일 경우 입력값 사용
    const qty = form.quantity ? Number(form.quantity) : 1; 
    const price = Number(form.amount); 
    // 배당금이면 total_amount가 곧 입력금액, 매수면 단가*수량
    const total = form.type === '배당' ? price : price * qty; 

    const { error } = await supabase.from('transactions').insert([{
      user_id: (await supabase.auth.getUser()).data.user?.id,
      date: form.date,
      type: form.type,
      ticker: form.ticker.toUpperCase(),
      strategy: 'SCHD_모으기', // 전략 태그 자동 설정
      price: price, 
      quantity: qty,
      total_amount: total,
    }]);

    if (!error) {
      fetchData();
      setForm({ ...form, amount: '', quantity: '' });
    } else {
      alert('저장 실패: ' + error.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('삭제하시겠습니까?')) {
      await supabase.from('transactions').delete().eq('id', id);
      fetchData();
    }
  };

  // --- 📊 배당 및 자산 분석 로직 ---
  const analysis = useMemo(() => {
    let totalDividends = 0; // 누적 배당금
    let schdQty = 0; // SCHD 보유수량
    let schdInvested = 0; // SCHD 투자원금
    
    // 월별 배당금 집계 (차트용)
    const monthlyMap: {[key: string]: number} = {};

    transactions.forEach(t => {
      // 1. SCHD 매수/매도 계산
      if (t.ticker === 'SCHD') {
        if (t.type === '매수') {
          schdQty += t.quantity;
          schdInvested += t.total_amount;
        } else if (t.type === '매도') {
          schdQty -= t.quantity;
          schdInvested -= t.total_amount;
        }
      }

      // 2. 배당금 계산 (모든 종목의 배당 포함)
      if (t.type === '배당') {
        totalDividends += t.total_amount;
        // 날짜에서 'YYYY-MM' 추출
        const monthKey = t.date.substring(0, 7); 
        monthlyMap[monthKey] = (monthlyMap[monthKey] || 0) + t.total_amount;
      }
    });

    // 차트 데이터 변환 (날짜순 정렬)
    const chartData = Object.keys(monthlyMap).sort().map(key => ({
      date: key,
      amount: monthlyMap[key]
    }));

    // SCHD 평단가
    const schdAvg = schdQty > 0 ? schdInvested / schdQty : 0;

    return { totalDividends, schdQty, schdAvg, chartData };
  }, [transactions]);

  if (loading) return <div className="p-10 text-center">로딩 중...</div>;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* 헤더 */}
        <div className="flex items-center justify-between">
          <button onClick={() => router.push('/dashboard')} className="flex items-center text-gray-500 hover:text-black">
            <ArrowLeft className="w-5 h-5 mr-1"/> 대시보드로
          </button>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-green-600"/> 배당 & SCHD 기록
          </h1>
        </div>

        {/* 1. 요약 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-green-100">
            <p className="text-sm text-gray-500 mb-1">총 누적 배당금</p>
            <p className="text-3xl font-bold text-green-600">${analysis.totalDividends.toLocaleString()}</p>
            <p className="text-xs text-gray-400 mt-2">제 2의 월급 만들기</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border">
            <p className="text-sm text-gray-500 mb-1">SCHD 보유 수량</p>
            <p className="text-3xl font-bold text-slate-700">{analysis.schdQty}주</p>
            <p className="text-xs text-gray-400 mt-2">평단가: ${analysis.schdAvg.toFixed(2)}</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border">
            <p className="text-sm text-gray-500 mb-1">월 평균 배당금</p>
            <p className="text-3xl font-bold text-indigo-600">
              ${analysis.chartData.length > 0 ? (analysis.totalDividends / analysis.chartData.length).toFixed(1) : 0}
            </p>
            <p className="text-xs text-gray-400 mt-2">최근 {analysis.chartData.length}개월 기준</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 2. 월별 배당 차트 */}
          <div className="bg-white p-6 rounded-xl shadow-sm border lg:col-span-2 h-96 flex flex-col">
            <h3 className="font-bold text-gray-700 mb-6 flex items-center">
              <BarChart3 className="w-5 h-5 mr-2 text-indigo-500"/> 월별 배당금 추이
            </h3>
            <div className="flex-1 w-full">
               {analysis.chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analysis.chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false}/>
                    <XAxis dataKey="date" tick={{fontSize: 12}} />
                    <YAxis tickFormatter={(value) => `$${value}`}/>
                    <Tooltip formatter={(value:any) => `$${value.toLocaleString()}`} cursor={{fill: 'transparent'}}/>
                    <Bar dataKey="amount" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40}>
                      {analysis.chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={index === analysis.chartData.length - 1 ? '#059669' : '#34d399'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
               ) : (
                 <div className="h-full flex items-center justify-center text-gray-300">배당 기록이 없습니다.</div>
               )}
            </div>
          </div>

          {/* 3. 입력 폼 */}
          <div className="bg-white p-6 rounded-xl shadow-sm border h-fit">
            <h2 className="font-bold text-lg mb-4 flex items-center">
              <PlusCircle className="w-5 h-5 mr-2 text-green-600"/> 기록 추가
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">날짜</label>
                <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className="w-full p-2 border rounded text-sm"/>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                   <label className="block text-xs text-gray-500 mb-1">종목</label>
                   <input type="text" value={form.ticker} onChange={e => setForm({...form, ticker: e.target.value})} className="w-full p-2 border rounded text-sm"/>
                </div>
                <div>
                   <label className="block text-xs text-gray-500 mb-1">유형</label>
                   <select value={form.type} onChange={e => setForm({...form, type: e.target.value})} className="w-full p-2 border rounded text-sm">
                    <option>배당</option>
                    <option>매수</option>
                    <option>매도</option>
                   </select>
                </div>
              </div>
              
              {form.type === '배당' ? (
                 <div>
                    <label className="block text-xs text-gray-500 mb-1">배당금 총액($)</label>
                    <input type="number" step="0.01" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} className="w-full p-2 border rounded text-sm" placeholder="입금된 금액"/>
                 </div>
              ) : (
                 <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="block text-xs text-gray-500 mb-1">단가($)</label>
                        <input type="number" step="0.01" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} className="w-full p-2 border rounded text-sm"/>
                    </div>
                    <div>
                        <label className="block text-xs text-gray-500 mb-1">수량</label>
                        <input type="number" value={form.quantity} onChange={e => setForm({...form, quantity: e.target.value})} className="w-full p-2 border rounded text-sm"/>
                    </div>
                 </div>
              )}

              <button type="submit" className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 transition font-medium">
                {form.type === '배당' ? '배당금 저장' : '거래 저장'}
              </button>
            </form>
          </div>
        </div>
        
        {/* 최근 내역 테이블 */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
             <div className="px-6 py-4 border-b bg-gray-50 font-bold text-gray-700">최근 기록</div>
             <table className="w-full text-sm text-left">
                 <thead className="bg-gray-50 text-gray-500">
                     <tr>
                         <th className="px-6 py-3">날짜</th>
                         <th className="px-6 py-3">종목/유형</th>
                         <th className="px-6 py-3 text-right">금액/단가</th>
                         <th className="px-6 py-3 text-center">삭제</th>
                     </tr>
                 </thead>
                 <tbody>
                    {[...transactions].reverse().slice(0, 10).map((t) => (
                        <tr key={t.id} className="border-b hover:bg-gray-50">
                            <td className="px-6 py-3">{t.date}</td>
                            <td className="px-6 py-3">
                                <span className="font-bold">{t.ticker}</span> 
                                <span className={`ml-2 text-xs px-2 py-0.5 rounded ${t.type==='배당'?'bg-green-100 text-green-700':'bg-gray-100'}`}>{t.type}</span>
                            </td>
                            <td className="px-6 py-3 text-right">
                                {t.type === '배당' ? (
                                    <span className="text-green-600 font-bold">+${t.total_amount.toLocaleString()}</span>
                                ) : (
                                    <span>${t.price} (x{t.quantity})</span>
                                )}
                            </td>
                            <td className="px-6 py-3 text-center">
                                <button onClick={() => handleDelete(t.id)} className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4"/></button>
                            </td>
                        </tr>
                    ))}
                 </tbody>
             </table>
        </div>

      </div>
    </div>
  );
}