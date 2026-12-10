import type { Language } from './i18n';
import type { NextSetPlan, OverloadPlanStatus } from '../services/api';

export type ProgressTone = 'danger' | 'success' | 'accent';

const MAIN_CATEGORY_TR: Record<string, string> = {
  'Push Workouts': 'İtiş (Push)',
  'Pull Workouts': 'Çekiş (Pull)',
  'Leg Workouts': 'Bacak',
  'Arm Workouts': 'Kol',
  'Core Workouts': 'Karın & Core',
};

const SUB_CATEGORY_TR: Record<string, string> = {
  Chest: 'Göğüs',
  Shoulder: 'Omuz',
  Triceps: 'Triceps (Arka Kol)',
  Lats: 'Sırt (Kanat)',
  Rhomboids: 'Üst Sırt',
  Biceps: 'Biceps (Ön Kol)',
  Quadriceps: 'Ön Bacak (Quad)',
  Hamstrings: 'Arka Bacak (Hamstring)',
  Calves: 'Kalf',
  Forearm: 'Bilek & Ön Kol',
  Abdominals: 'Karın',
  'Lower Back': 'Bel (Alt Sırt)',
};

// Fix minor typos in catalog English names when displayed in EN
const EXERCISE_EN_OVERRIDES: Record<string, string> = {
  'Pec Deck Real Delt Extensions': 'Pec Deck Rear Delt Extensions',
  'Reverse-Grip Lat Pullown': 'Reverse-Grip Lat Pulldown',
};

