import pytest
from algoritma import calculate_next_set, is_isolation_exercise


# =============================================================================
# 1. ALT SINIR KİLİDİ VE DELOAD (EPLEY) TESTLERİ
# =============================================================================
class TestAltSinirVeDeload:
    def test_kapasite_min_rep_altindaysa_epley_deload_ve_alternatifsiz(self):
        """6-8 hedefte 5 tekrar RIR 0 (kapasite=5 < 6) -> Epley Deload, 2.5 katı, alternatif yok."""
        res = calculate_next_set(54, 6, 8, actual_reps=5, rir=0)
        assert res["status"] == "deload"
        assert res["primary_plan"]["weight"] == 50.0
        assert "alternative_plan" not in res

    def test_kapasite_min_repe_esitse_deload_yememeli(self):
        """6-8 hedefte 4 tekrar RIR 2 (kapasite=6 == min_rep) -> Kapasiten yetiyor (maintain)."""
        res = calculate_next_set(54, 6, 8, actual_reps=4, rir=2)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 54.0
        assert "alternative_plan" not in res

    def test_alt_sinir_kilidi_yuksek_rir_ile_kilo_artirmamali(self):
        """5-6 hedefte 3 tekrar RIR 8 (kapasite=11): alt sınır geçilmediği için kilo/Epley kilitli."""
        res = calculate_next_set(60, 5, 6, actual_reps=3, rir=8)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 60.0
        assert "alternative_plan" not in res

    def test_taban_agirlik_2_5kg_deload_yememeli(self):
        """2.5 kg taban ağırlık; kapasite < min_rep olsa da 0 kg'a düşmemeli."""
        res = calculate_next_set(2.5, 8, 10, actual_reps=4, rir=0, is_isolation=True)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 2.5


