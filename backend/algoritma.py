import math
from typing import Optional

# =============================================================================
# 1. İZOLE EGZERSİZ TESPİTİ (İngilizce + Türkçe)
# =============================================================================
ISOLATION_KEYWORDS = [
    # İngilizce
    "curl", "lateral", "raise", "rear delt", "fly", "pec deck",
    "pushdown", "extension", "kickback", "skull", "calf",
    "face pull", "shrug", "pullover", "crossover", "preacher",
    "hammer", "concentration", "adductor", "abductor", "butterfly",
    # Türkçe
    "açış", "acis", "yana", "ön kol", "on kol", "arka kol",
    "arka omuz", "yan omuz", "ön omuz", "on omuz", "kelebek",
    "biceps", "triceps", "kalf", "bilek", "ense",
]


def is_isolation_exercise(exercise_name: str) -> bool:
    """Egzersiz adına bakarak hareketin izole olup olmadığını döndürür."""
    name = (exercise_name or "").lower()
    return any(keyword in name for keyword in ISOLATION_KEYWORDS)


# =============================================================================
# 2. YARDIMCI FONKSİYONLAR (EPLEY, ALTERNATİF PLAN VE ORTAK YANIT)
# =============================================================================
def _round_to_unit(weight: float, unit: float = 2.5) -> float:
    """Ağırlığı belirtilen basamağın (2.5 veya 5.0 kg) en yakın katına yuvarlar."""
    return round(weight / unit) * unit


def calculate_epley_weight(
    current_weight: float,
    actual_reps: int,
    rir: int,
    min_rep: int,
    min_jump: float = 2.5,
    is_overload: bool = False,
    is_isolation: bool = False,
    round_unit: float = 2.5,
) -> float:
    """
    Aşırı hafif (overload) veya aşırı ağır (deload) durumlarda Epley e1RM
    formülüyle yeni ağırlığı hesaplar ve doğrudan 2.5 / 5.0 kg katına yuvarlar.
    """
    effective_reps = max(1, min(actual_reps + rir, 25))
    e1rm = current_weight if effective_reps == 1 else current_weight * (1 + effective_reps / 30.0)

    target_reps = (min_rep + 2) if is_overload else (min_rep + 1)
    raw_weight = e1rm / (1 + target_reps / 30.0)

    if is_overload:
        # Tek seferde aşırı sıçrama koruması (izole max +%35 veya +5 kg, bileşik max +%40)
        max_safe = (
            min(current_weight * 1.35, current_weight + 5.0)
            if is_isolation
            else current_weight * 1.40
        )
        max_safe = max(max_safe, current_weight + min_jump)
        target = _round_to_unit(min(raw_weight, max_safe), round_unit)

        # Epley sonucu en az standart/süper artış adımı kadar olmalı
        min_allowed = math.ceil((current_weight + min_jump) / round_unit) * round_unit
        return round(max(target, min_allowed), 2)

    # Deload: Mevcut ağırlıktan mutlaka küçük ve en az 2.5 kg olan 2.5 katı
    target = _round_to_unit(raw_weight, 2.5)
    if target >= current_weight:
        below = math.floor((current_weight - 0.001) / 2.5) * 2.5
        target = below if below < current_weight else current_weight - 2.5
    return round(max(2.5, target), 2)


def build_alternative_plan(
    current_weight: float,
    target_weight: float,
    min_rep: int,
    max_rep: int,
    actual_reps: int,
    is_lower_body: bool,
    is_isolation: bool,
) -> Optional[dict]:
    """
    Yalnızca yeni ağırlık küsuratlı (.5 gibi ondalıklı) olduğunda alternatif üretir.
    Bileşik bacak hareketlerinde ve Epley durumlarında alternatif sunulmaz.
    """
    if not is_isolation and is_lower_body:
        return None

    if float(target_weight).is_integer():
        return None

    # Tekrar aralığını +2 artır; yaptığı tekrardan geri düşmemesi için koruma uygula
    alt_min = max(min_rep + 2, actual_reps + 1)
    alt_max = max(max_rep + 2, alt_min + 1)
    return {
        "weight": current_weight,
        "min_rep": alt_min,
        "max_rep": alt_max,
        "message": (
            f"{target_weight:g} kg imkânı yoksa: {current_weight:g} kg ile "
            f"{alt_min}-{alt_max} tekrar deniyoruz."
        ),
    }