// Modern Turkish gym & fitness naming for all 268 catalog exercises
const EXERCISE_TR: Record<string, string> = {
  'Ab Cycle': 'Bisiklet Mekik',
  'Alternating Dumbbell Bench Press': 'Sıralı Dumbbell Bench Press',
  'Alternating Dumbbell Curl': 'Sıralı Dumbbell Biceps Curl',
  'Alternating Hammer Curl': 'Sıralı Hammer Curl',
  'Alternating Heel Touch': 'Sıralı Topuk Dokunuşu',
  'Alternating Leg Extension': 'Sıralı Leg Extension',
  'Alternating Superman': 'Sıralı Superman',
  'Arnold Dumbbell Press': 'Arnold Omuz Press',
  'Assisted Dips': 'Destekli Dips',
  'Assisted Pull-Up': 'Destekli Barfiks',
  'Back Raise': 'Bel Kaldırma (Back Extension)',
  'Barbell Bench Press': 'Barbell Bench Press',
  'Barbell Calf Raise': 'Barbell Kalf Kaldırma',
  'Barbell Curl': 'Barbell Biceps Curl',
  'Barbell Diagonal Lunge': 'Barbell Çapraz Lunge',
  'Barbell Front Raise': 'Barbell Ön Omuz Kaldırma',
  'Barbell Hack Squat': 'Barbell Hack Squat',
  'Barbell Lunge': 'Barbell Lunge',
  'Barbell Reverse Lunge': 'Barbell Geriye Lunge',
  'Barbell Shoulder Press': 'Barbell Omuz Press',
  'Barbell Side Lunge': 'Barbell Yana Lunge',
  'Barbell Split Squat': 'Barbell Split Squat',
  'Barbell Squat': 'Barbell Squat',
  'Barbell Step-Up': 'Barbell Step-Up',
  'Barbell Walking Lunge': 'Barbell Yürüyerek Lunge',
  'Bench Dips': 'Bench Dips',
  'Bent Knee Sit-Up': 'Diz Bükülü Mekik',
  'Bent-Knee Crunch': 'Diz Bükülü Crunch',
  'Bent-Knee Medicine Ball Hip Rotation': 'Sağlık Topu Kalça Rotasyonu',
  'Bent-Knee Single-Leg Hip Lift': 'Tek Bacak Glute Bridge',
  'Bent-Over Alternating Dumbbell Row': 'Eğilerek Sıralı Dumbbell Row',
  'Bent-Over Barbell Row': 'Eğilerek Barbell Row',
  'Bent-Over Cable Rear Delt Raise': 'Eğilerek Cable Arka Omuz Açış',
  'Bent-Over Dumbbell Rear Delt Raise': 'Eğilerek Dumbbell Arka Omuz Açış',
  'Bent-Over Dumbbell Row': 'Eğilerek Dumbbell Row',
  'Bent-Over Hammer Dumbbell Row': 'Eğilerek Nötr Tutuş Dumbbell Row',
  'Bent-Over Long Barbell Row': 'T-Bar Row (Uzun Bar)',
  'Bent-Over Reverse-Grip Barbell Row': 'Ters Tutuş Barbell Row',
  'Bent-Over Single-Arm Long Barbell Row': 'Tek Kol T-Bar Row',
  'Bicep Curl': 'Biceps Curl',
  'Bottom/Top/Full Curls': '21s Biceps Curl',
  'Cable Chop': 'Cable Gövde Döndürme (Woodchop)',
  'Cable Crossover': 'Cable Crossover',
  'Cable Curl': 'Cable Biceps Curl',
  'Cable External Rotation': 'Cable Dış Omuz Rotasyonu',
  'Cable Fly': 'Cable Göğüs Açış (Fly)',
  'Cable Front Raise': 'Cable Ön Omuz Kaldırma',
  'Cable Lateral Raise': 'Cable Yana Açış (Lateral Raise)',
  'Calf Press': 'Makine Kalf Press',
  'Calf Raise - Seated': 'Oturarak Kalf Kaldırma',
  'Calf Raise - Standing': 'Ayakta Kalf Kaldırma',
  'Chest Press': 'Makine Göğüs Press',
  'Close-Grip Bench Press': 'Dar Tutuş Bench Press',
  'Close-Grip Lat Pulldown': 'Dar Tutuş Lat Pulldown',
  'Concentration Dumbbell Curl': 'Konsantrasyon Dumbbell Curl',
  'Cross Body Hammer Curl': 'Çapraz Hammer Curl',
  'Cross Crunch': 'Çapraz Crunch',
  'Cross Crunch w/ Medicine Ball': 'Sağlık Topu ile Çapraz Crunch',
  Crunch: 'Crunch (Mekik)',
  Deadlift: 'Deadlift',
  'Decline Cross Sit-Up': 'Alt Eğimli Çapraz Mekik',
  'Decline Crunch': 'Alt Eğimli Crunch',
  'Decline Dumbbell Bench Press': 'Alt Göğüs Dumbbell Press',
  'Decline Dumbbell Fly': 'Alt Göğüs Dumbbell Fly',
  'Decline Dumbbell Triceps Extension': 'Alt Eğimli Dumbbell Triceps Extension',
  'Decline EZ-Bar Tricep Extension': 'Alt Eğimli Z-Bar Triceps Extension',
  'Decline Single Dumbbell Triceps Extension': 'Alt Eğimli Tek Dumbbell Triceps Extension',
  'Decline Single-Arm Dumbbell Triceps Extension': 'Alt Eğimli Tek Kol Dumbbell Triceps',
  'Decline Sit-Up': 'Alt Eğimli Mekik',
  'Decline Sit-Up w/ Twist': 'Alt Eğimli Dönüşlü Mekik',
  'Decline Smith Machine Bench Press': 'Alt Göğüs Smith Machine Press',
  'Diagonal Lunge': 'Çapraz Lunge',
  'Diamond Push-Up': 'Elmas (Dar) Şınav',
  Dips: 'Paralel Bar Dips',
  'Dumbbell Alternating Shoulder Press': 'Sıralı Dumbbell Omuz Press',
  'Dumbbell Bench Press': 'Dumbbell Bench Press',
  'Dumbbell Calf Raise': 'Dumbbell Kalf Kaldırma',
  'Dumbbell Curl': 'Dumbbell Biceps Curl',
  'Dumbbell Diagonal Lunge': 'Dumbbell Çapraz Lunge',
  'Dumbbell Fly': 'Dumbbell Göğüs Açış (Fly)',
  'Dumbbell Front Raise': 'Dumbbell Ön Omuz Kaldırma',
  'Dumbbell Kickback': 'Dumbbell Triceps Kickback',
  'Dumbbell Lateral Raise': 'Dumbbell Yana Açış (Lateral Raise)',
  'Dumbbell Lunge': 'Dumbbell Lunge',
  'Dumbbell Push-Up': 'Dumbbell Üstünde Şınav',
  'Dumbbell Reverse Lunge': 'Dumbbell Geriye Lunge',
  'Dumbbell Shoulder Press': 'Dumbbell Omuz Press',
  'Dumbbell Side Lunge': 'Dumbbell Yana Lunge',
  'Dumbbell Split Squat': 'Dumbbell Split Squat',
  'Dumbbell Squat': 'Dumbbell Squat',
  'Dumbbell Step-Up': 'Dumbbell Step-Up',
  'Dumbbell Twisting Shoulder Press': 'Dönüşlü Dumbbell Omuz Press',
  'Dumbbell Walking Lunge': 'Dumbbell Yürüyerek Lunge',
  'Elevated Hip Lift': 'Yüksekte Glute Bridge',
  'Elevated Push-Up': 'Eğimli (Yüksek) Şınav',
  'Elevated Single-Leg Hip Lift': 'Yüksekte Tek Bacak Glute Bridge',
  'EZ-Bar Curl': 'Z-Bar Biceps Curl',
  'Flat Bench Press': 'Düz Bench Press',
  'Forward Lean Dips': 'Göğüs Odaklı Dips',
  'Forward Lunge': 'Öne Lunge',
  'Front Plank (from knees)': 'Plank (Diz Üstünde)',
  'Front Plank (from toes)': 'Plank',
  'Front Plank (tripod - 1 arm and 2 legs or 2 legs and 1 arm)': 'Üç Nokta Plank',
  'Front Plate Raise': 'Plaka Ön Omuz Kaldırma',
  'Full Reverse Crunch': 'Tam Ters Crunch',
  'Hammer Curl': 'Hammer Curl',
  'Heel Touch': 'Topuk Dokunuşu',
  'High Cable Crossover': 'Üst Cable Crossover',
  'Hip Lift': 'Kalça Köprüsü (Glute Bridge)',
  'Incline Alternating Dumbbell Bench Press': 'Üst Göğüs Sıralı Dumbbell Press',
  'Incline Alternating Dumbbell Curl': 'Incline Sıralı Dumbbell Curl',
  'Incline Alternating Hammer Curl': 'Incline Sıralı Hammer Curl',
  'Incline Barbell Bench Press': 'Üst Göğüs Barbell Press',
  'Incline Bench Press': 'Üst Göğüs Bench Press',
  'Incline Cable Fly': 'Üst Göğüs Cable Fly',
  'Incline Dumbbell Bench Press': 'Üst Göğüs Dumbbell Press',
  'Incline Dumbbell Curl': 'Incline Dumbbell Curl',
  'Incline Dumbbell Fly': 'Üst Göğüs Dumbbell Fly',
  'Incline EZ-Bar Tricep Extension': 'Incline Z-Bar Triceps Extension',
  'Incline Hammer Curl': 'Incline Hammer Curl',
  'Incline Hammer Dumbbell Bench Press': 'Üst Göğüs Nötr Tutuş Dumbbell Press',
  'Incline Hip Thrust': 'Incline Hip Thrust',
  'Incline Reverse Crunch': 'Incline Ters Crunch',
  'Incline Single-Arm Dumbbell Bench Press': 'Üst Göğüs Tek Kol Dumbbell Press',
  'Incline Smith Machine Bench Press': 'Üst Göğüs Smith Machine Press',
  'Incline Twisting Dumbbell Bench Press': 'Üst Göğüs Dönüşlü Dumbbell Press',
  'Incline Twisting Dumbbell Fly': 'Üst Göğüs Dönüşlü Dumbbell Fly',
  'Inverted Pull-Up': 'Inverted Row (Yatay Barfiks)',
  'Kneeling Ab Rollout': 'Karın Tekerleği (Ab Rollout)',
  'Kneeling Cable Curl': 'Diz Üstünde Cable Curl',
  'Kneeling Cable Triceps Extension': 'Diz Üstünde Cable Triceps Extension',
  'Kneeling Push-Up': 'Diz Üstünde Şınav',
  'Kneeling Single-Arm Cable Rear Delt Raise': 'Diz Üstünde Tek Kol Cable Arka Omuz',
  'Lat Pulldown': 'Lat Pulldown',
  'Lateral Barbell Squat': 'Yana Barbell Squat',
  'Lateral Barbell Step-Up': 'Yana Barbell Step-Up',
  'Lateral Squat': 'Yana Squat',
  'Lateral Step-Up': 'Yana Step-Up',
  'Leaning Overhead Tricep Extension': 'Eğik Overhead Triceps Extension',
  'Leg Curl': 'Leg Curl (Arka Bacak)',
  'Leg Extension': 'Leg Extension (Ön Bacak)',
  'Leg Press': 'Leg Press',
  'Low Cable Crossover': 'Alt Cable Crossover',
  'Low Cable Triceps Extension': 'Alt Cable Triceps Extension',
  Lunge: 'Lunge',
  'Lying Alternating Leg Curl': 'Yatarak Sıralı Leg Curl',
  'Lying Cable Curl': 'Yatarak Cable Curl',
  'Lying Cable Triceps Extension': 'Yatarak Cable Triceps Extension',
  'Lying Double Biceps Cable Curl': 'Yatarak Çift Kol Cable Curl',
  'Lying Dumbbell External Rotation': 'Yatarak Dumbbell Dış Omuz Rotasyonu',
  'Lying Dumbbell Rear Delt Raise': 'Yatarak Dumbbell Arka Omuz Açış',
  'Lying EZ-Bar Triceps Extension': 'Skull Crusher (Z-Bar)',
  'Lying High Cable Curl': 'Yatarak Üst Cable Curl',
  'Lying Hip Thrust': 'Yatarak Hip Thrust',
  'Lying Leg Curl': 'Yatarak Leg Curl',
  'Lying Machine Squat': 'Yatarak Makine Squat',
  'Lying Overhead EZ-Bar Tricep Extension': 'Yatarak Overhead Z-Bar Triceps',
  'Lying Reverse EZ-Bar Triceps Extension': 'Yatarak Ters Tutuş Z-Bar Triceps',
  'Lying Single Dumbbell Triceps Extension': 'Yatarak Tek Dumbbell Triceps Extension',
  'Lying Single-Arm Dumbbell Rear Delt Raise': 'Yatarak Tek Kol Dumbbell Arka Omuz',
  'Lying Single-Arm Dumbbell Triceps Extension': 'Yatarak Tek Kol Dumbbell Triceps',
  'Lying Single-Leg Curl': 'Yatarak Tek Bacak Leg Curl',
  'Lying Tricep Extensions': 'Yatarak Triceps Extension',
  'Machine Bench Press': 'Makine Bench Press',
  'Machine Curl': 'Makine Biceps Curl',
  'Machine Dips': 'Makine Dips',
  'Machine Hack Squat': 'Makine Hack Squat',
  'Machine Row': 'Makine Sırt Row',
  'Machine Shoulder Press': 'Makine Omuz Press',
  'Machine Vertical Bench Press': 'Dikey Makine Göğüs Press',
  'Medicine Ball Crossover Push-Up': 'Sağlık Topu Geçişli Şınav',
  'Medicine Ball V-Up': 'Sağlık Topu V-Mekik',
  'One Arm Dumbbell Row': 'Tek Kol Dumbbell Row',
  'Overhead Double Biceps Cable Curl': 'Overhead Çift Kol Cable Curl',
  'Overhead Dumbbell Triceps Extension': 'Overhead Dumbbell Triceps Extension',
  'Overhead EZ-Bar Triceps Extension': 'Overhead Z-Bar Triceps Extension',
  'Overhead Rope Cable Curl': 'Overhead Halat Cable Curl',
  'Overhead Rope Cable Tricep Extension': 'Overhead Halat Triceps Extension',
  'Overhead Single Dumbbell Tricep Extension': 'Overhead Tek Dumbbell Triceps',
  'Overhead Single-Arm Cable Tricep Extension': 'Overhead Tek Kol Cable Triceps',
  'Overhead Single-Arm Dumbbell Tricep Extension': 'Overhead Tek Kol Dumbbell Triceps',
  'Pec Deck': 'Pec Deck (Butterfly)',
  'Pec Deck Fly': 'Pec Deck Göğüs Açış',
  'Pec Deck Real Delt Extensions': 'Pec Deck Arka Omuz (Reverse Fly)',
  'Preacher Barbell Curl': 'Preacher Barbell Curl',
  'Preacher Cable Curl': 'Preacher Cable Curl',
  'Preacher Dumbbell Curl': 'Preacher Dumbbell Curl',
  'Preacher EZ-Bar Curl': 'Preacher Z-Bar Curl',
  'Preacher Hammer Dumbbell Curl': 'Preacher Hammer Curl',
  'Preacher Single-Arm Dumbbell Curl': 'Tek Kol Preacher Dumbbell Curl',
  'Pull-Up': 'Barfiks',
  'Push-Up': 'Şınav',
  'Quadruped Alternating Superman': 'Bird-Dog (Çapraz Kol-Bacak)',
  'Reverse Cable Chop': 'Ters Cable Woodchop',
  'Reverse Crunch': 'Ters Crunch',
  'Reverse Curl': 'Ters Tutuş Curl (Ön Kol)',
  'Reverse Incline Dumbbell Rear Delt Raise': 'Sehpada Yüzüstü Arka Omuz Açış',
  'Reverse Incline Dumbbell Row': 'Sehpada Yüzüstü Dumbbell Row',
  'Reverse Lunge': 'Geriye Lunge',
  'Reverse Medicine Ball Crunch': 'Sağlık Topu Ters Crunch',
  'Reverse Tricep Pushdown': 'Ters Tutuş Triceps Pushdown',
  'Reverse-Grip Lat Pullown': 'Ters Tutuş Lat Pulldown',
  'Reverse-Grip Pull-Up': 'Ters Tutuş Barfiks (Chin-Up)',
  'Rope Cable Curl': 'Halat Cable Biceps Curl',
  'Rope Cable Row': 'Halat Cable Row',
  'Rope Triceps Pushdown': 'Halat Triceps Pushdown',
  'Seated Alternating Curl': 'Oturarak Sıralı Curl',
  'Seated Alternating Hammer Curl': 'Oturarak Sıralı Hammer Curl',
  'Seated Cable Row': 'Oturarak Cable Row',
  'Seated Calf Raise': 'Oturarak Kalf Kaldırma',
  'Seated Dumbbell Curl': 'Oturarak Dumbbell Curl',
  'Seated Dumbbell Rear Delt Elbow Raise': 'Oturarak Arka Omuz Dirsek Çekiş',
  'Seated Dumbbell Rear Delt Raise': 'Oturarak Dumbbell Arka Omuz Açış',
  'Seated Hammer Curl': 'Oturarak Hammer Curl',
  'Seated Leg Curl': 'Oturarak Leg Curl',
  'Seated Medicine Ball Twist': 'Oturarak Sağlık Topu Twist',
  'Seated Row': 'Oturarak Makine Row',
  'Seated Single-Leg Calf Raise': 'Oturarak Tek Bacak Kalf',
  'Side-Plank (from knees)': 'Yan Plank (Diz Üstünde)',
  'Side-Plank (from toes)': 'Yan Plank',
  'Side-Plank (hip lift)': 'Yan Plank Kalça Kaldırma',
  'Single-Arm Barbell Curl': 'Tek Kol Barbell Curl',
  'Single-Arm Barbell Side Squat': 'Tek Kol Barbell Yana Squat',
  'Single-Arm Cable Curl': 'Tek Kol Cable Curl',
  'Single-Arm Cable Lateral Raise': 'Tek Kol Cable Yana Açış',
  'Single-Arm Cable Row': 'Tek Kol Cable Row',
  'Single-Arm Dumbbell Bench Press': 'Tek Kol Dumbbell Bench Press',
  'Single-Arm Dumbbell Curl w/ Incline Bench': 'Incline Tek Kol Dumbbell Curl',
  'Single-Arm Dumbbell Row': 'Tek Kol Dumbbell Row',
  'Single-Arm Dumbbell Shoulder Press': 'Tek Kol Dumbbell Omuz Press',
  'Single-Arm Dumbbell Side Squat': 'Tek Kol Dumbbell Yana Squat',
  'Single-Arm Lat Pulldown': 'Tek Kol Lat Pulldown',
  'Single-Arm Towel Triceps Pushdown': 'Tek Kol Havlu Triceps Pushdown',
  'Single-Arm Triceps Pushdown': 'Tek Kol Triceps Pushdown',
  'Single-Leg Barbell Squat': 'Tek Bacak Barbell Squat',
  'Single-Leg Box Squat': 'Tek Bacak Kutu Squat',
  'Single-Leg Calf Press': 'Tek Bacak Kalf Press',
  'Single-Leg Dumbbell Box Squat': 'Tek Bacak Dumbbell Kutu Squat',
  'Single-Leg Dumbbell Calf Raise': 'Tek Bacak Dumbbell Kalf',
  'Single-Leg Dumbbell Squat': 'Tek Bacak Dumbbell Squat',
  'Single-Leg Extension': 'Tek Bacak Leg Extension',
  'Single-Leg Hip Lift': 'Tek Bacak Glute Bridge',
  'Single-Leg Squat': 'Tek Bacak Squat (Pistol)',
  'Sit-Up': 'Tam Mekik',
  'Smith Machine Bench Press': 'Smith Machine Bench Press',
  'Smith Machine Calf Raise': 'Smith Machine Kalf Kaldırma',
  'Smith Machine Shoulder Press': 'Smith Machine Omuz Press',
  'Smith Machine Squat': 'Smith Machine Squat',
  'Spider Curl': 'Spider Curl',
  'Split Squat': 'Split Squat',
  'Standing Cable Row': 'Ayakta Cable Row',
  'Standing Single-Arm Cable Row': 'Ayakta Tek Kol Cable Row',
  'Step-Up': 'Step-Up',
  Superman: 'Superman (Bel)',
  'Superman Hold': 'Superman Sabit Tutuş',
  'Towel Triceps Pushdown': 'Havlu Triceps Pushdown',
  'Tricep Extensions': 'Triceps Extension',
  'Tricep Pushdown': 'Triceps Pushdown',
  'Trunk Rotator': 'Makine Gövde Rotasyonu',
  'Twisting Dumbbell Bench Press': 'Dönüşlü Dumbbell Bench Press',
  'V-Bar Pull-Up': 'V-Bar Barfiks',
  'V-Bar Tricep Pushdown': 'V-Bar Triceps Pushdown',
  'V-Up': 'V-Mekik (V-Up)',
  'Walking Lunge': 'Yürüyerek Lunge',
  'Weighted Crunch': 'Ağırlıklı Crunch',
  'Weighted V-Up': 'Ağırlıklı V-Mekik',
  'Wide-Grip Lat Pulldown': 'Geniş Tutuş Lat Pulldown',
  'Wide-Grip Push-Up': 'Geniş Tutuş Şınav',
};