# =============================================================================
# 2. BİLEŞİK ÜST VÜCUT VE ALTERNATİF KURALI TESTLERİ
# =============================================================================
class TestBilesikUstVucut:
    def test_aralik_ici_normal_tekrar_artisi(self):
        """6-8 hedefte 7 tekrar RIR 1 (kapasite=8) -> aynı kilo, hedef 8 tekrar."""
        res = calculate_next_set(54, 6, 8, actual_reps=7, rir=1)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 54.0
        assert res["primary_plan"]["min_rep"] == 8
        assert "alternative_plan" not in res

    def test_ust_sinir_rir0_tekrari_1_artirmali(self):
        """6-8 hedefte 8 tekrar RIR 0 -> aynı kilo, hedef 9 tekrar."""
        res = calculate_next_set(54, 6, 8, actual_reps=8, rir=0)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 54.0
        assert res["primary_plan"]["min_rep"] == 9
        assert "alternative_plan" not in res

    def test_normal_artis_ondalikli_agirlikta_alternatif_uretmeli(self):
        """54 kg + 2.5 = 56.5 kg (ondalıklı) -> alternatif: 54 kg ile korumalı 9-10 tekrar."""
        res = calculate_next_set(54, 6, 8, actual_reps=8, rir=1)
        assert res["status"] == "progress"
        assert res["primary_plan"]["weight"] == 56.5
        assert res["alternative_plan"]["weight"] == 54.0
        assert res["alternative_plan"]["min_rep"] == 9
        assert res["alternative_plan"]["max_rep"] == 10

    def test_normal_artis_tam_sayida_alternatif_olmamali(self):
        """52.5 kg + 2.5 = 55 kg (tam sayı) -> alternatif üretilmemeli."""
        res = calculate_next_set(52.5, 6, 8, actual_reps=8, rir=1)
        assert res["status"] == "progress"
        assert res["primary_plan"]["weight"] == 55.0
        assert "alternative_plan" not in res

    def test_super_artis_tam_sayida_alternatifsiz_ondalikta_alternatifli(self):
        """54 + 5 = 59 kg (tam sayı -> alt yok); 52.5 + 5 = 57.5 kg (ondalıklı -> alt var)."""
        res_tam = calculate_next_set(54, 6, 8, actual_reps=10, rir=2)
        assert res_tam["status"] == "super_progress"
        assert res_tam["primary_plan"]["weight"] == 59.0
        assert "alternative_plan" not in res_tam

        res_ondalik = calculate_next_set(52.5, 6, 8, actual_reps=8, rir=3)
        assert res_ondalik["status"] == "super_progress"
        assert res_ondalik["primary_plan"]["weight"] == 57.5
        assert res_ondalik["alternative_plan"]["weight"] == 52.5
        assert res_ondalik["alternative_plan"]["min_rep"] == 9

    def test_epley_overload_kapasite_max_arti_5_ve_alternatifsiz(self):
        """6-8 hedefte 9 tekrar RIR 4 (kapasite=13 == max_rep + 5) -> Epley, 2.5 katı, alt yok."""
        res = calculate_next_set(54, 6, 8, actual_reps=9, rir=4)
        assert res["status"] == "super_progress"
        assert res["primary_plan"]["weight"] == 60.0
        assert "alternative_plan" not in res

    @pytest.mark.parametrize(
        "actual_reps, rir, expected_status, expected_weight",
        [
            (6, 0, "rep_progress", 54.0),    # kapasite 6  (== min_rep)
            (8, 0, "rep_progress", 54.0),    # kapasite 8  (== max_rep)
            (8, 1, "progress", 56.5),        # kapasite 9  (max + 1 -> +2.5)
            (8, 2, "progress", 56.5),        # kapasite 10 (max + 2 -> +2.5)
            (8, 3, "super_progress", 59.0),  # kapasite 11 (max + 3 -> +5.0)
            (8, 4, "super_progress", 59.0),  # kapasite 12 (max + 4 -> +5.0)
            (9, 4, "super_progress", 60.0),  # kapasite 13 (max + 5 -> Epley)
        ],
    )
    def test_ust_vucut_kapasite_merdiveni(self, actual_reps, rir, expected_status, expected_weight):
        res = calculate_next_set(54, 6, 8, actual_reps=actual_reps, rir=rir)
        assert res["status"] == expected_status
        assert res["primary_plan"]["weight"] == expected_weight


# =============================================================================
# 3. BİLEŞİK BACAK TESTLERİ (HİÇ ALTERNATİF YOK, EPLEY 5 KG KATI)
# =============================================================================
class TestBilesikBacak:
    @pytest.mark.parametrize(
        "actual_reps, rir, expected_status, expected_weight",
        [
            (8, 1, "progress", 105.0),        # Normal: +5 kg
            (8, 3, "super_progress", 110.0),  # Süper: +10 kg
            (10, 3, "super_progress", 115.0), # Epley: 5 kg katına yuvarlanır
            (14, 3, "super_progress", 125.0), # Büyük Epley: 5 kg katı
        ],
    )
    def test_bacak_adimlari_ve_alternatifsizlik(
        self, actual_reps, rir, expected_status, expected_weight
    ):
        res = calculate_next_set(
            100, 6, 8, actual_reps=actual_reps, rir=rir,
            is_lower_body=True, is_isolation=False
        )
        assert res["status"] == expected_status
        assert res["primary_plan"]["weight"] == expected_weight
        assert "alternative_plan" not in res