def _make_response(
    status: str,
    weight: float,
    min_rep: int,
    max_rep: int,
    message: str,
    alternative_plan: Optional[dict] = None,
) -> dict:
    """Tüm karar dalları için tek tip API çıktısı üretir."""
    result = {
        "status": status,
        "primary_plan": {
            "weight": round(float(weight), 2),
            "min_rep": min_rep,
            "max_rep": max_rep,
            "message": message,
        },
    }
    if alternative_plan:
        result["alternative_plan"] = alternative_plan
    return result


# =============================================================================
# 3. VÜCUT AĞIRLIĞI (0 KG) AKIŞI
# =============================================================================
def _calculate_bodyweight_next_set(
    min_rep: int,
    max_rep: int,
    actual_reps: int,
    rir: int,
    is_isolation: bool = False,
) -> dict:
    """
    Vücut ağırlığı (0 kg) hareketlerinde ana ilerlemeyi tekrar artışı üzerinden
    kurar; üst sınır rahat aşıldığında ağırlık eklemeyi alternatif sunar.
    """
    capacity = actual_reps + rir

    if actual_reps < min_rep:
        msg = (
            f"Kapasiten yetiyor! Vücut ağırlığıyla önce {min_rep}-{max_rep} tekrar aralığına ulaşalım."
            if capacity >= min_rep
            else f"Vücut ağırlığıyla formu koruyarak {min_rep}-{max_rep} tekrar aralığına yaklaşalım."
        )
        return _make_response("maintain", 0.0, min_rep, max_rep, msg)

    if capacity > max_rep:
        next_min = max(max_rep + 1, actual_reps + 1)
        next_max = next_min + 2
        alt_weight = 5.0 if (not is_isolation and capacity >= max_rep + 4) else 2.5
        alt_plan = {
            "weight": alt_weight,
            "min_rep": min_rep,
            "max_rep": max_rep,
            "message": (
                f"Ağırlık ekleme imkânın varsa: +{alt_weight:g} kg ekleyerek "
                f"{min_rep}-{max_rep} tekrar deniyoruz."
            ),
        }
        return _make_response(
            "rep_progress",
            0.0,
            next_min,
            next_max,
            f"Vücut ağırlığı rahat geldi! Yeni hedef: {next_min}-{next_max} tekrar.",
            alternative_plan=alt_plan,
        )

    next_rep = actual_reps + 1
    return _make_response(
        "rep_progress",
        0.0,
        next_rep,
        max(next_rep, max_rep),
        f"Vücut ağırlığıyla devam! Haftaya hedef: {next_rep} tekrar.",
    )