export function localizeMainCategory(name: string, language: Language): string {
  if (language === 'en') {
    return name;
  }
  return MAIN_CATEGORY_TR[name] ?? name;
}

export function localizeSubCategory(name: string, language: Language): string {
  if (language === 'en') {
    return name;
  }
  return SUB_CATEGORY_TR[name] ?? name;
}

export function localizeExerciseName(
  name: string,
  language: Language,
  isCustom = false
): string {
  if (isCustom) {
    return name;
  }
  if (language === 'en') {
    return EXERCISE_EN_OVERRIDES[name] ?? name;
  }
  return EXERCISE_TR[name] ?? name;
}

function formatWeightNum(weight: number): string {
  return Number.isInteger(weight) ? String(weight) : String(Number(weight.toFixed(2)));
}

function translateSingleProgressLineToEn(line: string): string {
  // 1. "Yeni ağırlık: 82.5 kg. Hedef: 8-12 tekrar"
  let match = line.match(
    /^Yeni ağırlık:\s*([0-9.,]+)\s*kg\.\s*Hedef:\s*(\d+)-(\d+)\s*tekrar\.?$/i
  );
  if (match) {
    return `New weight: ${match[1]} kg. Target: ${match[2]}-${match[3]} reps`;
  }

  // 2. "Plaka yoksa: 80 kg ile 10-14 tekrar"
  match = line.match(
    /^Plaka yoksa:\s*([0-9.,]+)\s*kg\s*ile\s*(\d+)-(\d+)\s*tekrar\.?$/i
  );
  if (match) {
    return `No smaller plates? Use ${match[1]} kg for ${match[2]}-${match[3]} reps`;
  }

  // 3. "Üst sınıra tükenerek ulaştın. 80 kg koru, haftaya en az 1 RIR bırak."
  match = line.match(
    /^Üst sınıra tükenerek ulaştın\.\s*([0-9.,]+)\s*kg\s*koru,\s*haftaya en az 1 RIR bırak\.?$/i
  );
  if (match) {
    return `Hit top reps at failure. Keep ${match[1]} kg and leave at least 1 RIR next week.`;
  }

  // 4. "Ağırlığı koru: 80 kg. Haftaya 10 tekrar deniyoruz."
  match = line.match(
    /^Ağırlığı koru:\s*([0-9.,]+)\s*kg\.\s*Haftaya\s*(\d+)\s*tekrar deniyoruz\.?$/i
  );
  if (match) {
    return `Keep weight: ${match[1]} kg. Aim for ${match[2]} reps next week.`;
  }

  // 5. "Min tekrara ulaşılamadı. Ağırlık düşür: 72.5 kg"
  match = line.match(
    /^Min tekrara ulaşılamadı\.\s*Ağırlık düşür:\s*([0-9.,]+)\s*kg\.?$/i
  );
  if (match) {
    return `Below minimum reps. Deload weight to: ${match[1]} kg`;
  }

  return line;
}

