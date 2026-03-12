from flask import Flask, request, jsonify
import ocr_engine

app = Flask(__name__)

@app.route('/analiz', methods=['POST'])
def analiz_et():
    data = request.json
    dosya_yolu = data.get("yol")
    
    # 1. OCR ile metni oku
    ham_metin = ocr_engine.metni_oku(dosya_yolu)
    
    # 2. Klasik yöntemlerle verileri süz
    tutar = ocr_engine.tutari_bul(ham_metin)
    tarih = ocr_engine.tarih_bul(ham_metin)
    sirket = ocr_engine.sirket_bul(ham_metin)
    
    # 3. YENİ: Yapay Zekaya faturayı denetlet
    ai_raporu = ocr_engine.yapay_zeka_denetimi(ham_metin)
    
    # Tüm bilgileri paketle ve Go'ya gönder
    return jsonify({
        "ham_metin": ham_metin,
        "toplam_tutar": tutar,
        "tarih": tarih,
        "sirket": sirket,
        "ai_raporu": ai_raporu # Bu yeni alanı ekledik!
    })

if __name__ == '__main__':
    app.run(port=5000)