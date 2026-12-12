export type Language = 'tr' | 'en';

export interface Translations {
  welcome: {
    slogan: string;
    startButton: string;
    brandLeft: string;
    brandRight: string;
    languageAccessibility: string;
    themeAccessibility: string;
  };
  onboarding: {
    badge: string;
    title: string;
    subtitle: string;
    firstNameLabel: string;
    firstNamePlaceholder: string;
    surnameLabel: string;
    surnamePlaceholder: string;
    birthdayLabel: string;
    birthdayPlaceholder: string;
    birthdayHint: string;
    bodyWeightLabel: string;
    bodyWeightPlaceholder: string;
    submitButton: string;
    submittingButton: string;
    coldStartHint: string;
  };
  tabs: {
    workout: string;
    history: string;
    profile: string;
  };
  workout: {
    title: string;
    createAccessibility: string;
    templatesSectionTitle: string;
    emptyTitle: string;
    emptyDescription: string;
    loadingTemplates: string;
    exerciseCountSingle: string;
    exerciseCountPlural: string;
    noExercisesInTemplate: string;
    tapToStartHint: string;
    editAccessibility: string;
    deleteAccessibility: string;
    activeBannerTitle: string;
    activeBannerResume: string;
    activeAlreadyRunningMessage: string;
    calendarAccessibility: string;
    calendarTitle: string;
    calendarLoading: string;
    calendarTrainedDaysLabel: string;
    calendarWeekdays: readonly string[];
    calendarMonths: readonly string[];
    retryButton: string;
  };
  activeWorkout: {
    finishButton: string;
    savingFinishButton: string;
    cancelButton: string;
    setsCompletedSuffix: string;
    targetLabel: string;
    previousLabel: string;
    previousFeedbackTitle: string;
    noPreviousLog: string;
    colSet: string;
    colWeight: string;
    colReps: string;
    colRir: string;
    addSetButton: string;
    addExerciseButton: string;
    nextPlanTitle: string;
    nextPlanEmptyHint: string;
    alternativeLabel: string;
    statusSuperProgress: string;
    statusProgress: string;
    statusRepProgress: string;
    statusConsolidate: string;
    statusMaintain: string;
    statusDeload: string;
    invalidSetInput: string;
    exitTitle: string;
    exitMessage: string;
    saveAndExit: string;
    discardTitle: string;
    discardMessage: string;
    discardConfirm: string;
    keepWorking: string;
    finishConfirmTitle: string;
    finishConfirmMessage: string;
    finishEmptyTitle: string;
    finishEmptyMessage: string;
    finishAnyway: string;
    pressBackAgainToExit: string;
    emptyWorkoutNotice: string;
  };
  templateEditor: {
    createTitle: string;
    editTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    exercisesTitle: string;
    emptyExercisesText: string;
    addExerciseButton: string;
    setsLabel: string;
    minRepLabel: string;
    maxRepLabel: string;
    customBadge: string;
    saveCreateButton: string;
    saveEditButton: string;
    savingButton: string;
    loadingTemplate: string;
    deleteTitle: string;
    deleteMessage: string;
    deleteConfirm: string;
    cancel: string;
    nameRequired: string;
    repRangeInvalid: string;
  };
  exercisePicker: {
    title: string;
    searchPlaceholder: string;
    allCategories: string;
    customBadge: string;
    addedBadge: string;
    addCustomButton: string;
    loadingExercises: string;
    emptyResult: string;
    createCustomTitle: string;
    editCustomTitle: string;
    exerciseNameLabel: string;
    exerciseNamePlaceholder: string;
    categoryLabel: string;
    saveCustomButton: string;
    savingCustomButton: string;
    cancelButton: string;
    deleteCustomTitle: string;
    deleteCustomMessage: string;
    deleteConfirm: string;
    nameRequired: string;
    categoryRequired: string;
  };
  history: {
    title: string;
    subtitle: string;
    loadingWorkouts: string;
    emptyTitle: string;
    emptyDescription: string;
    retryButton: string;
    deleteWorkoutTitle: string;
    deleteWorkoutMessage: string;
    deleteConfirm: string;
    cancel: string;
    detailLoading: string;
    detailEmptySets: string;
    statExercises: string;
    statSets: string;
    statVolume: string;
    progressButton: string;
    nextWeekNoteTitle: string;
    renameTitle: string;
    renamePlaceholder: string;
    renameSave: string;
    exerciseHistoryTitle: string;
    exerciseHistoryLoading: string;
    exerciseHistoryEmpty: string;
    bestWeightLabel: string;
    totalSetsLabel: string;
  };
  profile: {
    title: string;
    subtitle: string;
    currentWeightTitle: string;
    weightUnit: string;
    quickWeightPlaceholder: string;
    quickWeightButton: string;
    personalInfoTitle: string;
    firstNameLabel: string;
    surnameLabel: string;
    birthdayLabel: string;
    bodyWeightLabel: string;
    saveProfileButton: string;
    savingButton: string;
    preferencesTitle: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
    languageLabel: string;
    languageTr: string;
    languageEn: string;
    loadingProfile: string;
    retryButton: string;
    weightUpdatedSuccess: string;
    profileUpdatedSuccess: string;
    noChangesMessage: string;
    ageSuffix: string;
  };
  validation: {
    firstNameRequired: string;
    surnameRequired: string;
    birthdayInvalid: string;
    bodyWeightInvalid: string;
    networkError: string;
    serverTimeout: string;
    unexpectedError: string;
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  tr: {
    welcome: {
      slogan: 'HER SETTE BİR ADIM İLERİ',
      startButton: 'Başla',
      brandLeft: 'PROGRESSIVE',
      brandRight: 'OVERLOAD',
      languageAccessibility: 'Dili değiştir',
      themeAccessibility: 'Gece veya gündüz modunu değiştir',
    },
    onboarding: {
      badge: 'İLK KURULUM',
      title: 'Profilini Oluştur',
      subtitle:
        'Şifre veya hesap gerekmez. Bilgilerin cihazında güvenli şekilde eşleştirilir.',
      firstNameLabel: 'Ad',
      firstNamePlaceholder: 'Örn. Ahmet',
      surnameLabel: 'Soyad',
      surnamePlaceholder: 'Örn. Yılmaz',
      birthdayLabel: 'Doğum Tarihi',
      birthdayPlaceholder: 'GG-AA-YYYY (Örn. 14-05-1998)',
      birthdayHint: 'Format: GG-AA-YYYY',
      bodyWeightLabel: 'Vücut Ağırlığı (kg)',
      bodyWeightPlaceholder: 'Örn. 78.5',
      submitButton: 'Kaydet ve Başla',
      submittingButton: 'Kaydediliyor...',
      coldStartHint:
        'Sunucu uyku modundan uyanıyorsa ilk istek birkaç saniye sürebilir.',
    },
    tabs: {
      workout: 'Antrenman',
      history: 'Geçmiş',
      profile: 'Profil',
    },
    workout: {
      title: 'Antrenman',
      createAccessibility: 'Yeni antrenman şablonu oluştur',
      templatesSectionTitle: 'Şablonlarım',
      emptyTitle: 'Henüz şablon oluşturmadın',
      emptyDescription:
        'Yukarıdaki + butonuna dokunup ilk antrenman programını hazırla.',
      loadingTemplates: 'Şablonlar yükleniyor...',
      exerciseCountSingle: 'hareket',
      exerciseCountPlural: 'hareket',
      noExercisesInTemplate: 'Henüz hareket eklenmedi',
      tapToStartHint: 'Başlat',
      editAccessibility: 'Şablonu düzenle',
      deleteAccessibility: 'Şablonu sil',
      activeBannerTitle: 'Antrenman Devam Ediyor',
      activeBannerResume: 'Devam Et',
      activeAlreadyRunningMessage:
        'Şu an devam eden bir antrenmanın var. Yeni bir antrenman başlatmadan önce mevcut oturumu bitir veya iptal et.',
      calendarAccessibility: 'Aylık antrenman takvimini aç',
      calendarTitle: 'Antrenman Takvimi',
      calendarLoading: 'Takvim yükleniyor...',
      calendarTrainedDaysLabel: 'Antrenman yapılan gün',
      calendarWeekdays: ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'],
      calendarMonths: [
        'Ocak',
        'Şubat',
        'Mart',
        'Nisan',
        'Mayıs',
        'Haziran',
        'Temmuz',
        'Ağustos',
        'Eylül',
        'Ekim',
        'Kasım',
        'Aralık',
      ],
      retryButton: 'Tekrar Dene',
    },
    activeWorkout: {
      finishButton: 'Bitir',
      savingFinishButton: 'Kaydediliyor...',
      cancelButton: 'İptal',
      setsCompletedSuffix: 'set tamamlandı',
      targetLabel: 'Bugünkü Hedef',
      previousLabel: 'Son Performans',
      previousFeedbackTitle: 'Son Antrenman Özeti',
      noPreviousLog: 'Bu hareket için geçmiş kayıt yok',
      colSet: 'SET',
      colWeight: 'KG',
      colReps: 'TEKRAR',
      colRir: 'RIR',
      addSetButton: 'Set Ekle',
      addExerciseButton: 'Hareket Ekle',
      nextPlanTitle: 'Gelecek Hafta Planı',
      nextPlanEmptyHint:
        'Setini kaydettiğinde gelecek hafta planın burada çıkar.',
      alternativeLabel: 'Alternatif',
      statusSuperProgress: 'Süper Artış',
      statusProgress: 'Kilo Artışı',
      statusRepProgress: 'Tekrar Artışı',
      statusConsolidate: 'Kiloyu Koru',
      statusMaintain: 'Tekrar Artışı',
      statusDeload: 'Deload',
      invalidSetInput: 'Geçerli kilo (≥0), tekrar (≥0) ve RIR (≥0) gir.',
      exitTitle: 'Antrenmandan Çık',
      exitMessage:
        'Girdiğin setleri kaydedip geçmişe eklemek mi yoksa bu antrenmanı silmek mi istersin?',
      saveAndExit: 'Kaydet ve Çık',
      discardTitle: 'Antrenmanı İptal Et',
      discardMessage:
        'Devam eden bu antrenman ve girilen setler silinecek. Emin misin?',
      discardConfirm: 'Antrenmanı Sil',
      keepWorking: 'Devam Et',
      finishConfirmTitle: 'Antrenmanı Bitir',
      finishConfirmMessage:
        'Antrenmanı tamamlayıp geçmişe kaydetmek istiyor musun?',
      finishEmptyTitle: 'Henüz Set Girilmedi',
      finishEmptyMessage:
        'Hiç set girmedin. Yine de bitirmek veya silmek ister misin?',
      finishAnyway: 'Yine de Bitir',
      pressBackAgainToExit: 'Çıkmak için bir kere daha basın',
      emptyWorkoutNotice:
        'Bu şablonda hareket yok. Aşağıdan hareket ekleyerek başlayabilirsin.',
    },
    templateEditor: {
      createTitle: 'Antrenman Oluştur',
      editTitle: 'Şablonu Düzenle',
      nameLabel: 'Antrenman Adı',
      namePlaceholder: 'Örn. Push Day, Üst Vücut...',
      exercisesTitle: 'Hareketler',
      emptyExercisesText: 'Şablonuna hareket eklemek için aşağıdaki butona dokun.',
      addExerciseButton: 'Egzersiz Ekle',
      setsLabel: 'Set',
      minRepLabel: 'Min Tekrar',
      maxRepLabel: 'Max Tekrar',
      customBadge: 'Özel',
      saveCreateButton: 'Antrenmanı Kaydet',
      saveEditButton: 'Değişiklikleri Kaydet',
      savingButton: 'Kaydediliyor...',
      loadingTemplate: 'Şablon yükleniyor...',
      deleteTitle: 'Şablonu Sil',
      deleteMessage: 'Bu antrenman şablonu silinecek. Geçmiş antrenman kayıtların etkilenmez.',
      deleteConfirm: 'Sil',
      cancel: 'Vazgeç',
      nameRequired: 'Lütfen antrenman adı gir.',
      repRangeInvalid: 'Minimum tekrar, maksimum tekrardan büyük olamaz.',
    },
    exercisePicker: {
      title: 'Egzersiz Seç',
      searchPlaceholder: 'Egzersiz ara...',
      allCategories: 'Tümü',
      customBadge: 'Özel',
      addedBadge: 'Eklendi',
      addCustomButton: 'Özel Ekle',
      loadingExercises: 'Egzersizler yükleniyor...',
      emptyResult: 'Aramanla eşleşen egzersiz bulunamadı.',
      createCustomTitle: 'Özel Egzersiz Ekle',
      editCustomTitle: 'Özel Egzersizi Düzenle',
      exerciseNameLabel: 'Egzersiz Adı',
      exerciseNamePlaceholder: 'Örn. Tek Kol Kablo Row',
      categoryLabel: 'Kas Grubu',
      saveCustomButton: 'Kaydet',
      savingCustomButton: 'Kaydediliyor...',
      cancelButton: 'Vazgeç',
      deleteCustomTitle: 'Özel Egzersizi Sil',
      deleteCustomMessage: 'Bu özel egzersizi silmek istediğine emin misin?',
      deleteConfirm: 'Sil',
      nameRequired: 'Lütfen egzersiz adı gir.',
      categoryRequired: 'Lütfen bir kas grubu seç.',
    },
    history: {
      title: 'Geçmiş',
      subtitle: 'Tamamladığın antrenmanlar ve gelişim kayıtların.',
      loadingWorkouts: 'Geçmiş antrenmanların yükleniyor...',
      emptyTitle: 'Henüz tamamlanmış antrenman yok',
      emptyDescription:
        'Antrenman sekmesinden bir şablon seçip setlerini kaydettiğinde burada görünecek.',
      retryButton: 'Tekrar Dene',
      deleteWorkoutTitle: 'Antrenmanı Sil',
      deleteWorkoutMessage:
        'Bu antrenman ve bağlı tüm set kayıtları kalıcı olarak silinecek.',
      deleteConfirm: 'Sil',
      cancel: 'Vazgeç',
      detailLoading: 'Antrenman detayları yükleniyor...',
      detailEmptySets: 'Bu antrenmanda kaydedilmiş set bulunmuyor.',
      statExercises: 'Hareket',
      statSets: 'Set',
      statVolume: 'Toplam Hacim',
      progressButton: 'Gelişim',
      nextWeekNoteTitle: 'Haftaya Planı',
      renameTitle: 'Antrenman Adını Düzenle',
      renamePlaceholder: 'Antrenman adı',
      renameSave: 'Kaydet',
      exerciseHistoryTitle: 'Egzersiz Gelişim Geçmişi',
      exerciseHistoryLoading: 'Gelişim geçmişi yükleniyor...',
      exerciseHistoryEmpty: 'Bu egzersiz için geçmiş kayıt bulunamadı.',
      bestWeightLabel: 'En Yüksek Kilo',
      totalSetsLabel: 'Kayıtlı Set',
    },
    profile: {
      title: 'Profil',
      subtitle: 'Kişisel bilgilerini ve vücut ağırlığını güncel tut.',
      currentWeightTitle: 'Güncel Vücut Ağırlığı',
      weightUnit: 'kg',
      quickWeightPlaceholder: 'Yeni kilo (kg)',
      quickWeightButton: 'Kiloyu Güncelle',
      personalInfoTitle: 'Kişisel Bilgiler',
      firstNameLabel: 'Ad',
      surnameLabel: 'Soyad',
      birthdayLabel: 'Doğum Tarihi (GG-AA-YYYY)',
      bodyWeightLabel: 'Vücut Ağırlığı (kg)',
      saveProfileButton: 'Değişiklikleri Kaydet',
      savingButton: 'Güncelleniyor...',
      preferencesTitle: 'Uygulama Tercihleri',
      themeLabel: 'Görünüm',
      themeDark: 'Karanlık',
      themeLight: 'Gündüz',
      languageLabel: 'Dil',
      languageTr: 'Türkçe',
      languageEn: 'English',
      loadingProfile: 'Profil bilgileri yükleniyor...',
      retryButton: 'Tekrar Dene',
      weightUpdatedSuccess: 'Vücut ağırlığın güncellendi.',
      profileUpdatedSuccess: 'Profil bilgilerin güncellendi.',
      noChangesMessage: 'Değişiklik yapılmadı.',
      ageSuffix: 'yaş',
    },
    validation: {
      firstNameRequired: 'Lütfen adını gir.',
      surnameRequired: 'Lütfen soyadını gir.',
      birthdayInvalid: 'Geçerli bir doğum tarihi gir (GG-AA-YYYY).',
      bodyWeightInvalid: 'Lütfen 0’dan büyük geçerli bir kilo gir (örn. 75.5).',
      networkError: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.',
      serverTimeout: 'Sunucu yanıt vermedi (uyku modundan uyanıyor olabilir). Lütfen tekrar dene.',
      unexpectedError: 'Beklenmeyen bir hata oluştu.',
    },
  },
  en: {
    welcome: {
      slogan: 'ONE STEP FORWARD EVERY SET',
      startButton: 'Start',
      brandLeft: 'PROGRESSIVE',
      brandRight: 'OVERLOAD',
      languageAccessibility: 'Switch language',
      themeAccessibility: 'Toggle dark or light mode',
    },
    onboarding: {
      badge: 'FIRST SETUP',
      title: 'Create Your Profile',
      subtitle:
        'No password or sign-in required. Your profile is linked directly to this device.',
      firstNameLabel: 'First Name',
      firstNamePlaceholder: 'e.g. Alex',
      surnameLabel: 'Last Name',
      surnamePlaceholder: 'e.g. Morgan',
      birthdayLabel: 'Date of Birth',
      birthdayPlaceholder: 'DD-MM-YYYY (e.g. 14-05-1998)',
      birthdayHint: 'Format: DD-MM-YYYY',
      bodyWeightLabel: 'Body Weight (kg)',
      bodyWeightPlaceholder: 'e.g. 78.5',
      submitButton: 'Save & Continue',
      submittingButton: 'Saving...',
      coldStartHint:
        'If the server is waking up from sleep, the first request may take a few seconds.',
    },
    tabs: {
      workout: 'Workout',
      history: 'History',
      profile: 'Profile',
    },
    workout: {
      title: 'Workout',
      createAccessibility: 'Create new workout template',
      templatesSectionTitle: 'My Templates',
      emptyTitle: 'No workout templates yet',
      emptyDescription:
        'Tap the + button above to create your first workout template.',
      loadingTemplates: 'Loading your templates...',
      exerciseCountSingle: 'exercise',
      exerciseCountPlural: 'exercises',
      noExercisesInTemplate: 'No exercises added yet',
      tapToStartHint: 'Start',
      editAccessibility: 'Edit template',
      deleteAccessibility: 'Delete template',
      activeBannerTitle: 'Workout In Progress',
      activeBannerResume: 'Resume',
      activeAlreadyRunningMessage:
        'You already have a workout in progress. Finish or discard it before starting a new one.',
      calendarAccessibility: 'Open monthly workout calendar',
      calendarTitle: 'Workout Calendar',
      calendarLoading: 'Loading calendar...',
      calendarTrainedDaysLabel: 'Trained days',
      calendarWeekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
      calendarMonths: [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ],
      retryButton: 'Try Again',
    },
    activeWorkout: {
      finishButton: 'Finish',
      savingFinishButton: 'Saving...',
      cancelButton: 'Cancel',
      setsCompletedSuffix: 'sets logged',
      targetLabel: 'Today’s Target',
      previousLabel: 'Last Time',
      previousFeedbackTitle: 'Previous Performance Feedback',
      noPreviousLog: 'No previous record for this exercise',
      colSet: 'SET',
      colWeight: 'KG',
      colReps: 'REPS',
      colRir: 'RIR',
      addSetButton: 'Add Set',
      addExerciseButton: 'Add Exercise',
      nextPlanTitle: 'Next Week Plan',
      nextPlanEmptyHint:
        'Log a set to see your target plan for next week right here.',
      alternativeLabel: 'Alternative',
      statusSuperProgress: 'Super Progress',
      statusProgress: 'Weight Up',
      statusRepProgress: 'Rep Progress',
      statusConsolidate: 'Hold Weight',
      statusMaintain: 'Rep Progress',
      statusDeload: 'Deload',
      invalidSetInput: 'Please enter valid weight (≥0), reps (≥0), and RIR (≥0).',
      exitTitle: 'Exit Workout',
      exitMessage:
        'Would you like to save your entered sets to history or discard this workout?',
      saveAndExit: 'Save & Exit',
      discardTitle: 'Discard Workout',
      discardMessage:
        'This workout session and any logged sets will be deleted. Are you sure?',
      discardConfirm: 'Delete Workout',
      keepWorking: 'Keep Going',
      finishConfirmTitle: 'Finish Workout',
      finishConfirmMessage:
        'Are you ready to complete this workout and save it to your history?',
      finishEmptyTitle: 'No Sets Entered Yet',
      finishEmptyMessage:
        'No sets were entered. Would you like to finish anyway or delete this workout?',
      finishAnyway: 'Finish Anyway',
      pressBackAgainToExit: 'Press back again to exit',
      emptyWorkoutNotice:
        'No exercises in this template yet. Add an exercise below to get started.',
    },
    templateEditor: {
      createTitle: 'Create Workout',
      editTitle: 'Edit Template',
      nameLabel: 'Workout Name',
      namePlaceholder: 'e.g. Push Day, Upper Body...',
      exercisesTitle: 'Exercises',
      emptyExercisesText: 'Tap the button below to add exercises to your workout.',
      addExerciseButton: 'Add Exercise',
      setsLabel: 'Sets',
      minRepLabel: 'Min Reps',
      maxRepLabel: 'Max Reps',
      customBadge: 'Custom',
      saveCreateButton: 'Save Workout',
      saveEditButton: 'Save Changes',
      savingButton: 'Saving...',
      loadingTemplate: 'Loading template...',
      deleteTitle: 'Delete Template',
      deleteMessage: 'This workout template will be deleted. Past workout logs will not be affected.',
      deleteConfirm: 'Delete',
      cancel: 'Cancel',
      nameRequired: 'Please enter a workout name.',
      repRangeInvalid: 'Minimum reps cannot be greater than maximum reps.',
    },
    exercisePicker: {
      title: 'Select Exercise',
      searchPlaceholder: 'Search exercises...',
      allCategories: 'All',
      customBadge: 'Custom',
      addedBadge: 'Added',
      addCustomButton: 'Add Custom',
      loadingExercises: 'Loading exercises...',
      emptyResult: 'No exercises match your search.',
      createCustomTitle: 'Add Custom Exercise',
      editCustomTitle: 'Edit Custom Exercise',
      exerciseNameLabel: 'Exercise Name',
      exerciseNamePlaceholder: 'e.g. Single-Arm Cable Row',
      categoryLabel: 'Muscle Group',
      saveCustomButton: 'Save',
      savingCustomButton: 'Saving...',
      cancelButton: 'Cancel',
      deleteCustomTitle: 'Delete Custom Exercise',
      deleteCustomMessage: 'Are you sure you want to delete this custom exercise?',
      deleteConfirm: 'Delete',
      nameRequired: 'Please enter an exercise name.',
      categoryRequired: 'Please select a muscle group.',
    },
    history: {
      title: 'History',
      subtitle: 'Your completed workouts and progression logs.',
      loadingWorkouts: 'Loading workout history...',
      emptyTitle: 'No completed workouts yet',
      emptyDescription:
        'Start a template from the Workout tab and save your sets to see them here.',
      retryButton: 'Try Again',
      deleteWorkoutTitle: 'Delete Workout',
      deleteWorkoutMessage:
        'This workout and all linked set logs will be permanently deleted.',
      deleteConfirm: 'Delete',
      cancel: 'Cancel',
      detailLoading: 'Loading workout details...',
      detailEmptySets: 'No logged sets found in this workout.',
      statExercises: 'Exercises',
      statSets: 'Sets',
      statVolume: 'Total Volume',
      progressButton: 'Progress',
      nextWeekNoteTitle: 'Next Week Plan',
      renameTitle: 'Rename Workout',
      renamePlaceholder: 'Workout name',
      renameSave: 'Save',
      exerciseHistoryTitle: 'Exercise Progression',
      exerciseHistoryLoading: 'Loading progression history...',
      exerciseHistoryEmpty: 'No past records found for this exercise.',
      bestWeightLabel: 'Best Weight',
      totalSetsLabel: 'Logged Sets',
    },
    profile: {
      title: 'Profile',
      subtitle: 'Keep your profile details and body weight up to date.',
      currentWeightTitle: 'Current Body Weight',
      weightUnit: 'kg',
      quickWeightPlaceholder: 'New weight (kg)',
      quickWeightButton: 'Update Weight',
      personalInfoTitle: 'Personal Information',
      firstNameLabel: 'First Name',
      surnameLabel: 'Last Name',
      birthdayLabel: 'Date of Birth (DD-MM-YYYY)',
      bodyWeightLabel: 'Body Weight (kg)',
      saveProfileButton: 'Save Changes',
      savingButton: 'Updating...',
      preferencesTitle: 'App Preferences',
      themeLabel: 'Appearance',
      themeDark: 'Dark',
      themeLight: 'Light',
      languageLabel: 'Language',
      languageTr: 'Türkçe',
      languageEn: 'English',
      loadingProfile: 'Loading profile...',
      retryButton: 'Try Again',
      weightUpdatedSuccess: 'Your body weight has been updated.',
      profileUpdatedSuccess: 'Your profile has been updated.',
      noChangesMessage: 'No changes to save.',
      ageSuffix: 'yrs',
    },
    validation: {
      firstNameRequired: 'Please enter your first name.',
      surnameRequired: 'Please enter your last name.',
      birthdayInvalid: 'Please enter a valid date of birth (DD-MM-YYYY).',
      bodyWeightInvalid: 'Please enter a valid body weight greater than 0 (e.g. 75.5).',
      networkError: 'Could not reach the server. Check your connection and try again.',
      serverTimeout: 'Server timed out (it may be waking up). Please try again.',
      unexpectedError: 'An unexpected error occurred.',
    },
  },
};
