# =============================================================================
# 1. İZOLE EGZERSİZ TESPİTİ (İngilizce + Türkçe Özel Egzersiz Desteği)
# =============================================================================
ISOLATION_KEYWORDS = [
    # İngilizce
    "curl", "lateral", "raise", "rear delt", "fly", "pec deck",
    "pushdown", "extension", "kickback", "skull", "calf",
    "face pull", "shrug", "pullover", "crossover", "preacher",
    "hammer", "concentration", "adductor", "abductor", "butterfly",
    # Türkçe (kullanıcının eklediği özel egzersizler için)
    "açış", "acis", "yana", "ön kol", "on kol", "arka kol",
    "arka omuz", "yan omuz", "ön omuz", "on omuz", "kelebek",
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
    is_isolation: bool = False,
    round_unit: float = 2.5
) -> float:
    """
    Ağırlık hedef aralık için aşırı hafif (overload: kapasite > max_rep + 4)
    veya aşırı ağır (deload: kapasite < min_rep) seçildiğinde Epley e1RM
    formülüyle gerçekçi hedef kiloyu hesaplar.

    Mevcut makine/plaka ağırlığını yuvarlamaz; yalnızca eklenecek/çıkarılacak
    farkı (delta) temiz basamaklara (2.5 veya 5.0 kg) oturtur.
    """
    effective_reps = max(1, min(actual_reps + rir, 25))

    if effective_reps == 1:
        e1rm = current_weight
    else:
        e1rm = current_weight * (1 + effective_reps / 30.0)

    target_effective_reps = (min_rep + 2) if is_overload else (min_rep + 1)
    raw_weight = e1rm / (1 + target_effective_reps / 30.0)

    if is_overload:
        # Aşırı sıçrama koruması (izolede max +%35 veya +5 kg; bileşikte max +%40)
        # Ancak alt sınır (step) hiçbir zaman aşım koruması yüzünden küçültülmez.
        if is_isolation:
            max_safe = max(min(current_weight * 1.35, current_weight + 5.0), current_weight + step)
        else:
            max_safe = max(current_weight * 1.40, current_weight + step)

        capped_weight = min(raw_weight, max_safe)
        delta = capped_weight - current_weight
        rounded_delta = round(delta / round_unit) * round_unit

        if rounded_delta < step:
            rounded_delta = step

        return round(current_weight + rounded_delta, 2)

    else:
        delta = current_weight - raw_weight
        rounded_delta = round(delta / 2.5) * 2.5

        if rounded_delta < 2.5:
            rounded_delta = 2.5

        target = round(current_weight - rounded_delta, 2)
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
    rir: int,
    mode: str,
    is_isolation: bool = False,
    step: float = 2.5
):
    """
    Salonda 1.25 kg plaka, ara dambıl veya ara makine kademesi bulunmadığında
    kullanıcının takılmadan devam edebilmesi için mantıklı alternatif üretir.
    """
    effective_capacity = min(actual_reps + rir, 25)
    base_rep = (max_rep + 2) if is_isolation else max_rep

    # 1) DELOAD DURUMU: Düşüş 5 kg'ın katı değilse (ör. -2.5 veya -7.5 kg)
    #    bir alt 5 kg katı düşüşünü (ör. -5 veya -10 kg) alternatif ver.
    if mode == "deload":
        drop = round(current_weight - target_weight, 2)
        if drop % 5 != 0 and target_weight > 2.5:
            alt_weight = round(target_weight - 2.5, 2)
            return {
                "weight": alt_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"{target_weight:g} kg imkânı yoksa: {alt_weight:g} kg ile "
                    f"{min_rep}-{max_rep} tekrar deniyoruz."
                )
            }
        return None

    # 2) SÜPER İLERLEME / EPLEY OVERLOAD DURUMU
    if mode == "super_progress":
        diff = round(target_weight - current_weight, 2)

        # 2a) +10 kg ve üzeri sıçramalarda 5 kg daha yumuşak ara basamak sun
        #     (ör. 100 -> 110 kg için 105 kg; 100 -> 125 kg için 120 kg)
        if diff >= 10.0 and (target_weight - 5.0) >= current_weight + step:
            alt_weight = round(target_weight - 5.0, 2)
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

        # 2b) En az iki standart adım sıçramada (ör. üst vücut +5 / +7.5 kg)
        #     bir alt adımı (ör. +2.5 / +5 kg) alternatif ver
        if diff >= step * 2:
            alt_weight = round(target_weight - step, 2)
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

        # 2c) Geriye kalan durumlar: Mevcut ağırlıkla tekrar artışı
        alt_min = max(base_rep + 1, actual_reps + 1, effective_capacity - 1)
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
    #    Makinede ara ağırlık yoksa (ör. 56.5 kg) mevcut ağırlıkta tekrar artır.
    if mode == "progress":
        alt_min = max(base_rep + 1, actual_reps + 1, effective_capacity - 1)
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
# 4. VÜCUT AĞIRLIĞI (0 KG) ÖZEL İLERLEME PLANI
# =============================================================================
def _calculate_bodyweight_next_set(
    min_rep: int,
    max_rep: int,
    actual_reps: int,
    rir: int,
    is_isolation: bool = False
) -> dict:
    """
    Vücut ağırlığıyla (0 kg) yapılan hareketlerde ana ilerlemeyi tekrar artışı
    üzerinden kurar; üst sınır rahat aşıldığında ağırlık eklemeyi alternatif sunar.
    """
    total_capacity = actual_reps + rir
    effective_capacity = min(total_capacity, 25)

    # 1) Üst sınır rahat geçildiyse veya aralık içinde yüksek kapasite varsa -> Tekrar artır, alternatif: +kg
    if (actual_reps >= max_rep and total_capacity > max_rep) or (
        actual_reps >= min_rep and total_capacity >= max_rep + 2
    ):
        next_min = max(max_rep + 1, actual_reps + 1, effective_capacity - 1)
        next_max = next_min + 2
        alt_weight = 5.0 if (not is_isolation and total_capacity >= max_rep + 4) else 2.5

        intro = (
            "Vücut ağırlığı çok rahat geldi!"
            if total_capacity >= max_rep + 2
            else "Harika ilerleme!"
        )
        return {
            "status": "rep_progress",
            "primary_plan": {
                "weight": 0.0,
                "min_rep": next_min,
                "max_rep": next_max,
                "message": f"{intro} Vücut ağırlığıyla yeni hedef: {next_min}-{next_max} tekrar deniyoruz."
            },
            "alternative_plan": {
                "weight": alt_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Ağırlık ekleme imkânın varsa: +{alt_weight:g} kg ekleyerek "
                    f"{min_rep}-{max_rep} tekrar deniyoruz."
                )
            }
        }

    # 2) Üst sınıra RIR 0 ile ulaşıldıysa -> +1 tekrar hedefle
    if actual_reps >= max_rep and rir == 0:
        next_rep = max_rep + 1
        return {
            "status": "rep_progress",
            "primary_plan": {
                "weight": 0.0,
                "min_rep": next_rep,
                "max_rep": next_rep,
                "message": (
                    f"Üst sınıra ulaştın! Vücut ağırlığıyla {next_rep} tekrar "
                    f"yaparsan hedefi bir üst seviyeye taşıyacağız."
                )
            }
        }

    # 3) Aralık içindeyse
    if min_rep <= actual_reps < max_rep:
        if total_capacity > max_rep:
            return {
                "status": "rep_progress",
                "primary_plan": {
                    "weight": 0.0,
                    "min_rep": max_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Çok rahat görünüyor! Vücut ağırlığıyla doğrudan "
                        f"{max_rep} tekrarı zorlayalım."
                    )
                }
            }

        target_rep = actual_reps + 1
        return {
            "status": "maintain",
            "primary_plan": {
                "weight": 0.0,
                "min_rep": target_rep,
                "max_rep": max_rep,
                "message": f"Vücut ağırlığıyla devam. Yeni hedef: {target_rep} tekrar deniyoruz."
            }
        }

    # 4) Minimum tekrarın altındaysa
    if total_capacity >= max_rep:
        return {
            "status": "maintain",
            "primary_plan": {
                "weight": 0.0,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Cebinde fazlasıyla tekrar varmış! Vücut ağırlığıyla "
                    f"{min_rep}-{max_rep} aralığının üstüne kadar zorlamayı deniyoruz."
                )
            }
        }

    if total_capacity >= min_rep:
        return {
            "status": "maintain",
            "primary_plan": {
                "weight": 0.0,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    f"Biraz daha çıkacak gücün varmış! Vücut ağırlığıyla "
                    f"en az {min_rep} tekrara kadar zorlamayı deniyoruz."
                )
            }
        }

    return {
        "status": "maintain",
        "primary_plan": {
            "weight": 0.0,
            "min_rep": min_rep,
            "max_rep": max_rep,
            "message": (
                "Vücut ağırlığıyla hedef aralığa yaklaşmaya odaklanalım; "
                "formu koruyarak tekrar artırmayı deniyoruz."
            )
        }
    }


