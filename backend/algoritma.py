# =============================================================================
# 1. İZOLE EGZERSİZ TESPİTİ (İngilizce + Türkçe Özel Egzersiz Desteği)
# =============================================================================
ISOLATION_KEYWORDS = [
    # İngilizce
    "curl", "lateral", "raise", "rear delt", "fly", "pec deck",
    "pushdown", "extension", "kickback", "skull", "calf",
    "face pull", "shrug", "pullover", "crossover", "preacher",
    "hammer", "concentration", "adductor", "abductor",
    # Türkçe (kullanıcının eklediği özel egzersizler için)
    "açış", "acis", "yana", "ön kol", "on kol", "arka kol",
    "biceps", "triceps", "kalf", "bilek", "ense"
]


def is_isolation_exercise(exercise_name: str) -> bool:
    """Egzersiz adına bakarak hareketin izole olup olmadığını döndürür."""
    name = (exercise_name or "").lower()
    return any(keyword in name for keyword in ISOLATION_KEYWORDS)


# =============================================================================
# 2. BİLİMSEL KALİBRASYON FONKSİYONU (EPLEY e1RM DENKLEMİ)
# =============================================================================
def estimate_target_weight(
    current_weight: float,
    actual_reps: int,
    rir: int,
    min_rep: int,
    step: float = 2.5,
    is_overload: bool = False,
    is_isolation: bool = False
) -> float:
    """
    Ağırlık hedef aralık için aşırı hafif (overload) veya aşırı ağır (deload)
    seçildiğinde, Epley tahmini 1RM (e1RM) formülüyle gerçekçi hedef kiloyu hesaplar.
    """
    # Yüksek tekrar dayanıklılık sapmasını önlemek için 1-25 aralığında sınırla
    effective_reps = max(1, min(actual_reps + rir, 25))

    if effective_reps == 1:
        e1rm = current_weight
    else:
        e1rm = current_weight * (1 + effective_reps / 30.0)

    # Hedef: min_rep sayısını ortalama 2 tekrar güvenlik payıyla çıkarabilecek ağırlık
    target_effective_reps = min_rep + 2
    raw_weight = e1rm / (1 + target_effective_reps / 30.0)

    if is_overload:
        # Tek seferde aşırı sıçrama koruması (izolede max +%35 veya +5 kg; bileşikte max +%40)
        if is_isolation:
            max_safe = min(current_weight * 1.35, current_weight + 5.0)
        else:
            max_safe = current_weight * 1.40

        capped_weight = min(raw_weight, max_safe)
        target = round(capped_weight / 2.5) * 2.5

        if target <= current_weight:
            target = current_weight + step
        return target

    else:
        target = round(raw_weight / 2.5) * 2.5
        if target >= current_weight:
            target = max(2.5, current_weight - 2.5)
        return max(2.5, target)