/**
 * Splits and localizes stored tLogs.Progress text ("primary | alternative") for TR/EN.
 */
export function localizeProgressLines(
  progress: string | null | undefined,
  language: Language
): string[] {
  if (!progress || !progress.trim()) {
    return [];
  }
  const parts = progress
    .split(' | ')
    .map((p) => p.trim())
    .filter(Boolean);

  if (language === 'tr') {
    return parts;
  }
  return parts.map(translateSingleProgressLineToEn);
}

/**
 * Localizes a live NextSetPlan returned by POST /logs or PATCH /logs/{id}.
 */
export function localizeNextSetPlan(
  plan: NextSetPlan,
  language: Language
): { primary: string; alternative: string | null } {
  if (language === 'tr') {
    return {
      primary: plan.primary_plan.message,
      alternative: plan.alternative_plan?.message ?? null,
    };
  }

  const w = formatWeightNum(plan.primary_plan.weight);
  const minR = plan.primary_plan.min_rep;
  const maxR = plan.primary_plan.max_rep;

  let primary: string;
  switch (plan.status) {
    case 'super_progress':
    case 'progress':
      primary = `New weight: ${w} kg. Target: ${minR}-${maxR} reps`;
      break;
    case 'consolidate':
      primary = `Hit top reps at failure. Keep ${w} kg and leave at least 1 RIR next week.`;
      break;
    case 'maintain':
      primary = `Keep weight: ${w} kg. Aim for ${minR} reps next week.`;
      break;
    case 'deload':
      primary = `Below minimum reps. Deload weight to: ${w} kg`;
      break;
    default:
      primary = translateSingleProgressLineToEn(plan.primary_plan.message);
      break;
  }

  const alternative = plan.alternative_plan
    ? `No smaller plates? Use ${formatWeightNum(plan.alternative_plan.weight)} kg for ${plan.alternative_plan.min_rep}-${plan.alternative_plan.max_rep} reps`
    : null;

  return { primary, alternative };
}

