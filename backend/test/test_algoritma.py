import pytest
from algoritma import calculate_next_set, is_isolation_exercise


# =============================================================================
# 1. REGRESYON TESTLERİ (Salonda Gerçekten Yakalanan Bug'lar)
# =============================================================================
class TestSalonRegresyonlari:
    def test_lat_pulldown_54kg_10rep_rir2_epleye_girmemeli(self):
        """
        6-8 hedefte 54 kg x 10 RIR 2 (kapasite=12):
        Epley eşiği (max_rep + 4 = 12) aşılmadığı için klasik Süper Artış (+5 kg) çalışmalı.
        """
        res = calculate_next_set(
            current_weight=54, min_rep=6, max_rep=8,
            actual_reps=10, rir=2, is_lower_body=False, is_isolation=False
        )
        assert res["status"] == "super_progress"
        assert res["primary_plan"]["weight"] == 59.0
        assert res["alternative_plan"]["weight"] == 56.5
        assert res["alternative_plan"]["min_rep"] == 7
        assert res["alternative_plan"]["max_rep"] == 9

    def test_cable_row_54kg_12rep_rir1_yuvarlama_ve_sahte_alternatif_olmamali(self):
        """
        8-10 hedefte 54 kg x 12 RIR 1 (kapasite=13):
        54 kg yuvarlanmamalı; +5 kg ile 59 kg, alternatif ise 56.5 kg olmalı.
        """
        res = calculate_next_set(
            current_weight=54, min_rep=8, max_rep=10,
            actual_reps=12, rir=1, is_lower_body=False, is_isolation=False
        )
        assert res["status"] == "super_progress"
        assert res["primary_plan"]["weight"] == 59.0
        assert res["alternative_plan"]["weight"] == 56.5

    def test_preacher_curl_12_5kg_8rep_rir0_rep_progress_donmeli(self):
        """
        İzole 6-8 hedefte 12.5 kg x 8 RIR 0:
        Kilo artırmamalı, rep_progress statüsüyle 9 tekrar hedeflemeli.
        """
        res = calculate_next_set(
            current_weight=12.5, min_rep=6, max_rep=8,
            actual_reps=8, rir=0, is_lower_body=False, is_isolation=True
        )
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 12.5
        assert res["primary_plan"]["min_rep"] == 9


# =============================================================================
# 2. SINIR DEĞER ANALİZİ (BVA — Boundary Value Analysis)
# =============================================================================
class TestSinirDegerleri:
    def test_deload_siniri_esitlik_deload_yememeli(self):
        """kapasite == min_rep (6 == 6) deload YEMEMELİ, 7 tekrara devam etmeli."""
        res = calculate_next_set(54, 6, 8, actual_reps=6, rir=0)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 54.0
        assert res["primary_plan"]["min_rep"] == 7

    def test_deload_siniri_bir_alti_deload_yemeli(self):
        """kapasite == min_rep - 1 (5 < 6) Epley Deload tetiklemeli."""
        res = calculate_next_set(54, 6, 8, actual_reps=5, rir=0)
        assert res["status"] == "deload"
        assert res["primary_plan"]["weight"] < 54.0
        assert res["primary_plan"]["weight"] == 51.5

    def test_alt_sinir_kilidi_dusuk_tekrar_yuksek_rir(self):
        """5-6 hedefte 3 tekrar RIR 5 (kapasite=8): alt sınır geçilmediği için kilo ARTMAMALI."""
        res = calculate_next_set(60, 5, 6, actual_reps=3, rir=5)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 60.0

    def test_alt_sinir_gecildiginde_yuksek_rir_artis_acmali(self):
        """5-6 hedefte 5 tekrar RIR 3 (kapasite=8): alt sınır geçildiği için +2.5 kg artmalı."""
        res = calculate_next_set(60, 5, 6, actual_reps=5, rir=3)
        assert res["status"] == "progress"
        assert res["primary_plan"]["weight"] == 62.5
        assert res["alternative_plan"]["weight"] == 60.0

    def test_ust_sinir_rir0_rir_jargonu_olmadan_plus1_tekrar_istemeli(self):
        """6-8 hedefte 8 tekrar RIR 0 -> RIR kelimesi geçmeden +1 tekrar (9) istemeli."""
        res = calculate_next_set(54, 6, 8, actual_reps=8, rir=0)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 54.0
        assert res["primary_plan"]["min_rep"] == 9
        assert "9 tekrar" in res["primary_plan"]["message"]
        assert "rir" not in res["primary_plan"]["message"].lower()

    @pytest.mark.parametrize(
        "actual_reps, rir, expected_status, expected_weight",
        [
            # 6-8 üst vücut bileşik, 54 kg üzerinden kapasite basamakları:
            (8, 0, "rep_progress", 54.0),    # kapasite 8  (== max_rep)
            (8, 1, "progress", 56.5),        # kapasite 9  (max_rep + 1) -> +2.5
            (8, 2, "progress", 56.5),        # kapasite 10 (max_rep + 2) -> +2.5
            (8, 3, "super_progress", 59.0),  # kapasite 11 (max_rep + 3) -> +5.0
            (8, 4, "super_progress", 59.0),  # kapasite 12 (max_rep + 4) -> +5.0 (Epley YOK)
            (9, 4, "super_progress", 61.5),  # kapasite 13 (> max_rep + 4) -> Epley Overload
        ],
    )
    def test_ust_vucut_bilesik_kapasite_merdiveni(
        self, actual_reps, rir, expected_status, expected_weight
    ):
        res = calculate_next_set(54, 6, 8, actual_reps=actual_reps, rir=rir)
        assert res["status"] == expected_status
        assert res["primary_plan"]["weight"] == expected_weight

    @pytest.mark.parametrize(
        "actual_reps, rir, expected_status, expected_weight, expected_alt_weight",
        [
            # 6-8 bacak bileşik (Squat), 100 kg üzerinden:
            (8, 1, "progress", 105.0, 100.0),        # Normal: +5 kg
            (8, 3, "super_progress", 110.0, 105.0),  # Süper: +10 kg
            (11, 2, "super_progress", 115.0, 110.0), # Epley: > max_rep + 4
        ],
    )
    def test_bacak_bilesik_adimlari(
        self, actual_reps, rir, expected_status, expected_weight, expected_alt_weight
    ):
        res = calculate_next_set(
            100, 6, 8, actual_reps=actual_reps, rir=rir,
            is_lower_body=True, is_isolation=False
        )
        assert res["status"] == expected_status
        assert res["primary_plan"]["weight"] == expected_weight
        assert res["alternative_plan"]["weight"] == expected_alt_weight