# =============================================================================
# 5. ANA ALGORİTMA (KLASİK AĞIRLIK ADIMLARI + UÇ DURUM EPLEY KALİBRASYONU)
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
    Kullanıcının tamamladığı sete göre zamansız, samimi ve salon gerçeklerine
    uygun bir sonraki set/antrenman önerisini üretir.
    """
    # Vücut ağırlığı (0 kg) hareketleri için özel akış
    if current_weight == 0:
        return _calculate_bodyweight_next_set(
            min_rep=min_rep,
            max_rep=max_rep,
            actual_reps=actual_reps,
            rir=rir,
            is_isolation=is_isolation
        )

    total_capacity = actual_reps + rir

    # =========================================================================
    # A. İZOLE EGZERSİZLER
    # =========================================================================
    if is_isolation:
        step = 2.5
        extended_max = max_rep + 2

        # 1) Epley Overload: Yalnızca alt sınır geçildiyse ve kapasite > max_rep + 4
        if actual_reps >= min_rep and total_capacity > max_rep + 4:
            new_weight = estimate_target_weight(
                current_weight, actual_reps, rir, min_rep,
                step=step, is_overload=True, is_isolation=True, round_unit=2.5
            )
            is_true_super = round(new_weight - current_weight, 2) >= step * 2
            status = "super_progress" if is_true_super else "progress"
            message = (
                f"Bu ağırlık sana bayağı hafif geldi! Yeni ağırlık: {new_weight:g} kg, "
                f"{min_rep}-{max_rep} tekrar deniyoruz."
                if is_true_super else
                f"Artış zamanı! Yeni ağırlık: {new_weight:g} kg, "
                f"{min_rep}-{max_rep} tekrar deniyoruz."
            )
            result = {
                "status": status,
                "primary_plan": {
                    "weight": new_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": message
                }
            }
            alt = build_alternative_plan(
                current_weight, new_weight, min_rep, max_rep, actual_reps, rir,
                mode=status, is_isolation=True, step=step
            )
            if alt:
                result["alternative_plan"] = alt
            return result

        # 2) Normal ağırlık artışı (İzole formülü: genişletilmiş üst sınır geçildiyse)
        elif (actual_reps >= extended_max and total_capacity > extended_max) or (
            actual_reps >= min_rep and total_capacity >= extended_max + 2
        ):
            new_weight = round(current_weight + step, 2)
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
                current_weight, new_weight, min_rep, max_rep, actual_reps, rir,
                mode="progress", is_isolation=True, step=step
            )
            if alt:
                result["alternative_plan"] = alt
            return result

        # 3) Genişletilmiş üst sınıra RIR 0 ile ulaştıysa -> +1 tekrar yaparsa kilo artışı
        elif actual_reps >= extended_max:
            next_rep = extended_max + 1
            return {
                "status": "rep_progress",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": next_rep,
                    "max_rep": next_rep,
                    "message": (
                        f"{extended_max} tekrara ulaştın! {current_weight:g} kg koru; "
                        f"{next_rep} tekrar yaparsan ağırlığı artıracağız."
                    )
                }
            }

        # 4) Ara adım (ör. 8-10 şablonunda 11 tekrar) -> 12'ye tamamla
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

        # 5) Şablonun kendi üst sınırına ulaştıysa (ör. 8-10'da 10 tekrar)
        elif actual_reps == max_rep:
            if total_capacity > extended_max:
                return {
                    "status": "rep_progress",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": extended_max,
                        "max_rep": extended_max,
                        "message": (
                            f"Harika kontrol! {current_weight:g} kg koru, "
                            f"doğrudan {extended_max} tekrarı zorlayalım."
                        )
                    }
                }
            elif rir >= 2:
                next_rep = max_rep + 1
                return {
                    "status": "rep_progress",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": next_rep,
                        "max_rep": extended_max,
                        "message": (
                            f"Harika kontrol! {current_weight:g} kg koru, "
                            f"yeni hedef: {next_rep}-{extended_max} tekrar deniyoruz."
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

        # 6) Şablon aralığının içindeyse (ör. 8-10'da 8 veya 9 tekrar)
        elif min_rep <= actual_reps < max_rep:
            if total_capacity >= extended_max:
                return {
                    "status": "rep_progress",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": max_rep,
                        "max_rep": extended_max,
                        "message": (
                            f"Çok rahat görünüyor! {current_weight:g} kg koru, "
                            f"yeni hedef: {max_rep}-{extended_max} tekrar deniyoruz."
                        )
                    }
                }
            elif total_capacity > max_rep:
                return {
                    "status": "rep_progress",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": max_rep,
                        "max_rep": max_rep,
                        "message": (
                            f"Çok rahat görünüyor! {current_weight:g} kg koru, "
                            f"doğrudan {max_rep} tekrarı zorlayalım."
                        )
                    }
                }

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

        # 7) Minimum tekrarın altındaysa (Alt Sınır Kilidi + Epley Deload)
        else:
            if total_capacity >= max_rep:
                return {
                    "status": "maintain",
                    "primary_plan": {
                        "weight": current_weight,
                        "min_rep": min_rep,
                        "max_rep": max_rep,
                        "message": (
                            f"Cebinde fazlasıyla tekrar varmış! {current_weight:g} kg koru, "
                            f"önce {min_rep}-{max_rep} aralığına ulaşalım."
                        )
                    }
                }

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
                step=step, is_overload=False, is_isolation=True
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
                current_weight, deload_weight, min_rep, max_rep, actual_reps, rir,
                mode="deload", is_isolation=True, step=step
            )
            if alt:
                result["alternative_plan"] = alt
            return result

    # =========================================================================
    # B. BİLEŞİK (COMPOUND) EGZERSİZLER (Bench Press, Squat, Row vb.)
    # =========================================================================
    step = 5.0 if is_lower_body else 2.5
    super_step = 10.0 if is_lower_body else 5.0

    # 1) Epley Overload: Alt sınır geçildiyse ve kapasite > max_rep + 4
    if actual_reps >= min_rep and total_capacity > max_rep + 4:
        new_weight = estimate_target_weight(
            current_weight, actual_reps, rir, min_rep,
            step=super_step, is_overload=True, is_isolation=False, round_unit=step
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
            current_weight, new_weight, min_rep, max_rep, actual_reps, rir,
            mode="super_progress", is_isolation=False, step=step
        )
        if alt:
            result["alternative_plan"] = alt
        return result

    # 2) Klasik Süper Artış (Epley yok):
    #    Alt sınır geçildiyse ve max_rep + 3 <= kapasite <= max_rep + 4
    #    (Üst vücut: +5 kg, Bacak: +10 kg — yuvarlama yok)
    elif actual_reps >= min_rep and total_capacity >= max_rep + 3:
        new_weight = round(current_weight + super_step, 2)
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
            current_weight, new_weight, min_rep, max_rep, actual_reps, rir,
            mode="super_progress", is_isolation=False, step=step
        )
        if alt:
            result["alternative_plan"] = alt
        return result

    # 3) Klasik Normal Artış (Epley yok):
    #    - Üst sınıra ulaşıp tükenmeden bitirdiyse (veya üst sınırı aştıysa: ör. 9r RIR 0)
    #    - VEYA alt sınırı geçip kapasitesi max_rep + 2 ise (ör. 5-6'da 5r RIR 3)
    #    (Üst vücut: +2.5 kg, Bacak: +5 kg — yuvarlama yok)
    elif (actual_reps >= max_rep and total_capacity > max_rep) or (
        actual_reps >= min_rep and total_capacity >= max_rep + 2
    ):
        new_weight = round(current_weight + step, 2)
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
            current_weight, new_weight, min_rep, max_rep, actual_reps, rir,
            mode="progress", is_isolation=False, step=step
        )
        if alt:
            result["alternative_plan"] = alt
        return result

    # 4) Üst sınıra RIR 0 ile ulaşıldıysa -> +1 tekrar yaparsa ağırlık artışı
    elif actual_reps >= max_rep and rir == 0:
        next_rep = max_rep + 1
        return {
            "status": "rep_progress",
            "primary_plan": {
                "weight": current_weight,
                "min_rep": next_rep,
                "max_rep": next_rep,
                "message": (
                    f"Üst sınıra ulaştın! {current_weight:g} kg koru; "
                    f"{next_rep} tekrar yaparsan ağırlığı artıracağız."
                )
            }
        }

    # 5) Aralık içinde (min_rep <= actual_reps < max_rep)
    elif min_rep <= actual_reps < max_rep:
        if total_capacity > max_rep:
            return {
                "status": "rep_progress",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": max_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Çok rahat görünüyor! Ağırlığı koru: {current_weight:g} kg, "
                        f"doğrudan {max_rep} tekrarı zorlayalım."
                    )
                }
            }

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

    # 6) Minimum tekrarın altında (Alt Sınır Kilidi + Epley Deload)
    else:
        if total_capacity >= max_rep:
            return {
                "status": "maintain",
                "primary_plan": {
                    "weight": current_weight,
                    "min_rep": min_rep,
                    "max_rep": max_rep,
                    "message": (
                        f"Cebinde fazlasıyla tekrar varmış! {current_weight:g} kg koru, "
                        f"önce {min_rep}-{max_rep} aralığına ulaşalım."
                    )
                }
            }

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
            current_weight, deload_weight, min_rep, max_rep, actual_reps, rir,
            mode="deload", is_isolation=False, step=step
        )
        if alt:
            result["alternative_plan"] = alt
        return result