/**
 * Resolves semantic color tone for a Progressive Overload recommendation based on
 * backend status or stored Progress text:
 * - 'danger' (red): deload / "fazla geldi" / weight drop
 * - 'success' (green): weight or rep-range progression (progress, super_progress, rep_progress, "Yeni ağırlık", "Artış zamanı")
 * - 'accent' (yellow): maintain / consolidate / "Ağırlığı koru" / "zorladı"
 */
export function getProgressTone(
  status?: OverloadPlanStatus | string | null,
  progressText?: string | null
): ProgressTone {
  const normalizedStatus = (status ?? '').trim().toLowerCase();
  if (normalizedStatus === 'deload') {
    return 'danger';
  }
  if (
    normalizedStatus === 'progress' ||
    normalizedStatus === 'super_progress' ||
    normalizedStatus === 'rep_progress'
  ) {
    return 'success';
  }
  if (normalizedStatus === 'maintain' || normalizedStatus === 'consolidate') {
    return 'accent';
  }

  const text = (progressText ?? '').toLocaleLowerCase('tr-TR');
  if (!text) {
    return 'accent';
  }

  if (
    text.includes('deload') ||
    text.includes('fazla geldi') ||
    text.includes('ağırlık düşür') ||
    text.includes('min tekrara ulaşılamadı') ||
    text.includes('below minimum')
  ) {
    return 'danger';
  }

  if (
    text.includes('yeni ağırlık') ||
    text.includes('artış zamanı') ||
    text.includes('new weight') ||
    text.includes('plaka yoksa') ||
    text.includes('no smaller plates')
  ) {
    return 'success';
  }

  if (
    text.includes('ağırlığı koru') ||
    text.includes('zorladı') ||
    text.includes('koru') ||
    text.includes('keep weight') ||
    text.includes('hit top reps')
  ) {
    return 'accent';
  }

  return 'accent';
}