# =============================================================================
# 3. EKİPMAN & PLAKA ALTERNATİFİ ÜRETİCİ
# =============================================================================
def build_alternative_plan(
    current_weight: float,
    target_weight: float,
    min_rep: int,
    max_rep: int,
    actual_reps: int,
    mode: str,
    is_isolation: bool = False
):
    """
    Salonda 1.25 kg plaka, ara dambıl (7.5 / 12.5 kg) veya ara makine kademesi
    bulunmadığında kullanıcının takılmadan devam edebilmesi için alternatif üretir.
    """
    # 1) DELOAD DURUMU: Sadece 5'in katı olmayan ara ağırlık (.5 kg) çıktıysa
    #    (ör. 92.5 kg -> 90 kg, 32.5 kg -> 30 kg) bir alt 5 kg katını alternatif ver.
    if mode == "deload":
        if target_weight % 5 != 0 and target_weight > 2.5:
            alt_weight = target_weight - 2.5
            return {
                "weight": alt_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"{target_weight:g} kg imkânı yoksa: {alt_weight:g} kg ile "
                    f"{min_rep}-{max_rep} tekrar deniyoruz."
                )
            }
        # Zaten 5'in katıysa (ör. 75 kg, 80 kg) ekstra alternatif gerekmez
        return None

    # 2) SÜPER İLERLEME (KALİBRASYON) DURUMU
    if mode == "super_progress":
        # 2a) Önerilen ağırlık 5'in katı değilse (ör. 80 -> 87.5 kg) ve bir alt 5'in katı (85 kg)
        #     hâlâ mevcut kilodan büyükse, 1.25 kg plaka gerektirmeyen 85 kg'ı (+1 tekrar bandıyla) öner.
        if target_weight % 5 != 0 and (target_weight - 2.5) > current_weight:
            alt_weight = target_weight - 2.5
            alt_min = min_rep + 1
            alt_max = max_rep + 1
            return {
                "weight": alt_weight,
                "min_rep": alt_min,
                "max_rep": alt_max,
                "message": (
                    f"{target_weight:g} kg imkânı yoksa: {alt_weight:g} kg ile "
                    f"{alt_min}-{alt_max} tekrar deniyoruz."
                )
            }

        # 2b) Önerilen ağırlık 5'in katıysa ama büyük sıçrama varsa (ör. 60 -> 70 kg),
        #     daha yumuşak bir ara basamak (65 kg) sun.
        if target_weight % 5 == 0 and (target_weight - 5.0) > current_weight:
            alt_weight = target_weight - 5.0
            alt_min = min_rep + 1
            alt_max = max_rep + 1
            return {
                "weight": alt_weight,
                "min_rep": alt_min,
                "max_rep": alt_max,
                "message": (
                    f"{target_weight:g} kg imkânı yoksa: {alt_weight:g} kg ile "
                    f"{alt_min}-{alt_max} tekrar deniyoruz."
                )
            }

        # 2c) Küçük dambıllarda (<= 15 kg) ara ağırlık (.5) çıktıysa (ör. 5 -> 7.5 kg, 10 -> 12.5 kg)
        #     ve kullanıcı zaten çok yüksek tekrar attıysa çift sayılı dambıl öner (6 kg, 12 kg).
        if target_weight % 5 != 0 and target_weight <= 15.0 and actual_reps >= max_rep + 2:
            even_weight = float(int(target_weight) - (int(target_weight) % 2))
            if even_weight > current_weight:
                return {
                    "weight": even_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"{target_weight:g} kg imkânı yoksa: {even_weight:g} kg ile "
                        f"{min_rep}-{max_rep} tekrar deniyoruz."
                    )
                }

        # 2d) Geriye kalan durumlar (ör. 45 -> 47.5 kg): Mevcut ağırlıkla tekrar aralığını büyüt
        alt_min = max(max_rep, actual_reps + 1)
        alt_max = alt_min + 2
        return {
            "weight": current_weight,
            "min_rep": alt_min,
            "max_rep": alt_max,
            "message": (
                f"{target_weight:g} kg imkânı yoksa: {current_weight:g} kg ile "
                f"{alt_min}-{alt_max} tekrar deniyoruz."
            )
        }

    # 3) NORMAL İLERLEME (PROGRESS) DURUMU — Hem bileşik hem izole
    if mode == "progress":
        # İzole harekette zaten genişletilmiş sınıra (max_rep + 2) ulaşıldıysa onun üstüne koy
        base_rep = (max_rep + 2) if is_isolation else max_rep
        alt_min = max(base_rep, actual_reps)
        alt_max = alt_min + 2
        return {
            "weight": current_weight,
            "min_rep": alt_min,
            "max_rep": alt_max,
            "message": (
                f"{target_weight:g} kg imkânı yoksa: {current_weight:g} kg ile "
                f"{alt_min}-{alt_max} tekrar deniyoruz."
            )
        }

    return None


