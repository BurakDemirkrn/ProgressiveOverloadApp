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

    # Overload'da min_rep + 2 RIR payı, deload'da aşırı düşüşü önlemek için min_rep + 1 RIR payı
    target_effective_reps = (min_rep + 2) if is_overload else (min_rep + 1)
    raw_weight = e1rm / (1 + target_effective_reps / 30.0)

    if is_overload:
        # Tek seferde aşırı sıçrama koruması (izolede max +%35 veya +5 kg; bileşikte max +%40)
        if is_isolation:
            max_safe = min(current_weight * 1.35, current_weight + 5.0)
        else:
            max_safe = current_weight * 1.40

        capped_weight = min(raw_weight, max_safe)
        target = round(capped_weight / 2.5) * 2.5

        # Overload önerisi hiçbir zaman normal artış adımının (step) altına düşmemeli
        if target < current_weight + step:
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
    rir: int,
    mode: str,
    is_isolation: bool = False
):
    """
    Salonda 1.25 kg plaka, ara dambıl (7.5 / 12.5 kg) veya ara makine kademesi
    bulunmadığında kullanıcının takılmadan devam edebilmesi için alternatif üretir.
    """
    effective_capacity = min(actual_reps + rir, 25)
    base_rep = (max_rep + 2) if is_isolation else max_rep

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

        # 2d) Geriye kalan durumlar (ör. 35 -> 40 kg): Mevcut ağırlıkla kapasiteye uygun tekrar hedefi ver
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

    # 2) Üst sınıra tükenişle ulaşıldıysa (ör. 6-8'de 8 tekrar RIR 0)
    if actual_reps >= max_rep and rir == 0:
        return {
            "status": "consolidate",
            "primary_plan": {
                "weight": 0.0,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": (
                    "Üst sınıra ulaştın ama son tekrarlar çok zorladı. Vücut ağırlığıyla "
                    "daha rahat ve kontrollü çıkarınca tekrar hedefini artırıyoruz."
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
# 5. ANA ALGORİTMA (HİBRİT YAPI — SIFIR TEKNİK JARGON)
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
        extended_min = max_rep
        extended_max = max_rep + 2

        # 1) Aşırı hafif ağırlık kalibrasyonu (Epley)
        if actual_reps >= min_rep and total_capacity >= extended_max + 3:
            new_weight = estimate_target_weight(
                current_weight, actual_reps, rir, min_rep,
                step=step, is_overload=True, is_isolation=True
            )
            is_true_super = new_weight > current_weight + step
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
                mode=status, is_isolation=True
            )
            if alt:
                result["alternative_plan"] = alt
            return result

        # 2) Normal ağırlık artışı:
        #    - Genişletilmiş üst sınırı (ör. 12) rahat geçtiyse (12 RIR 1+ veya 13+ RIR 0)
        #    - VEYA hedef aralığa ulaşıp kapasitesi genişletilmiş sınırın 2+ üstündeyse (ör. 8r RIR 6)
        elif (actual_reps >= extended_max and total_capacity > extended_max) or (
            actual_reps >= min_rep and total_capacity >= extended_max + 2
        ):
            new_weight = current_weight + step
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
                mode="progress", is_isolation=True
            )
            if alt:
                result["alternative_plan"] = alt
            return result

        # 3) Genişletilmiş üst sınıra tükenişle ulaştıysa (ör. 12 tekrar RIR 0)
        elif actual_reps >= extended_max:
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

        # 7) Minimum tekrarın altındaysa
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
                            f"{min_rep}-{max_rep} aralığının üstüne kadar zorlamayı deniyoruz."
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
        is_true_super = new_weight > current_weight + step
        status = "super_progress" if is_true_super else "progress"
        message = (
            f"Çok rahat geldi! Yeni ağırlık: {new_weight:g} kg, "
            f"{min_rep}-{max_rep} tekrar deniyoruz."
            if is_true_super else
            f"Yeni ağırlık: {new_weight:g} kg. "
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
            mode=status, is_isolation=False
        )
        if alt:
            result["alternative_plan"] = alt
        return result

    # 2) Normal ilerleme:
    #    - Üst sınıra ulaşıp tükenmeden bitirdiyse (veya üst sınırı aştıysa)
    #    - VEYA min_rep'i geçip kapasitesi üst sınırın 2+ üstündeyse (ör. 5-6'da 5r RIR 3)
    elif (actual_reps >= max_rep and total_capacity > max_rep) or (
        actual_reps >= min_rep and total_capacity >= max_rep + 2
    ):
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
            current_weight, new_weight, min_rep, max_rep, actual_reps, rir,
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

    # 5) Minimum tekrarın altında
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
                        f"{min_rep}-{max_rep} aralığının üstüne kadar zorlamayı deniyoruz."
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
            mode="deload", is_isolation=False
        )
        if alt:
            result["alternative_plan"] = alt
        return result