# =============================================================================
# 3. İZOLE, VÜCUT AĞIRLIĞI VE YARDIMCI FONKSİYON TESTLERİ
# =============================================================================
class TestIzoleVeOzelDurumlar:
    def test_bacak_izole_hareketi_izole_koluna_girmeli(self):
        """Leg Extension (is_lower_body=True, is_isolation=True) +5 değil +2.5 kg artmalı."""
        res = calculate_next_set(
            40, 8, 10, actual_reps=12, rir=1,
            is_lower_body=True, is_isolation=True
        )
        assert res["status"] == "progress"
        assert res["primary_plan"]["weight"] == 42.5

    def test_izole_genisletilmis_sinir_rir0_plus1_tekrar(self):
        """İzole 6-8'de genişletilmiş sınır 10. 10 tekrar RIR 0 -> 11 tekrar iste."""
        res = calculate_next_set(12.5, 6, 8, actual_reps=10, rir=0, is_isolation=True)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 12.5
        assert res["primary_plan"]["min_rep"] == 11

    def test_vucut_agirligi_sifir_kg_deload_yememeli(self):
        """0 kg (Barfiks/Şınav) hiçbir koşulda negatif kiloya veya deload'a düşmemeli."""
        res = calculate_next_set(0, 6, 8, actual_reps=3, rir=0)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 0.0

    def test_en_dusuk_agirlik_2_5kg_deload_yememeli(self):
        """2.5 kg taban ağırlık; deload ile 0 kg'a düşmemeli."""
        res = calculate_next_set(2.5, 8, 10, actual_reps=4, rir=0, is_isolation=True)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 2.5

    @pytest.mark.parametrize(
        "name, expected",
        [
            ("Preacher Dumbbell Curl", True),
            ("Yana Açış", True),
            ("Pec Deck Fly", True),
            ("Lat Pulldown", False),
            ("Barbell Squat", False),
            ("", False),
        ],
    )
    def test_is_isolation_exercise_tespiti(self, name, expected):
        assert is_isolation_exercise(name) is expected


# =============================================================================
# 4. DEĞİŞMEZLİK TESTLERİ (INVARIANT / PROPERTY TESTS — 5.184 KOMBİNASYON)
# =============================================================================
VALID_STATUSES = {"progress", "super_progress", "rep_progress", "maintain", "deload"}


def test_evrensel_degismezler_tum_kombinasyonlar():
    """
    Algoritmanın 5.184 gerçekçi ve uç kombinasyon boyunca ASLA çiğnememesi
    gereken temel yasaları doğrular.
    """
    weights = [0.0, 2.5, 12.5, 54.0, 60.0, 100.0]
    rep_ranges = [(5, 6), (6, 8), (8, 10), (10, 12)]
    actual_reps_list = [1, 3, 5, 6, 8, 10, 12, 15, 20]
    rirs = [0, 1, 2, 3, 4, 6]

    for w in weights:
        for min_r, max_r in rep_ranges:
            for reps in actual_reps_list:
                for rir in rirs:
                    for is_lower in (False, True):
                        for is_iso in (False, True):
                            res = calculate_next_set(
                                w, min_r, max_r, reps, rir,
                                is_lower_body=is_lower, is_isolation=is_iso
                            )
                            status = res["status"]
                            plan = res["primary_plan"]
                            new_w = plan["weight"]
                            alt = res.get("alternative_plan")

                            # Yasa 1: Geçerli status ve boş olmayan mesaj
                            assert status in VALID_STATUSES
                            assert isinstance(plan["message"], str) and len(plan["message"]) > 5

                            # Yasa 2: Ağırlık ve tekrar sınırları bozulamaz
                            assert new_w >= 0.0
                            assert plan["min_rep"] >= 1
                            assert plan["max_rep"] >= plan["min_rep"]

                            # Yasa 3: Status ile ağırlık yönü her zaman tutarlı olmalı
                            if status in ("progress", "super_progress"):
                                assert new_w > w
                            elif status == "deload":
                                assert new_w < w
                                assert new_w >= 2.5
                            elif status in ("maintain", "rep_progress"):
                                assert new_w == w

                            # Yasa 4: Alt sınır kilidi (actual_reps < min_rep ise kilo asla artamaz)
                            if w > 0 and reps < min_r:
                                assert new_w <= w

                            # Yasa 5: Deload sadece kapasite < min_rep olduğunda olabilir
                            if status == "deload":
                                assert (reps + rir) < min_r

                            # Yasa 6: Alternatif plan varsa mantıklı olmalı (+1 kg gibi anlamsız fark yasak)
                            if alt and w > 0:
                                assert alt["weight"] < new_w
                                assert alt["weight"] >= 2.5
                                if status in ("progress", "super_progress") and alt["weight"] > w:
                                    assert round(alt["weight"] - w, 2) >= 2.5