# =============================================================================
# 4. ANA ALGORİTMA (HİBRİT YAPI — SIFIR TEKNİK JARGON)
# =============================================================================
def calculate_next_set(
    current_weight: float,
    min_rep: int,
    max_rep: int,
    actual_reps: int,
    rir: int,
    is_lower_body: bool = False,
    is_isolation: bool = False
) -> dict:
    """
    Kullanıcının tamamladığı sete göre zamansız, samimi ve yeni başlayan dostu
    bir sonraki set/antrenman önerisini üretir.
    """
    total_capacity = actual_reps + rir

    # =========================================================================
    # A. İZOLE EGZERSİZLER
    # =========================================================================
    if is_isolation:
        extended_min = max_rep
        extended_max = max_rep + 2

        # 1) Aşırı hafif ağırlık kalibrasyonu (Epley)
        if actual_reps >= min_rep and total_capacity >= max_rep + 5:
            new_weight = estimate_target_weight(
                current_weight, actual_reps, rir, min_rep,
                step=2.5, is_overload=True, is_isolation=True
            )
            result = {
                "status": "super_progress",
                "primary_plan": {
                    "weight": new_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Bu ağırlık sana bayağı hafif geldi! Yeni ağırlık: {new_weight:g} kg, "
                        f"{min_rep}-{max_rep} tekrar deniyoruz."
                    )
                }
            }
            alt = build_alternative_plan(
                current_weight, new_weight, min_rep, max_rep, actual_reps,
                mode="super_progress", is_isolation=True
            )
            if alt:
                result["alternative_plan"] = alt
            return result

        # 2) Genişletilmiş üst sınıra ulaştıysa (ör. 8-10 şablonunda 12+)
        elif actual_reps >= extended_max:
            if rir >= 1:
                new_weight = current_weight + 2.5
                result = {
                    "status": "progress",
                    "primary_plan": {
                        "weight": new_weight,
                        "min_rep": min_rep,
                        "max_rep": max_rep,
                        "message": (
                            f"Artış zamanı! Yeni ağırlık: {new_weight:g} kg, "
                            f"{min_rep}-{max_rep} tekrar deniyoruz."
                        )
                    }
                }
                alt = build_alternative_plan(
                    current_weight, new_weight, min_rep, max_rep, actual_reps,
                    mode="progress", is_isolation=True
                )
                if alt:
                    result["alternative_plan"] = alt
                return result
            else:
                return {
                    "status": "consolidate",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": extended_min,
                        "max_rep": extended_max,
                        "message": (
                            f"{extended_max} tekrara ulaştın ama son tekrarlar çok zorladı. "
                            f"{current_weight:g} kg ile daha rahat ve kontrollü çıkarınca ağırlığı artırıyoruz."
                        )
                    }
                }

        # 3) Ara adım (ör. 8-10 şablonunda 11 tekrar) -> 12'ye tamamla
        elif actual_reps == max_rep + 1:
            return {
                "status": "maintain",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": extended_max,
                    "max_rep": extended_max,
                    "message": (
                        f"Çok yaklaştın! {current_weight:g} kg koru, "
                        f"yeni hedef: {extended_max} tekrar deniyoruz."
                    )
                }
            }

        # 4) Şablonun kendi üst sınırına ulaştıysa (ör. 8-10'da 10 tekrar)
        elif actual_reps == max_rep:
            if rir >= 2:
                return {
                    "status": "rep_progress",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": extended_min,
                        "max_rep": extended_max,
                        "message": (
                            f"Harika kontrol! {current_weight:g} kg koru, "
                            f"yeni hedef: {extended_min}-{extended_max} tekrar deniyoruz."
                        )
                    }
                }
            else:
                next_rep = max_rep + 1
                return {
                    "status": "rep_progress",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": next_rep,
                        "max_rep": extended_max,
                        "message": (
                            f"Üst sınıra ulaştın! {current_weight:g} kg koru, "
                            f"yeni hedef: {next_rep} tekrar deniyoruz."
                        )
                    }
                }

        # 5) Şablon aralığının içindeyse (ör. 8-10'da 8 veya 9 tekrar)
        elif min_rep <= actual_reps < max_rep:
            target_rep = actual_reps + 1
            return {
                "status": "maintain",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": target_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Ağırlığı koru: {current_weight:g} kg. "
                        f"Yeni hedef: {target_rep} tekrar deniyoruz."
                    )
                }
            }

        # 6) Minimum tekrarın altındaysa
        else:
            if total_capacity >= min_rep:
                return {
                    "status": "maintain",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": min_rep,
                        "max_rep": max_rep,
                        "message": (
                            f"Biraz daha çıkacak gücün varmış! {current_weight:g} kg koru, "
                            f"en az {min_rep} tekrara kadar zorlamayı deniyoruz."
                        )
                    }
                }

            if current_weight <= 2.5:
                return {
                    "status": "maintain",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": min_rep,
                        "max_rep": max_rep,
                        "message": (
                            f"Ağırlık şu an en düşük seviyede. {current_weight:g} kg ile "
                            f"formu koruyarak tekrar artırmaya odaklanalım."
                        )
                    }
                }

            deload_weight = estimate_target_weight(
                current_weight, actual_reps, rir, min_rep,
                step=2.5, is_overload=False, is_isolation=True
            )
            result = {
                "status": "deload",
                "primary_plan": {
                    "weight": deload_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Ağırlık hedef aralık için fazla geldi. {deload_weight:g} kg ile "
                        f"{min_rep}-{max_rep} tekrar deniyoruz."
                    )
                }
            }
            alt = build_alternative_plan(
                current_weight, deload_weight, min_rep, max_rep, actual_reps,
                mode="deload", is_isolation=True
            )
            if alt:
                result["alternative_plan"] = alt
            return result

    # =========================================================================
    # B. BİLEŞİK (COMPOUND) EGZERSİZLER (Bench Press, Squat, Row vb.)
    # =========================================================================
    step = 5.0 if is_lower_body else 2.5

    # 1) Süper ilerleme / Kalibrasyon (Epley)
    if actual_reps >= min_rep and total_capacity >= max_rep + 3:
        new_weight = estimate_target_weight(
            current_weight, actual_reps, rir, min_rep,
            step=step, is_overload=True, is_isolation=False
        )
        result = {
            "status": "super_progress",
            "primary_plan": {
                "weight": new_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Çok rahat geldi! Yeni ağırlık: {new_weight:g} kg, "
                    f"{min_rep}-{max_rep} tekrar deniyoruz."
                )
            }
        }
        alt = build_alternative_plan(
            current_weight, new_weight, min_rep, max_rep, actual_reps,
            mode="super_progress", is_isolation=False
        )
        if alt:
            result["alternative_plan"] = alt
        return result

    # 2) Normal ilerleme (Üst sınıra ulaştı ve tükenmeden bitirdi)
    elif actual_reps >= max_rep and total_capacity > max_rep:
        new_weight = current_weight + step
        result = {
            "status": "progress",
            "primary_plan": {
                "weight": new_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Yeni ağırlık: {new_weight:g} kg. "
                    f"{min_rep}-{max_rep} tekrar deniyoruz."
                )
            }
        }
        alt = build_alternative_plan(
            current_weight, new_weight, min_rep, max_rep, actual_reps,
            mode="progress", is_isolation=False
        )
        if alt:
            result["alternative_plan"] = alt
        return result

    # 3) Üst sınıra ulaşıldı ama son tekrarlar çok zorladı (tükeniş)
    elif actual_reps >= max_rep and rir == 0:
        return {
            "status": "consolidate",
            "primary_plan": {
                "weight": current_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Üst sınıra ulaştın ama son tekrarlar çok zorladı. {current_weight:g} kg ile "
                    f"daha rahat ve kontrollü çıkarınca ağırlığı artırıyoruz."
                )
            }
        }

    # 4) Aralık içinde
    elif min_rep <= actual_reps < max_rep:
        target_rep = actual_reps + 1
        return {
            "status": "maintain",
            "primary_plan": {
                "weight": current_weight,
                "min_rep": target_rep,
                "max_rep": max_rep,
                "message": (
                    f"Ağırlığı koru: {current_weight:g} kg. "
                    f"Yeni hedef: {target_rep} tekrar deniyoruz."
                )
            }
        }

    # 5) Minimum tekrarın altında
    else:
        if total_capacity >= min_rep:
            return {
                "status": "maintain",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Biraz daha çıkacak gücün varmış! {current_weight:g} kg koru, "
                        f"en az {min_rep} tekrara kadar zorlamayı deniyoruz."
                    )
                }
            }

        if current_weight <= 2.5:
            return {
                "status": "maintain",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Ağırlık şu an en düşük seviyede. {current_weight:g} kg ile "
                        f"formu koruyarak tekrar artırmaya odaklanalım."
                    )
                }
            }

        deload_weight = estimate_target_weight(
            current_weight, actual_reps, rir, min_rep,
            step=2.5, is_overload=False, is_isolation=False
        )
        result = {
            "status": "deload",
            "primary_plan": {
                "weight": deload_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Ağırlık hedef aralık için fazla geldi. {deload_weight:g} kg ile "
                    f"{min_rep}-{max_rep} tekrar deniyoruz."
                )
            }
        }
        alt = build_alternative_plan(
            current_weight, deload_weight, min_rep, max_rep, actual_reps,
            mode="deload", is_isolation=False
        )
        if alt:
            result["alternative_plan"] = alt
        return result