# =============================================================================
# 4. İZOLE EGZERSİZLER VE BACAK İZOLESİ ÖNCELİĞİ
# =============================================================================
class TestIzoleEgzersizler:
    def test_izole_normal_artis_tekrar_araligini_1_artirmali(self):
        """6-8 izolede kapasite max+1/+2 (8r RIR 1) -> ağırlık sabit, hedef 7-9 tekrar."""
        res = calculate_next_set(10, 6, 8, actual_reps=8, rir=1, is_isolation=True)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 10.0
        assert res["primary_plan"]["min_rep"] == 7
        assert res["primary_plan"]["max_rep"] == 9

    def test_izole_normal_artis_gerileme_korumasi(self):
        """6-8 izolede 9 tekrar RIR 0 (kapasite=9): 7-9'a düşürmemeli, 10 tekrar istemeli."""
        res = calculate_next_set(10, 6, 8, actual_reps=9, rir=0, is_isolation=True)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 10.0
        assert res["primary_plan"]["min_rep"] == 10

    def test_izole_super_artis_progress_donmeli_ve_ondalik_alternatif_kurali(self):
        """max+3/+4: izole +2.5 kg artar (status=progress); .5 ise alt var, tam sayı ise yok."""
        res_ondalik = calculate_next_set(10, 6, 8, actual_reps=8, rir=3, is_isolation=True)
        assert res_ondalik["status"] == "progress"
        assert res_ondalik["primary_plan"]["weight"] == 12.5
        assert res_ondalik["alternative_plan"]["weight"] == 10.0
        assert res_ondalik["alternative_plan"]["min_rep"] == 9

        res_tam = calculate_next_set(12.5, 6, 8, actual_reps=8, rir=3, is_isolation=True)
        assert res_tam["status"] == "progress"
        assert res_tam["primary_plan"]["weight"] == 15.0
        assert "alternative_plan" not in res_tam

    def test_bacak_izolesi_izole_kurallarina_girmeli(self):
        """Leg Extension (is_lower_body=True, is_isolation=True) +10 değil +2.5 artmalı ve .5 ise alt vermeli."""
        res = calculate_next_set(
            40, 6, 8, actual_reps=8, rir=3,
            is_lower_body=True, is_isolation=True
        )
        assert res["status"] == "progress"
        assert res["primary_plan"]["weight"] == 42.5
        assert res["alternative_plan"]["weight"] == 40.0

    def test_izole_epley_sahte_super_artis_korumasi(self):
        """İzole Epley'de artış < +5 kg ise progress, >= +5 kg ise super_progress dönmeli (alt yok)."""
        res_small = calculate_next_set(10, 6, 8, actual_reps=10, rir=3, is_isolation=True)
        assert res_small["status"] == "progress"
        assert res_small["primary_plan"]["weight"] == 12.5
        assert "alternative_plan" not in res_small

        res_big = calculate_next_set(20, 6, 8, actual_reps=13, rir=3, is_isolation=True)
        assert res_big["status"] == "super_progress"
        assert res_big["primary_plan"]["weight"] == 25.0
        assert "alternative_plan" not in res_big

    @pytest.mark.parametrize(
        "name, expected",
        [
            ("Preacher Dumbbell Curl", True),
            ("Leg Extension", True),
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
# 5. VÜCUT AĞIRLIĞI (0 KG) TESTLERİ
# =============================================================================
class TestVucutAgirligi:
    def test_vucut_agirligi_alt_sinir_alti_deload_yememeli(self):
        res = calculate_next_set(0, 6, 8, actual_reps=4, rir=0)
        assert res["status"] == "maintain"
        assert res["primary_plan"]["weight"] == 0.0
        assert "alternative_plan" not in res

    def test_vucut_agirligi_ust_sinir_rir0_tekrar_artisi_ve_alternatifsiz(self):
        res = calculate_next_set(0, 6, 8, actual_reps=8, rir=0)
        assert res["status"] == "rep_progress"
        assert res["primary_plan"]["weight"] == 0.0
        assert res["primary_plan"]["min_rep"] == 9
        assert "alternative_plan" not in res

    def test_vucut_agirligi_rahat_gecildiginde_agirlik_ekleme_alternatifi(self):
        res_2_5 = calculate_next_set(0, 6, 8, actual_reps=8, rir=1, is_isolation=False)
        assert res_2_5["status"] == "rep_progress"
        assert res_2_5["alternative_plan"]["weight"] == 2.5

        res_5 = calculate_next_set(0, 6, 8, actual_reps=10, rir=2, is_isolation=False)
        assert res_5["status"] == "rep_progress"
        assert res_5["alternative_plan"]["weight"] == 5.0

        res_iso = calculate_next_set(0, 6, 8, actual_reps=10, rir=2, is_isolation=True)
        assert res_iso["alternative_plan"]["weight"] == 2.5


# =============================================================================
# 6. DEĞİŞMEZLİK TESTLERİ (INVARIANT / PROPERTY TESTS — 11.088 KOMBİNASYON)
# =============================================================================
VALID_STATUSES = {"deload", "maintain", "rep_progress", "progress", "super_progress"}


def test_evrensel_degismezler_tum_kombinasyonlar():
    """
    11.088 farklı girdi kombinasyonu boyunca algoritmanın ASLA çiğnememesi
    gereken evrensel kuralları doğrular.
    """
    weights = [0.0, 2.5, 10.0, 12.5, 20.0, 52.5, 54.0, 60.0, 100.0]
    rep_ranges = [(5, 6), (6, 8), (8, 10), (10, 12)]
    actual_reps_list = [0, 1, 3, 5, 6, 8, 9, 10, 12, 15, 20]
    rirs = [0, 1, 2, 3, 4, 5, 7]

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
                            st = res["status"]
                            plan = res["primary_plan"]
                            new_w = plan["weight"]
                            alt = res.get("alternative_plan")

                            # Yasa 1: Geçerli status, boş olmayan mesaj ve geçerli sayılar
                            assert st in VALID_STATUSES
                            assert isinstance(plan["message"], str) and len(plan["message"]) > 5
                            assert new_w >= 0.0
                            assert plan["min_rep"] >= 1
                            assert plan["max_rep"] >= plan["min_rep"]

                            # Yasa 2: Vücut ağırlığı (0 kg) kuralları
                            if w == 0:
                                assert new_w == 0.0
                                if reps >= min_r and (reps + rir) > max_r:
                                    assert st == "rep_progress"
                                    assert alt is not None and alt["weight"] in (2.5, 5.0)
                                else:
                                    assert alt is None
                                continue

                            # Yasa 3: Alt sınır altı (deload veya alt sınır kilidi — hep alternatifsiz)
                            if reps < min_r:
                                assert new_w <= w
                                assert alt is None
                                if (reps + rir) < min_r and w > 2.5:
                                    assert st == "deload"
                                    assert new_w < w and new_w >= 2.5
                                    assert new_w % 2.5 == 0
                                else:
                                    assert st == "maintain" and new_w == w
                                continue

                            # Yasa 4: Alt sınır geçildiğinde kapasite merdiveni
                            diff = (reps + rir) - max_r
                            if diff <= 0:
                                assert st == "rep_progress" and new_w == w and alt is None
                            elif diff >= 5:
                                # Epley Overload: alternatif yok, temiz basamak
                                assert new_w > w and alt is None
                                if not is_iso and is_lower:
                                    assert new_w % 5.0 == 0 and st == "super_progress"
                                elif is_iso:
                                    assert new_w % 2.5 == 0
                                    expected_st = "super_progress" if round(new_w - w, 2) >= 5.0 else "progress"
                                    assert st == expected_st
                                else:
                                    assert new_w % 2.5 == 0 and st == "super_progress"
                            else:
                                # Normal / Süper artış (diff 1..4)
                                if st in ("progress", "super_progress"):
                                    assert new_w > w
                                    if (not is_iso and is_lower) or float(new_w).is_integer():
                                        assert alt is None
                                    else:
                                        assert alt is not None
                                        assert alt["weight"] == w
                                        assert alt["min_rep"] > reps
                                else:
                                    assert st == "rep_progress" and new_w == w and alt is None