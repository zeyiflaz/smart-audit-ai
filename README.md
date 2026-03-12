# 🚀 SmartAudit - Yapay Zeka Destekli Gider Denetim ve Analiz Platformu

SmartAudit, şirketlerin gider pusulalarını ve faturalarını yapay zeka (LLM) ve görüntü işleme (OCR) teknolojileri kullanarak otomatik olarak okuyan, analiz eden ve şirket politikalarına uygunluğunu denetleyen tam yığın (full-stack) bir veri analitiği platformudur.

Bu proje, modern web teknolojileri, mikroservis mimarisi ve yapay zeka entegrasyonunun güçlü bir birleşimini sunarak manuel muhasebe süreçlerini dijitalleştirmeyi hedeflemektedir.

## 🌟 Öne Çıkan Özellikler

* **📄 Akıllı OCR (Görüntü İşleme):** Tesseract OCR kullanılarak yüklenen fatura görselleri (PNG/JPG) üzerinden metin, tutar, tarih ve şirket bilgileri yüksek doğrulukla çıkarılır.
* **🧠 Yapay Zeka Denetimi (Gemini 3 Flash):** Okunan ham metin Google Gemini yapay zekasına iletilir. Model, harcamanın türünü belirler ve lüks tüketim, alkol, eğlence gibi şirket politikasına aykırı durumları denetleyerek anında rapor sunar.
* **📊 Dinamik Veri Görselleştirme:** Next.js ve Recharts kullanılarak harcamaların şirketlere/kategorilere göre dağılımı interaktif grafiklerle (Pie Chart) ekrana yansıtılır.
* **🛡️ Mükerrer İşlem Kalkanı:** Aynı şirket, tutar ve tarihe sahip faturaların sisteme ikinci kez girilmesini engelleyen güvenlik mekanizması.
* **📥 Akıllı Dışa Aktarım (CSV/Excel):** Ekranda filtrelenen veriler, yapay zeka raporlarıyla birlikte tek tıkla Excel formatında indirilebilir.
* **🔍 Gerçek Zamanlı Arama ve Filtreleme:** Binlerce kayıt arasında şirket, tarih veya AI raporu içeriğine göre anında filtreleme imkanı.

## 🏗️ Sistem Mimarisi ve Teknolojiler

Proje, üç farklı servisin birbiriyle asenkron olarak haberleştiği bir mikroservis mimarisine sahiptir.

* **Frontend (Kullanıcı Arayüzü):** `Next.js`, `React`, `Tailwind CSS`, `Recharts`
* **Backend (Core API & Veritabanı):** `Go (Golang)`, `Gin Framework`, `SQLite`
* **AI & Data Engine (Veri İşleme):** `Python`, `Flask`, `Tesseract-OCR`, `Google Generative AI (Gemini)`

> **Çalışma Akışı:** > 1. Next.js arayüzünden fatura yüklenir. 
> 2. Go tabanlı API isteği karşılar ve resmi Python servisine iletir. 
> 3. Python, resmi OCR ile metne çevirir ve Gemini modeline denetletir. 
> 4. Sonuçlar Go servisine döner, SQLite'a kaydedilir ve Next.js üzerinden kullanıcıya sunulur.

## ⚙️ Kurulum ve Çalıştırma

Projeyi yerel ortamınızda çalıştırmak için aşağıdaki adımları izleyin. (Bilgisayarınızda Node.js, Go, Python ve Tesseract OCR kurulu olmalıdır).

### 1. Python AI Servisini Başlatın
```bash
cd processor-python
# Gerekli kütüphaneleri kurun
pip install pytesseract pillow google-generativeai flask python-dotenv

# .env dosyası oluşturup Gemini API anahtarınızı ekleyin
# Örnek: GEMINI_API_KEY=sizin_api_anahtariniz

# Servisi başlatın (Port 5000'de çalışır)
python app.py

### 2. Go Backend Servisini Başlatın
cd backend-go
# Gerekli Go paketlerini indirin
go mod tidy

# API'yi başlatın (Port 8080'de çalışır)
go run main.go

### 3. Next.js Frontend Uygulamasını Başlatın
cd frontend-next
# Bağımlılıkları yükleyin (Grafik kütüphanesi dahil)
npm install
npm install recharts

# Arayüzü başlatın (Port 3000'de çalışır)
npm run dev

Uygulamaya tarayıcınızdan http://localhost:3000 adresine giderek erişebilirsiniz.