# =============================================================================
# 4. ANA ALGORİTMA
# =============================================================================
def calculate_next_set(
    current_weight: float,
    min_rep: int,
    max_rep: int,
    actual_reps: int,
    rir: int,
    is_lower_body: bool = False,
    is_isolation: bool = False,
) -> dict:
    """
    Tamamlanan sete göre bir sonraki antrenman için ağırlık ve tekrar planını hesaplar.
    Not: Bacak izole hareketlerinde (is_lower_body=True ve is_isolation=True) izole kuralı çalışır.
    """
    if current_weight == 0:
        return _calculate_bodyweight_next_set(
            min_rep, max_rep, actual_reps, rir, is_isolation=is_isolation
        )

    capacity = actual_reps + rir

    # -------------------------------------------------------------------------
    # 1 & 2) ALT SINIR ALTI (actual_reps < min_rep)
    # -------------------------------------------------------------------------
    if actual_reps < min_rep:
        # 1) RIR dahil min_rep'e ulaşamadı -> Epley Deload (alternatif yok)
        if capacity < min_rep:
            if current_weight <= 2.5:
                return _make_response(
                    "maintain",
                    current_weight,
                    min_rep,
                    max_rep,
                    f"Ağırlık en düşük seviyede. {current_weight:g} kg ile formu koruyarak tekrar artıralım.",
                )

            deload_weight = calculate_epley_weight(
                current_weight, actual_reps, rir, min_rep,
                is_overload=False, is_isolation=is_isolation,
            )
            return _make_response(
                "deload",
                deload_weight,
                min_rep,
                max_rep,
                f"Ağırlık fazla geldi. {deload_weight:g} kg ile {min_rep}-{max_rep} tekrar deniyoruz.",
            )

        # 2) Kapasitesi min_rep veya üstü -> Alt sınır kilidi (önce aralığa ulaş)
        return _make_response(
            "maintain",
            current_weight,
            min_rep,
            max_rep,
            f"Kapasiten yetiyor! {current_weight:g} kg koru, önce {min_rep}-{max_rep} tekrar aralığına ulaşalım.",
        )

    # -------------------------------------------------------------------------
    # 3) TEKRAR ARTIŞI (kapasite <= max_rep; actual_reps == max_rep, rir == 0 dahil)
    # -------------------------------------------------------------------------
    diff = capacity - max_rep

    if diff <= 0:
        next_rep = actual_reps + 1
        msg = (
            f"Üst sınıra ulaştın! {current_weight:g} kg koru, haftaya {next_rep} tekrar hedefleyelim."
            if actual_reps == max_rep
            else f"Ağırlığı koru ({current_weight:g} kg). Haftaya {next_rep} tekrar hedefleyelim."
        )
        return _make_response("rep_progress", current_weight, next_rep, max(next_rep, max_rep), msg)

    # -------------------------------------------------------------------------
    # 4) NORMAL ARTIŞ (kapasite, max_rep'ten 1 veya 2 fazla)
    # -------------------------------------------------------------------------
    if diff in (1, 2):
        if is_isolation:
            new_min = min_rep + 1
            new_max = max_rep + 1

            # Koruma: Kullanıcı zaten yeni üst sınıra ulaştıysa geriletme, +1 tekrar hedefle
            if actual_reps >= new_max:
                next_rep = actual_reps + 1
                return _make_response(
                    "rep_progress",
                    current_weight,
                    next_rep,
                    next_rep,
                    f"Harika gidiyorsun! {current_weight:g} kg koru, haftaya {next_rep} tekrar hedefleyelim.",
                )

            return _make_response(
                "rep_progress",
                current_weight,
                new_min,
                new_max,
                f"Güzel ilerleme! {current_weight:g} kg koru, yeni hedef: {new_min}-{new_max} tekrar.",
            )

        step = 5.0 if is_lower_body else 2.5
        new_weight = round(current_weight + step, 2)
        alt = build_alternative_plan(
            current_weight, new_weight, min_rep, max_rep, actual_reps, is_lower_body, is_isolation=False
        )
        return _make_response(
            "progress",
            new_weight,
            min_rep,
            max_rep,
            f"Artış zamanı! Yeni ağırlık: {new_weight:g} kg, {min_rep}-{max_rep} tekrar deniyoruz.",
            alternative_plan=alt,
        )

    # -------------------------------------------------------------------------
    # 5) SÜPER ARTIŞ (kapasite, max_rep'ten 3 veya 4 fazla)
    # -------------------------------------------------------------------------
    if diff in (3, 4):
        if is_isolation:
            new_weight = round(current_weight + 2.5, 2)
            alt = build_alternative_plan(
                current_weight, new_weight, min_rep, max_rep, actual_reps, is_lower_body, is_isolation=True
            )
            return _make_response(
                "progress",
                new_weight,
                min_rep,
                max_rep,
                f"Artış zamanı! Yeni ağırlık: {new_weight:g} kg, {min_rep}-{max_rep} tekrar deniyoruz.",
                alternative_plan=alt,
            )

        step = 10.0 if is_lower_body else 5.0
        new_weight = round(current_weight + step, 2)
        alt = build_alternative_plan(
            current_weight, new_weight, min_rep, max_rep, actual_reps, is_lower_body, is_isolation=False
        )
        return _make_response(
            "super_progress",
            new_weight,
            min_rep,
            max_rep,
            f"Çok rahat geldi! Yeni ağırlık: {new_weight:g} kg, {min_rep}-{max_rep} tekrar deniyoruz.",
            alternative_plan=alt,
        )

    # -------------------------------------------------------------------------
    # 6) ÇOK DÜŞÜK KİLO — EPLEY OVERLOAD (kapasite >= max_rep + 5, alternatif yok)
    # -------------------------------------------------------------------------
    min_jump = 2.5 if is_isolation else (10.0 if is_lower_body else 5.0)
    round_unit = 5.0 if (not is_isolation and is_lower_body) else 2.5
    new_weight = calculate_epley_weight(
        current_weight, actual_reps, rir, min_rep,
        min_jump=min_jump, is_overload=True, is_isolation=is_isolation,
        round_unit=round_unit,
    )
    is_true_super = (not is_isolation) or (round(new_weight - current_weight, 2) >= 5.0)
    status = "super_progress" if is_true_super else "progress"
    msg = (
        f"Bu ağırlık çok hafif geldi! Yeni ağırlık: {new_weight:g} kg, {min_rep}-{max_rep} tekrar deniyoruz."
        if is_true_super
        else f"Artış zamanı! Yeni ağırlık: {new_weight:g} kg, {min_rep}-{max_rep} tekrar deniyoruz."
    )
    return _make_response(status, new_weight, min_rep, max_rep, msg)