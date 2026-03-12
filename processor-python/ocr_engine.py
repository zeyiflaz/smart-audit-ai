import pytesseract # OCR köprümüzü çağırıyoruz (Görseli metne çeviren ana motor)
from PIL import Image # Resim işleme kütüphanesini çağırıyoruz (Resmi açmak/okumak için)
import re # Regex (Regular Expressions) kütüphanesi - Metin içinde desen aramamızı sağlar
import google.generativeai as genai
import os # Sistem dosyalarına erişmek için
from dotenv import load_dotenv # .env dosyasını okumak için

# .env dosyasındaki verileri hafızaya yükle
load_dotenv()
# 2. ADIM: API Anahtarını sistemden çek ve Gemini'yi yapılandır
api_key = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=api_key)

# MANTIK: Python'a Tesseract'ın nerede kurulu olduğunu söylemeliyiz.
# Eğer bunu yapmazsak "Ben Tesseract diye bir şey tanımıyorum" der.
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

def metni_oku(resim_yolu):
    """
    Bu fonksiyon bir resim yolunu alır ve içindeki metni string (yazı) olarak döner.
    """
    try:
        # 1. Resmi hafızaya al (Dosya yolundan resmi bulup Python'ın anlayacağı hale getirir)
        resim = Image.open(resim_yolu)
        
        # 2. Resimdeki yazıları tara. 
        # 'lang=tur' diyoruz çünkü faturadaki 'Ş, İ, Ğ' gibi harfleri tanımasını istiyoruz.
        okunan_yazi = pytesseract.image_to_string(resim, lang='tur')
        
        return okunan_yazi
    except Exception as e:
        # Eğer dosya bulunamazsa veya Tesseract bozuksa burası çalışır (Hata yönetimi)
        return f"Hata oluştu: {e}"

def tutari_bul(metin):
    """
    OCR'dan gelen karmaşık metin yığını içinden para formatına uyan rakamı çeker.
    """
    # MANTIK: Regex deseni oluşturuyoruz. 
    # \d+ -> bir veya daha fazla rakam
    # [.,] -> nokta veya virgül karakteri
    # \d{2} -> tam olarak iki rakam (Kuruş kısmı için)
    desen = r"(\d+[.,]\d{2})"
    
    # re.findall: Metnin tamamını tarar ve bu desene uyan her şeyi bir LİSTE olarak döner.
    sonuclar = re.findall(desen, metin)
    
    if sonuclar:
        # Faturalarda genelde en altta toplam yazdığı için listenin son elemanını [-1] alıyoruz.
        return sonuclar[-1]
    
    return "Tutar tespit edilemedi"

def tarih_bul(metin):
    """
    Metin içinde GG.AA.YYYY veya GG/AA/YYYY formatında tarih arar.
    """
    # Mantık: 2 rakam + (. veya /) + 2 rakam + (. veya /) + 4 rakam
    tarih_deseni = r"(\d{2}[./]\d{2}[./]\d{4})"
    sonuclar = re.findall(tarih_deseni, metin)
    
    return sonuclar[0] if sonuclar else "Tarih Bulunamadı"

def sirket_bul(metin):
    """
    Faturanın genellikle ilk satırında şirket adı yazar.
    """
    satirlar = metin.split('\n')
    for satir in satirlar:
        # Mantık: Boş olmayan ve çok kısa olmayan ilk satırı şirket adı varsayalım
        temiz_satir = satir.strip()
        if len(temiz_satir) > 3:
            return temiz_satir
    return "Bilinmeyen Şirket"    

# MANTIK: Fonksiyonu test bloğunun üstüne taşıdık!
def yapay_zeka_denetimi(ham_metin):
    # Eğer metin çok kısaysa boşuna yapay zekayı yorma
    if not ham_metin or len(ham_metin) < 10:
        return "Fatura metni analiz için çok kısa."
    
        
    # MANTIK: Yapay zekaya nasıl davranması gerektiğini söylüyoruz (Prompt Engineering)
    prompt = f"""
    Sen profesyonel bir şirket muhasebe denetmenisin. 
    Aşağıdaki fatura metnini incele. Şirket politikasına aykırı (alkol, sigara, oyun, eğlence, lüks tüketim vb.) şüpheli bir harcama var mı kontrol et. 
    Ayrıca faturanın genel olarak ne faturası olduğunu (Market, Teknoloji, Yakıt vb.) belirt.
    Sadece 2-3 cümlelik çok kısa, net ve profesyonel bir denetim raporu yaz.
    
    Fatura Metni:
    {ham_metin}
    """
    
    try:
        # Gemini 1.5 Flash modelini kullanıyoruz (Çok hızlıdır)
        model = genai.GenerativeModel('gemini-3-flash-preview')
        cevap = model.generate_content(prompt)
        return cevap.text.strip()
    except Exception as e:
        # --- EKLEDİĞİMİZ SATIR BURASI ---
        print(f"--- !!! GEMINI API HATASI !!! --- \n{e}")
        # --------------------------------
        return "Yapay zeka analizi şu an yapılamıyor."
        

# --- TEST KISMI ---
# Bu blok sadece bu dosya (ocr_engine.py) direkt çalıştırıldığında devreye girer.
if __name__ == "__main__":
    # Buradaki 'test_fatura.png' senin klasöründeki gerçek resim ismi olmalı.
    dosya_adi = "test_fatura.png" 
    print(f"[{dosya_adi}] okunuyor...")
    
    # 1. Önce resmi metne çeviriyoruz
    ham_metin = metni_oku(dosya_adi)
    
    # 2. Sonra bu metnin içinden tutarı süzüyoruz
    bulunan_tutar = tutari_bul(ham_metin)
    
    print("\n--- OKUNAN METİN BAŞLIYOR ---")
    print(ham_metin)
    print("--- OKUNAN METİN BİTTİ ---")
    
    print(f"\n>>> ANALİZ EDİLEN TOPLAM TUTAR: {bulunan_tutar} TL")