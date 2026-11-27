def calculate_next_set(current_weight, min_rep, max_rep, actual_reps, rir, is_lower_body=False):
    step = 5.0 if is_lower_body else 2.5
    super_step = step * 2  # Üst vücut +5 kg, alt vücut +10 kg
    total_capacity = actual_reps + rir

    # 1. Maksimum tekrarı fazladan aştığı zamanki süper ilerleme
    if total_capacity >= max_rep + 3:
        new_weight = current_weight + super_step
        return {
            "status": "super_progress",
            "primary_plan": {
                "weight": new_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": f"Yeni ağırlık: {new_weight:g} kg. Hedef: {min_rep}-{max_rep} tekrar"
            }
        }

    # 2. Normal ilerleme
    elif actual_reps >= max_rep and total_capacity > max_rep:
        new_weight = current_weight + step
        new_min_rep = min_rep + 2
        new_max_rep = max_rep + 2
        return {
            "status": "progress",
            "primary_plan": {
                "weight": new_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": f"Yeni ağırlık: {new_weight:g} kg. Hedef: {min_rep}-{max_rep} tekrar"
            },
            "alternative_plan": {
                "weight": current_weight,
                "min_rep": new_min_rep,
                "max_rep": new_max_rep,
                "message": f"Plaka yoksa: {current_weight:g} kg ile {new_min_rep}-{new_max_rep} tekrar"
            }
        }

    # 3. Üst sınıra ulaşıldı ama RIR 0 (tükeniş) — None boşluğunu kapatan blok
    elif actual_reps >= max_rep and rir == 0:
        return {
            "status": "consolidate",
            "primary_plan": {
                "weight": current_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": f"Üst sınıra tükenerek ulaştın. {current_weight:g} kg koru, haftaya en az 1 RIR bırak."
            }
        }

    # 4. Aralık içinde — ağırlığı koruyup tekrar artır
    elif min_rep <= actual_reps < max_rep:
        target_rep = actual_reps + 1
        return {
            "status": "maintain",
            "primary_plan": {
                "weight": current_weight,
                "min_rep": target_rep,
                "max_rep": max_rep,
                "message": f"Ağırlığı koru: {current_weight:g} kg. Haftaya {target_rep} tekrar deniyoruz."
            }
        }

    # 5. Minimum tekrarın altında — en yakın 2.5 kg katına deload
    else:
        deload_weight = round((current_weight * 0.90) / 2.5) * 2.5
        return {
            "status": "deload",
            "primary_plan": {
                "weight": deload_weight,
                "min_rep": min_rep,
                "max_rep": max_rep,
                "message": f"Min tekrara ulaşılamadı. Ağırlık düşür: {deload_weight:g} kg"
            }
        }