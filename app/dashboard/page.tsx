'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip 
} from 'recharts';
import { 
  PlusCircle, LogOut, Wallet, TrendingUp, DollarSign, Trash2,
  Star, RefreshCw, X, PiggyBank, ArrowRightLeft, Save, FileText, Target, Edit2, StickyNote, Send, Menu
} from 'lucide-react';

export default function Dashboard() {
  const router = useRouter();
  
  // 데이터 상태
  const [transactions, setTransactions] = useState<any[]>([]); 
  const [capitalHistory, setCapitalHistory] = useState<any[]>([]); 
  const [exchangeRate, setExchangeRate] = useState<number>(0); 
  const [notes, setNotes] = useState<any[]>([]);
  const [newNote, setNewNote] = useState('');
  
  // 단순화된 잔고 (ISA, CMA 등 복잡한 구분 제거 -> 원화/달러로만 구분 추천하거나, 자유 입력)
  // 여기서는 사용자가 자유롭게 입력하도록 심플하게 유지
  const [balances, setBalances] = useState({
    cash_krw: '', cash_usd: ''
  });
  const [goalAmount, setGoalAmount] = useState(''); 
  const [isEditingGoal, setIsEditingGoal] = useState(false); 

  // UI 상태
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inputTab, setInputTab] = useState('거래');
  const [isNavVisible, setIsNavVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // 입력 폼
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [memo, setMemo] = useState('');
  const [currency, setCurrency] = useState('KRW'); 
  const [type, setType] = useState('매수');
  const [symbol, setSymbol] = useState('');
  const [ticker, setTicker] = useState('');
  const [price, setPrice] = useState('');    
  const [quantity, setQuantity] = useState(''); 
  const [amount, setAmount] = useState('');  
  const [capitalType, setCapitalType] = useState('입금');
  const [capitalAmount, setCapitalAmount] = useState(''); 

  const [existingSymbols, setExistingSymbols] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  const handleScroll = () => {
    const currentScrollY = window.scrollY;
    if (isMobileMenuOpen) return;
    if (currentScrollY > lastScrollY && currentScrollY > 50) setIsNavVisible(false);
    else setIsNavVisible(true);
    setLastScrollY(currentScrollY);
  };

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/'); return; }
    
    fetch('/api/exchange').then(res=>res.json()).then(d=>setExchangeRate(d.rate||0)).catch(console.error);

    const { data: txData } = await supabase.from('transactions').select('*').eq('user_id', user.id).order('date', {ascending: false});
    setTransactions(txData || []);

    const { data: capData } = await supabase.from('capital_history').select('*').eq('user_id', user.id).order('date', {ascending: false});
    setCapitalHistory(capData || []);

    const { data: noteData } = await supabase.from('notes').select('*').eq('user_id', user.id).order('created_at', {ascending: false});
    setNotes(noteData || []);

    const { data: balData } = await supabase.from('asset_balances').select('*').eq('user_id', user.id).single();
    if (balData) {
      setBalances({
        cash_krw: formatNumber(String(balData.isa || 0)), // DB 컬럼 재활용 (이름만 화면에서 변경)
        cash_usd: formatNumber(String(balData.shinhan_usd || 0)),
      });
      setGoalAmount(formatNumber(String(balData.goal_amount || 100000000)));
    }

    if (txData) {
      const uniqueSymbols = Array.from(new Set(txData.map(t => JSON.stringify({symbol: t.symbol, ticker: t.ticker})) || [])).map((s:any) => JSON.parse(s));
      setExistingSymbols(uniqueSymbols);
    }
  };

  const formatNumber = (value: string) => {
    const clean = value.replace(/[^0-9.]/g, '');
    if (!clean) return '';
    const parts = clean.split('.');
    const integerPart = parts[0];
    const decimalPart = parts.slice(1).join('');
    const formattedInt = integerPart ? Number(integerPart).toLocaleString() : '';
    if (parts.length > 1 || value.endsWith('.')) return `${formattedInt}.${decimalPart}`;
    return formattedInt;
  };
  const parseNumber = (value: string) => Number(value.replace(/,/g, ''));

  // --- 자산 계산 ---
  const calculateAssets = () => {
    const principalTotal = capitalHistory.reduce((acc, cur) => {
      let amt = cur.amount;
      if (cur.currency === 'USD') amt = amt * (exchangeRate || 1); 
      return cur.type === '입금' ? acc + amt : acc - amt;
    }, 0);

    // 현금 (단순화: KRW 입력값 + USD 입력값)
    const cashKRW = parseNumber(balances.cash_krw);
    const cashUSD = parseNumber(balances.cash_usd);
    const rate = exchangeRate || 1;
    const totalCashVal = cashKRW + (cashUSD * rate);

    // 주식 (현재가 연동 없이 심플하게 매수금액 기준 or 필요시 현재가 연동 유지)
    // 여기서는 '매수 금액' 기준으로 보수적 접근 (API 호출 최소화) 
    // *공개용이므로 api/ticker/price가 없어도 돌아가게끔 구현*
    let totalStockVal = 0;
    
    // 심플 계산: 매수금액 누적 (현재가 API를 쓰려면 선생님 API 라우트도 같이 배포해야 함)
    // 공개용 버전에서는 일단 매수 금액을 가치로 잡거나, 
    // *선생님의 API 라우트 코드가 포함되어 있다면 그대로 둬도 됩니다.*
    // 여기서는 심플하게 '보유 주식의 매수 원금'을 가치로 잡겠습니다. (API 키 문제 방지)
    transactions.forEach(t => {
       const amountInKRW = (t.currency === 'USD') ? t.amount * rate : t.amount;
       if (t.type === '매수') totalStockVal += amountInKRW;
       else if (t.type === '매도') totalStockVal -= amountInKRW;
    });

    return { principalTotal, totalCashVal, totalStockVal, totalAsset: totalCashVal + totalStockVal };
  };

  const { principalTotal, totalCashVal, totalStockVal, totalAsset } = calculateAssets();
  const totalProfit = totalAsset - principalTotal;
  const returnRate = principalTotal > 0 ? (totalProfit / principalTotal) * 100 : 0;
  const numGoal = parseNumber(goalAmount);
  const progressPercent = numGoal > 0 ? Math.min((totalAsset / numGoal) * 100, 100) : 0;

  // --- 핸들러 ---
  const saveNote = async () => {
    if (!newNote.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('notes').insert({ user_id: user.id, content: newNote });
    if (!error) { setNewNote(''); fetchData(); }
  };
  const deleteNote = async (id: number) => {
    const { error } = await supabase.from('notes').delete().eq('id', id);
    if (!error) fetchData();
  };
  const saveBalances = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    // 기존 DB 컬럼을 재활용 (isa -> krw, shinhan_usd -> usd)
    const { error } = await supabase.from('asset_balances').upsert({
      user_id: user.id, isa: parseNumber(balances.cash_krw), shinhan_usd: parseNumber(balances.cash_usd),
      goal_amount: parseNumber(goalAmount) 
    });
    if (!error) alert('저장되었습니다.');
  };
  const saveGoal = async () => { saveBalances(); setIsEditingGoal(false); };
  
  const handleSymbolSelect = (e: any) => {
    const [selSymbol, selTicker] = e.target.value.split('|');
    setSymbol(selSymbol);
    setTicker(selTicker !== 'null' && selTicker !== 'undefined' ? selTicker : '');
  };

  const handleSave = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (inputTab === '거래') {
      const numPrice = parseNumber(price);
      const numQuantity = parseNumber(quantity);
      const numAmount = parseNumber(amount);
      let finalAmount = type === '배당' ? numAmount : numPrice * numQuantity;
      const { error } = await supabase.from('transactions').insert({
        user_id: user.id, date, category: '개별', type, symbol: symbol.toUpperCase(), ticker, currency,
        price: type === '배당' ? 0 : numPrice, quantity: type === '배당' ? 0 : numQuantity, amount: finalAmount, memo
      });
      if (!error) { alert('저장됨'); setIsModalOpen(false); fetchData(); }
    } else {
      const numCapitalAmount = parseNumber(capitalAmount);
      const { error } = await supabase.from('capital_history').insert({
        user_id: user.id, date, type: capitalType, currency, amount: numCapitalAmount, memo
      });
      if (!error) { alert('저장됨'); setIsModalOpen(false); fetchData(); }
    }
  };
  const handleDelete = async (id: number) => {
    if(!confirm('삭제?')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) fetchData();
  };
  const handleLogout = async () => { await supabase.auth.signOut(); router.push('/'); };

  // 차트 데이터
  const sortedTx = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  let stockCost = 0;
  const historyData = sortedTx.reduce((acc: any[], curr: any) => {
    const rate = exchangeRate || 1;
    const amountInKRW = (curr.currency === 'USD') ? curr.amount * rate : curr.amount;
    if (curr.type === '매수') stockCost += amountInKRW;
    if (curr.type === '매도') stockCost -= amountInKRW;
    const existing = acc.find(d => d.date === curr.date);
    if (existing) existing.value = Math.round(stockCost);
    else acc.push({ date: curr.date, value: Math.round(stockCost) });
    return acc;
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 pt-20 pb-10 px-4 md:px-8">
      {/* 네비게이션 */}
      <nav className={`fixed top-0 left-0 w-full bg-white/90 backdrop-blur-md shadow-sm z-50 transition-transform duration-300 ${isNavVisible ? 'translate-y-0' : '-translate-y-full'}`}>
        <div className="max-w-7xl mx-auto px-4 py-3 flex justify-between items-center">
          <Link href="/dashboard" className="text-xl font-bold text-blue-700 flex items-center gap-2">
             <img src="/icon.png" alt="Logo" className="w-8 h-8 rounded-lg"/> 투자 장부
          </Link>
          <div className="hidden md:flex items-center gap-6">
             <Link href="/money" className="text-gray-600 hover:text-blue-600 font-bold text-sm">입출금</Link>
             <Link href="/dividend" className="text-gray-600 hover:text-purple-600 font-bold text-sm">배당금</Link>
             <Link href="/individual" className="text-gray-600 hover:text-yellow-600 font-bold text-sm">개별투자</Link>
             <div className="w-px h-4 bg-gray-300"></div>
             <button onClick={handleLogout} className="text-gray-400 hover:text-red-500 font-bold text-sm">로그아웃</button>
          </div>
          <button className="md:hidden text-gray-700" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
             {isMobileMenuOpen ? <X size={28}/> : <Menu size={28}/>}
          </button>
        </div>
        {isMobileMenuOpen && (
          <div className="md:hidden bg-white border-t absolute w-full left-0 shadow-lg p-4 space-y-4 font-bold text-gray-700">
             <Link href="/money" className="block p-2 hover:bg-gray-50 rounded-lg">입출금 관리</Link>
             <Link href="/dividend" className="block p-2 hover:bg-gray-50 rounded-lg">배당금 관리</Link>
             <Link href="/individual" className="block p-2 hover:bg-gray-50 rounded-lg">개별 투자</Link>
             <button onClick={handleLogout} className="block w-full text-left p-2 text-red-500">로그아웃</button>
          </div>
        )}
      </nav>

      <div className="max-w-5xl mx-auto space-y-6">
        {/* 목표 달성 카드 */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 rounded-2xl shadow-lg text-white">
            <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2 font-bold"><Target/> 자산 목표</div>
                {isEditingGoal ? (
                    <div className="flex gap-2">
                        <input type="text" value={goalAmount} onChange={e=>setGoalAmount(formatNumber(e.target.value))} className="text-black px-2 py-1 rounded w-32 text-right" autoFocus/>
                        <button onClick={saveGoal} className="bg-white text-blue-600 px-3 py-1 rounded font-bold">저장</button>
                    </div>
                ) : (
                    <button onClick={()=>setIsEditingGoal(true)} className="text-xs bg-white/20 px-3 py-1 rounded-full"><Edit2 size={12}/> 수정</button>
                )}
            </div>
            <div className="text-4xl font-bold mb-2">{progressPercent.toFixed(1)}%</div>
            <div className="w-full bg-black/20 rounded-full h-4 overflow-hidden relative">
                <div className="bg-yellow-400 h-full transition-all duration-1000" style={{ width: `${progressPercent}%` }}></div>
            </div>
            <div className="text-right text-xs mt-2 opacity-80">{Math.round(totalAsset).toLocaleString()} / {parseNumber(goalAmount).toLocaleString()}</div>
        </div>

        {/* 요약 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-blue-500">
              <div className="text-gray-500 font-bold mb-2">총 평가 자산</div>
              <div className="text-3xl font-bold text-gray-900">{Math.round(totalAsset).toLocaleString()}원</div>
              <div className={`text-sm mt-1 font-bold ${returnRate>=0?'text-red-500':'text-blue-500'}`}>
                  {returnRate>=0?'+':''}{returnRate.toFixed(1)}% ({totalProfit>=0?'+':''}{Math.round(totalProfit).toLocaleString()})
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-green-500 flex flex-col justify-center">
               <div className="text-gray-500 font-bold mb-2">환율 (USD/KRW)</div>
               <div className="text-3xl font-bold text-gray-900">{exchangeRate.toLocaleString()}원</div>
            </div>
        </div>

        {/* 현금 관리 (심플 버전) */}
        <div className="bg-white p-6 rounded-xl shadow-sm">
            <div className="flex justify-between items-center mb-4">
                <h2 className="font-bold text-lg text-gray-700">보유 현금</h2>
                <button onClick={saveBalances} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold"><Save size={16}/></button>
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div><label className="text-xs text-gray-500 block mb-1">원화 (KRW)</label><input type="text" value={balances.cash_krw} onChange={e=>setBalances({...balances, cash_krw: formatNumber(e.target.value)})} className="w-full p-2 border rounded text-right font-bold"/></div>
                <div><label className="text-xs text-gray-500 block mb-1">달러 (USD)</label><input type="text" value={balances.cash_usd} onChange={e=>setBalances({...balances, cash_usd: formatNumber(e.target.value)})} className="w-full p-2 border rounded text-right font-bold text-blue-600"/></div>
            </div>
        </div>

        {/* 자산 그래프 */}
        <div className="bg-white p-6 rounded-xl shadow-sm h-[300px]">
            <h2 className="font-bold text-lg mb-4 text-gray-700">자산 추이</h2>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={historyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v)=>v.slice(5)} tick={{fontSize:12}}/>
                <YAxis tickFormatter={(v)=>`${(v/10000).toFixed(0)}만`} width={40} tick={{fontSize:12}}/>
                <Tooltip formatter={(v:any)=>`${v.toLocaleString()}원`}/>
                <Area type="monotone" dataKey="value" stroke="#2563EB" fill="#3B82F6" fillOpacity={0.1}/>
              </AreaChart>
            </ResponsiveContainer>
        </div>

        {/* 메모 & 입력 버튼 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm h-[300px] flex flex-col">
                <h2 className="font-bold mb-4 flex gap-2"><StickyNote size={20} className="text-yellow-500"/> 메모장</h2>
                <div className="flex gap-2 mb-2">
                    <input type="text" value={newNote} onChange={e=>setNewNote(e.target.value)} className="flex-1 border rounded p-2 text-sm" placeholder="메모 입력..."/>
                    <button onClick={saveNote} className="bg-blue-600 text-white p-2 rounded"><Send size={16}/></button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-2">
                    {notes.map(n=>(<div key={n.id} className="bg-yellow-50 p-2 rounded text-sm flex justify-between"><span>{n.content}</span><button onClick={()=>deleteNote(n.id)} className="text-gray-400"><Trash2 size={12}/></button></div>))}
                </div>
            </div>
        </div>

        <button onClick={() => setIsModalOpen(true)} className="fixed bottom-6 right-6 bg-blue-600 text-white p-4 rounded-full shadow-xl z-40"><PlusCircle size={28} /></button>

        {/* 입력 모달 (동일 로직) */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
              <h2 className="text-xl font-bold mb-4 flex justify-between">
                 <div>기록 추가</div><button onClick={() => setIsModalOpen(false)}><X/></button>
              </h2>
              <div className="flex bg-gray-100 p-1 rounded-lg mb-4">
                 <button onClick={()=>setInputTab('거래')} className={`flex-1 py-2 rounded-md text-sm font-bold ${inputTab==='거래'?'bg-white shadow text-blue-600':'text-gray-500'}`}>주식 거래</button>
                 <button onClick={()=>setInputTab('입출금')} className={`flex-1 py-2 rounded-md text-sm font-bold ${inputTab==='입출금'?'bg-white shadow text-green-600':'text-gray-500'}`}>입출금</button>
              </div>
              <div className="space-y-4">
                  <div><label className="text-xs text-gray-500 block">날짜</label><input type="date" value={date} onChange={e=>setDate(e.target.value)} className="w-full border rounded p-2"/></div>
                  {inputTab === '거래' ? (
                      <>
                        <div className="flex gap-2">
                            <button onClick={()=>setCurrency('KRW')} className={`flex-1 p-2 border rounded ${currency==='KRW'?'bg-slate-800 text-white':''}`}>KRW</button>
                            <button onClick={()=>setCurrency('USD')} className={`flex-1 p-2 border rounded ${currency==='USD'?'bg-green-600 text-white':''}`}>USD</button>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={()=>setType('매수')} className={`flex-1 p-2 border rounded ${type==='매수'?'bg-red-500 text-white':''}`}>매수</button>
                            <button onClick={()=>setType('매도')} className={`flex-1 p-2 border rounded ${type==='매도'?'bg-blue-500 text-white':''}`}>매도</button>
                            <button onClick={()=>setType('배당')} className={`flex-1 p-2 border rounded ${type==='배당'?'bg-yellow-500 text-white':''}`}>배당</button>
                        </div>
                        <div><label className="text-xs text-gray-500">종목명</label><input type="text" value={symbol} onChange={e=>setSymbol(e.target.value)} className="w-full border rounded p-2" placeholder="예: AAPL"/></div>
                        <div><label className="text-xs text-gray-500">티커(선택)</label><select onChange={handleSymbolSelect} className="w-full border rounded p-2 mb-2"><option value="">기존 종목 선택</option>{existingSymbols.map((s,i)=><option key={i} value={`${s.symbol}|${s.ticker}`}>{s.symbol}</option>)}</select><input type="text" value={ticker} onChange={e=>setTicker(e.target.value)} className="w-full border rounded p-2" placeholder="TICKER"/></div>
                        {type!=='배당' && <div className="flex gap-2">
                            <div className="flex-1"><label className="text-xs text-gray-500">가격</label><input type="text" value={price} onChange={e=>setPrice(formatNumber(e.target.value))} className="w-full border rounded p-2"/></div>
                            <div className="flex-1"><label className="text-xs text-gray-500">수량</label><input type="text" value={quantity} onChange={e=>setQuantity(formatNumber(e.target.value))} className="w-full border rounded p-2"/></div>
                        </div>}
                        {type==='배당' && <div><label className="text-xs text-gray-500">배당금</label><input type="text" value={amount} onChange={e=>setAmount(formatNumber(e.target.value))} className="w-full border rounded p-2"/></div>}
                      </>
                  ) : (
                      <>
                        <div className="flex gap-2">
                            <button onClick={()=>setCapitalType('입금')} className={`flex-1 p-2 border rounded ${capitalType==='입금'?'bg-red-500 text-white':''}`}>입금</button>
                            <button onClick={()=>setCapitalType('출금')} className={`flex-1 p-2 border rounded ${capitalType==='출금'?'bg-blue-500 text-white':''}`}>출금</button>
                        </div>
                        <div><label className="text-xs text-gray-500">금액</label><input type="text" value={capitalAmount} onChange={e=>setCapitalAmount(formatNumber(e.target.value))} className="w-full border rounded p-2"/></div>
                      </>
                  )}
                  <div><label className="text-xs text-gray-500">메모</label><input type="text" value={memo} onChange={e=>setMemo(e.target.value)} className="w-full border rounded p-2"/></div>
                  <button onClick={handleSave} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold">저장하기</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}