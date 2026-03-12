package main

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"io"
	"net/http"

	"github.com/gin-gonic/gin"
	_ "modernc.org/sqlite"
)

type AnalizSonucu struct {
	HamMetin    string `json:"ham_metin"`
	ToplamTutar string `json:"toplam_tutar"`
	Tarih       string `json:"tarih"`
	Sirket      string `json:"sirket"`
	AiRaporu    string `json:"ai_raporu"` // Python'dan gelen yeni alan
}

var db *sql.DB

func main() {
	var err error
	db, err = sql.Open("sqlite", "./smart_audit.db")
	if err != nil {
		panic(err)
	}
	db.SetMaxOpenConns(1)

	// MANTIK: Tabloyu oluştururken virgül hatasını düzelttik ve ai_raporu sütununu ekledik.
	_, _ = db.Exec(`CREATE TABLE IF NOT EXISTS faturalar (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		sirket_adi TEXT,
		toplam_tutar TEXT,
		tarih TEXT,
		icerik TEXT,
		ai_raporu TEXT
	);`)

	r := gin.Default()

	r.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	r.POST("/fatura-yukle", func(c *gin.Context) {
		file, err := c.FormFile("fatura")
		if err != nil {
			c.JSON(400, gin.H{"hata": "Dosya alınamadı"})
			return
		}

		savePath := "../processor-python/" + file.Filename
		c.SaveUploadedFile(file, savePath)

		// 1. ADIM: Python'dan veriyi al
		analiz, err := pythonAnalizIste(savePath)
		if err != nil {
			c.JSON(500, gin.H{"hata": "Python hatası: " + err.Error()})
			return
		}

		// 2. ADIM: === MÜKERRER FATURA KONTROLÜ KASKANI ===
		var kayitSayisi int
		err = db.QueryRow("SELECT COUNT(*) FROM faturalar WHERE sirket_adi = ? AND toplam_tutar = ? AND tarih = ?", analiz.Sirket, analiz.ToplamTutar, analiz.Tarih).Scan(&kayitSayisi)
		
		if err != nil {
			c.JSON(500, gin.H{"hata": "Veritabanı kontrol hatası: " + err.Error()})
			return
		}

		if kayitSayisi > 0 {
			c.JSON(400, gin.H{"hata": "DİKKAT ŞÜPHELİ İŞLEM: Bu fatura daha önce sisteme işlenmiş! Mükerrer ödeme talebi tespit edildi."})
			return
		}

		// 3. ADIM: Kalkanı geçtiysek veritabanına AI RAPORU dahil kaydet
		// MANTIK: Buraya ai_raporu ve bir adet "?" daha ekledik.
		_, err = db.Exec("INSERT INTO faturalar (sirket_adi, toplam_tutar, tarih, icerik, ai_raporu) VALUES (?, ?, ?, ?, ?)",
			analiz.Sirket, analiz.ToplamTutar, analiz.Tarih, analiz.HamMetin, analiz.AiRaporu)
		
		if err != nil {
			c.JSON(500, gin.H{"hata": "Veritabanına kaydedilemedi: " + err.Error()})
			return
		}

		// 4. ADIM: Frontend'e başarı mesajı gönder
		c.JSON(200, gin.H{
			"mesaj":          "İşlem Başarılı!",
			"tespit_edilen":  analiz.ToplamTutar,
			"okunan_yazi":    analiz.HamMetin,
			"tarih":          analiz.Tarih,
			"sirket":         analiz.Sirket,
			"ai_raporu":      analiz.AiRaporu,
		})
	})

	// 5. GET: Geçmiş faturaları listeleme (ai_raporu eklendi)
	r.GET("/gecmis-faturalar", func(c *gin.Context) {
		// MANTIK: Sorguya 'ai_raporu' sütununu ekledik.
		rows, err := db.Query("SELECT id, sirket_adi, toplam_tutar, tarih, icerik, ai_raporu FROM faturalar ORDER BY id DESC")
		if err != nil {
			c.JSON(200, []string{}) 
			return
		}
		defer rows.Close()

		liste := []gin.H{} 
		for rows.Next() {
			var id int
			var sirket, tutar, tarih, icerik, ai_raporu string 
			
			// MANTIK: Scan işlemine ai_raporu'nu ekledik.
			err := rows.Scan(&id, &sirket, &tutar, &tarih, &icerik, &ai_raporu)
			if err != nil {
				continue
			}
			
			liste = append(liste, gin.H{
				"id":        id,
				"sirket":    sirket,
				"tutar":     tutar,
				"tarih":     tarih,
				"icerik":    icerik,
				"ai_raporu": ai_raporu, // Frontend'e gönderilecek pakete ekledik
			})
		}
		c.JSON(200, liste)
	})
	// 6. DELETE: Belirli bir faturayı veritabanından kalıcı olarak silme
	r.DELETE("/fatura-sil/:id", func(c *gin.Context) {
		id := c.Param("id") // URL'den silinecek faturanın ID'sini al

		// MANTIK: Veritabanına gidip sadece o ID'yi sil diyoruz
		sonuc, err := db.Exec("DELETE FROM faturalar WHERE id = ?", id)
		
		if err != nil {
			c.JSON(500, gin.H{"hata": "Veritabanı silme hatası: " + err.Error()})
			return
		}

		// Kaç satır etkilendi (silindi) kontrolü yapalım
		etkilenenKayit, _ := sonuc.RowsAffected()
		if etkilenenKayit == 0 {
			c.JSON(404, gin.H{"hata": "Bu ID ile bir fatura bulunamadı."})
			return
		}

		c.JSON(200, gin.H{"mesaj": "Fatura başarıyla imha edildi!"})
	})

	r.Run(":8080")
}

func pythonAnalizIste(dosyaYolu string) (AnalizSonucu, error) {
	var sonuc AnalizSonucu
	veri := map[string]string{"yol": dosyaYolu}
	jsonVeri, _ := json.Marshal(veri)

	resp, err := http.Post("http://localhost:5000/analiz", "application/json", bytes.NewBuffer(jsonVeri))
	if err != nil {
		return sonuc, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	_ = json.Unmarshal(body, &sonuc)

	return sonuc, nil
}