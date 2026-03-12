"use client";
import { useState, useEffect } from "react";
// 1. YENİ: Grafik kütüphanelerini projeye dahil ettik
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';

export default function SmartAudit() {
  const [gecmis, setGecmis] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [seciliFatura, setSeciliFatura] = useState(null);
  const [aramaMetni, setAramaMetni] = useState("");

  useEffect(() => {
    gecmisiGetir();
  }, []);

  const gecmisiGetir = async () => {
    try {
      const response = await fetch("http://localhost:8080/gecmis-faturalar");
      const data = await response.json();
      if (Array.isArray(data)) {
        setGecmis(data);
      } else {
        setGecmis([]);
      }
    } catch (err) {
      console.error("Veri çekme hatası:", err);
      setGecmis([]);
    }
  };

  const faturaGonder = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setYukleniyor(true);
    const formData = new FormData();
    formData.append("fatura", file);

    try {
      const response = await fetch("http://localhost:8080/fatura-yukle", {
        method: "POST",
        body: formData,
      });
      
      if (response.ok) {
        alert("Fatura başarıyla işlendi ve kaydedildi!");
        gecmisiGetir();
      } else {
        const errorData = await response.json();
        alert("Hata: " + (errorData.hata || "Sunucu hatası"));
      }
    } catch (err) {
      alert("Yükleme sırasında bir bağlantı hatası oluştu!");
    } finally {
      setYukleniyor(false);
      e.target.value = null;
    }
  };

  const faturaSil = async (id) => {
    const onay = window.confirm("Bu faturayı sistemden kalıcı olarak silmek istediğinize emin misiniz?");
    if (!onay) return; 

    try {
      const response = await fetch(`http://localhost:8080/fatura-sil/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setGecmis(gecmis.filter(fatura => fatura.id !== id));
        setSeciliFatura(null); 
        alert("Fatura başarıyla silindi!");
      } else {
        alert("Fatura silinirken bir hata oluştu.");
      }
    } catch (error) {
      console.error("Silme işlemi başarısız:", error);
      alert("Sunucuya ulaşılamıyor.");
    }
  };

  // =========================================================================
  // 2. ADIM (FİLTRELEME MANTIĞI) BURAYA EKLENDİ 
  // (gecmis verisini alır, arama kutusuna göre süzer)
  // =========================================================================
  const filtrelenmisFaturalar = Array.isArray(gecmis) ? gecmis.filter(f => {
    if (!aramaMetni) return true; 
    const aranan = aramaMetni.toLowerCase();
    
    const sirketEslesti = f.sirket && f.sirket.toLowerCase().includes(aranan);
    const tarihEslesti = f.tarih && f.tarih.includes(aranan);
    const raporEslesti = f.ai_raporu && f.ai_raporu.toLowerCase().includes(aranan);
    
    return sirketEslesti || tarihEslesti || raporEslesti;
  }) : [];
  // =========================================================================

  // --- YENİ EKLENEN: EXCEL (CSV) RAPOR İNDİRME MANTIĞI ---
  const raporIndir = () => {
    // DİKKAT: Artık 'gecmis' yerine ekranda süzülmüş olan 'filtrelenmisFaturalar'ı indiriyoruz
    if (!filtrelenmisFaturalar || filtrelenmisFaturalar.length === 0) {
      alert("İndirilecek fatura verisi bulunamadı.");
      return;
    }

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "ID,Sirket,Tarih,Tutar,Yapay_Zeka_Denetimi\n";

    filtrelenmisFaturalar.forEach(row => {
      const id = row.id;
      const sirket = `"${(row.sirket || "").replace(/"/g, '""')}"`;
      const tarih = `"${row.tarih || ""}"`;
      const tutar = `"${row.tutar || ""}"`;
      const aiRaporu = `"${(row.ai_raporu || "Analiz yok").replace(/"/g, '""').replace(/\n/g, " ")}"`;

      csvContent += `${id},${sirket},${tarih},${tutar},${aiRaporu}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SmartAudit_Rapor_${new Date().toLocaleDateString('tr-TR')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toplamHarcama = Array.isArray(gecmis) 
    ? gecmis.reduce((toplam, f) => {
        const sayısalTutar = parseFloat(f.tutar?.toString().replace(/[^0-9.-]+/g, "")) || 0;
        return toplam + sayısalTutar;
      }, 0)
    : 0;

  // --- 2. YENİ: VERİ ANALİZİ MANTIĞI ---
  const sirketHarcamalari = Array.isArray(gecmis) ? gecmis.reduce((acc, f) => {
      const miktar = parseFloat(f.tutar?.toString().replace(/[^0-9.-]+/g, "")) || 0;
      const sirket = f.sirket || "Diğer";
      acc[sirket] = (acc[sirket] || 0) + miktar;
      return acc;
    }, {}) : {};

  const grafikVerisi = Object.keys(sirketHarcamalari).map(key => ({
    name: key.length > 15 ? key.substring(0, 15) + "..." : key, 
    value: sirketHarcamalari[key]
  })).sort((a, b) => b.value - a.value);

  const RENKLER = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#10b981', '#14b8a6'];

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-12 font-sans text-slate-900">
      <div className="max-w-6xl mx-auto">
        
        {/* BAŞLIK VE ÖZET KARTLARI */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <div>
            <h1 className="text-3xl font-black text-indigo-900">SmartAudit <span className="text-indigo-500 text-lg font-medium">| Gider Takibi</span></h1>
            <p className="text-slate-500">Faturalarınızı yapay zeka ile dijitalleştirin.</p>
          </div>
          
          <div className="flex gap-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 min-w-[160px]">
              <p className="text-xs font-bold text-slate-400 uppercase">Toplam Harcama</p>
              <p className="text-2xl font-black text-indigo-600">{toplamHarcama.toFixed(2)} TL</p>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 min-w-[120px]">
              <p className="text-xs font-bold text-slate-400 uppercase">İşlem</p>
              <p className="text-2xl font-black text-slate-700">{Array.isArray(gecmis) ? gecmis.length : 0}</p>
            </div>
          </div>
        </div>

        {/* YÜKLEME ALANI */}
        <div className="bg-indigo-50 border-2 border-dashed border-indigo-200 rounded-3xl p-8 mb-8 text-center transition-all hover:bg-indigo-100 relative">
          <input 
            type="file" 
            onChange={faturaGonder} 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={yukleniyor}
          />
          <div className="space-y-2">
            <div className="bg-indigo-600 w-12 h-12 rounded-full flex items-center justify-center mx-auto text-white shadow-lg">
              {yukleniyor ? (
                <span className="animate-spin text-xl block">⟳</span>
              ) : (
                <span className="text-xl">+</span>
              )}
            </div>
            <p className="font-bold text-indigo-900">
              {yukleniyor ? "Fatura Analiz Ediliyor..." : "Yeni Fatura Yüklemek İçin Tıklayın veya Sürükleyin"}
            </p>
            <p className="text-xs text-indigo-400">PNG, JPG veya PDF (Maks. 5MB)</p>
          </div>
        </div>

        {/* GRAFİK BÖLÜMÜ */}
        {grafikVerisi.length > 0 && (
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-8 animate-in fade-in duration-500">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">Şirketlere Göre Harcama Dağılımı</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={grafikVerisi}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {grafikVerisi.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={RENKLER[index % RENKLER.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip formatter={(value) => `${value.toFixed(2)} TL`} />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* ANA İÇERİK: TABLO VE DETAY YAN YANA */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* SOL TARAF: TABLO */}
          <div className="lg:col-span-2 bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
            
            {/* ========================================================================= */}
            {/* 4. ADIM (ARAMA KUTUSU VE BUTON) BURAYA EKLENDİ */}
            {/* ========================================================================= */}
            <div className="p-6 border-b border-slate-50 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h3 className="font-bold text-slate-700">Son İşlemler <span className="text-xs font-normal text-slate-400">(Detay için satıra tıkla)</span></h3>
              
              <div className="flex items-center gap-3 w-full sm:w-auto">
                {/* Arama Kutusu */}
                <input 
                  type="text" 
                  placeholder="Şirket, kelime ara..." 
                  value={aramaMetni}
                  onChange={(e) => setAramaMetni(e.target.value)}
                  className="px-4 py-2 text-sm border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-64"
                />
                
                {/* Rapor İndir Butonu */}
                <button 
                  onClick={raporIndir}
                  className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200 text-xs font-bold py-2 px-4 rounded-full transition-colors flex items-center shrink-0"
                  title="Ekranda görünen verileri Excel (CSV) olarak indir"
                >
                  <span className="mr-2 text-base">📥</span> Rapor
                </button>
              </div>
            </div>
            {/* ========================================================================= */}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    <th className="p-6">Şirket / Market</th>
                    <th className="p-6">Tarih</th>
                    <th className="p-6 text-right">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {/* ========================================================================= */}
                  {/* DİKKAT: Artık gecmis.map değil, filtrelenmisFaturalar.map kullanıyoruz */}
                  {/* ========================================================================= */}
                  {Array.isArray(filtrelenmisFaturalar) && filtrelenmisFaturalar.length > 0 ? (
                    filtrelenmisFaturalar.map((f) => (
                      <tr 
                        key={f.id} 
                        onClick={() => setSeciliFatura(f)} 
                        className={`border-t border-slate-50 cursor-pointer transition-all group ${seciliFatura?.id === f.id ? 'bg-indigo-50' : 'hover:bg-slate-50/80'}`}
                      >
                        <td className="p-6">
                          <span className={`font-bold transition-colors uppercase ${seciliFatura?.id === f.id ? 'text-indigo-700' : 'text-slate-700 group-hover:text-indigo-600'}`}>
                            {f.sirket || "Bilinmeyen Şirket"}
                          </span>
                        </td>
                        <td className="p-6 text-slate-500 text-sm">{f.tarih || "-"}</td>
                        <td className="p-6 text-right font-black text-slate-800">
                          {f.tutar ? `${f.tutar} TL` : "-"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="3" className="p-10 text-center text-slate-400 italic">
                        {aramaMetni ? "Aramanızla eşleşen fatura bulunamadı." : "Henüz bir fatura yüklenmemiş."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* SAĞ TARAF: DETAY PANELİ */}
          <div className="lg:col-span-1">
            {seciliFatura ? (
              <div className="bg-white rounded-3xl shadow-xl p-6 border border-indigo-100 sticky top-10 animate-in fade-in zoom-in duration-300">
                
                <div className="flex justify-between items-start mb-6 border-b pb-4">
                  <h3 className="text-lg font-bold text-indigo-900">İşlem Detayı</h3>
                  
                  <div className="flex items-center space-x-4">
                    <button 
                      onClick={() => faturaSil(seciliFatura.id)} 
                      className="text-red-400 hover:text-red-600 hover:bg-red-50 text-xs font-bold py-1 px-3 rounded-full flex items-center transition-all"
                      title="Faturayı Kalıcı Olarak Sil"
                    >
                      <span className="mr-1 text-base">🗑️</span> Sil
                    </button>
                    <button onClick={() => setSeciliFatura(null)} className="text-slate-400 hover:text-slate-600 text-xl font-bold transition-colors">×</button>
                  </div>
                </div>
                
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Şirket Adı</p>
                    <p className="font-bold text-slate-800 text-lg uppercase">{seciliFatura.sirket}</p>
                  </div>
                  
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fatura Tarihi</p>
                    <p className="text-slate-600 font-medium">{seciliFatura.tarih}</p>
                  </div>
                  
                  {/* AI Denetim Raporu Bölümü */}
                  <div className="mb-6">
                    <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mb-2 flex items-center">
                      <span className="mr-2">✨</span> Yapay Zeka Denetimi
                    </p>
                    <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl text-sm italic text-indigo-900 leading-relaxed shadow-sm">
                      {seciliFatura.ai_raporu || "Bu fatura için henüz bir analiz yapılmadı."}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Okunan Ham Metin</p>
                    <div className="p-4 bg-slate-50 rounded-2xl text-[11px] font-mono text-slate-500 leading-relaxed max-h-[300px] overflow-y-auto border border-slate-100">
                      {seciliFatura.icerik || "Detaylı metin verisi bulunamadı."}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-100 rounded-3xl p-10 text-center border-2 border-dashed border-slate-200 text-slate-400 flex flex-col items-center justify-center min-h-[200px]">
                <p className="text-sm font-medium">Detayları görmek için<br/>tablodan bir işleme tıklayın.</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </main> 
  );
}