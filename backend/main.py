from datetime import date
from typing import Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from fastapi.responses import HTMLResponse
from database import get_db_connection
from backend.eski_algoritma import calculate_next_set, is_isolation_exercise

APP_NAME = "Progressive Overload"  
SUPPORT_EMAIL = "burakdemirkiran.dev@gmail.com"
# ==============================================================================
# 1. UYGULAMA KURULUMU VE CORS AYARLARI
# ==============================================================================
app = FastAPI(
    title="Progressive Overload API",
    description="Kişisel antrenman takibi, şablon yönetimi ve Progressive Overload algoritması API'si.",
    version="1.2.0",
)

# Mobil uygulama (Expo) ve tarayıcı isteklerinin engellenmemesi için CORS izni
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==============================================================================
# 2. YARDIMCI FONKSİYONLAR (ORTAK DOĞRULAMA VE ALGORİTMA KÖPRÜSÜ)
# ==============================================================================
def clean_text(value: str, field_name: str) -> str:
    """Başındaki/sonundaki boşlukları temizler; sadece boşluktan oluşuyorsa 400 fırlatır."""
    cleaned = value.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail=f"{field_name} boş olamaz")
    return cleaned


def compute_progress_plan(
    cur,
    exercise_id: int,
    weight: float,
    min_rep: int,
    max_rep: int,
    rep: int,
    rir: int,
) -> tuple[dict, str]:
    cur.execute(
        """
        SELECT m.MainCategoryName, e.ExercisesName
        FROM tExercises e
        JOIN tSubCategories s ON e.CategoryID = s.ID
        JOIN tMainCategories m ON s.MainCategoryID = m.ID
        WHERE e.ID = %s
        """,
        (exercise_id,),
    )
    ex_info = cur.fetchone()
    if not ex_info:
        raise HTTPException(status_code=404, detail="Egzersiz bulunamadı")

    is_lower_body = ex_info["maincategoryname"] == "Leg Workouts"
    is_isolation = is_isolation_exercise(ex_info["exercisesname"])

    plan = calculate_next_set(
        current_weight=float(weight),
        min_rep=min_rep,
        max_rep=max_rep,
        actual_reps=rep,
        rir=rir,
        is_lower_body=is_lower_body,
        is_isolation=is_isolation,
    )

    progress_text = plan["primary_plan"]["message"]
    if "alternative_plan" in plan:
        progress_text += f" | {plan['alternative_plan']['message']}"

    return plan, progress_text


# ==============================================================================
# 3. PYDANTIC VERİ MODELLERİ (İSTEK ŞEMALARI)
# ==============================================================================
class UserCreate(BaseModel):
    """Yeni kullanıcı kaydı için zorunlu profil alanları."""
    first_name: str = Field(..., min_length=1, description="Kullanıcının adı")
    surname: str = Field(..., min_length=1, description="Kullanıcının soyadı")
    birthday: date = Field(..., description="Doğum tarihi (YYYY-MM-DD)")
    body_weight: float = Field(..., gt=0, description="Vücut ağırlığı (kg, 0'dan büyük)")


class UserUpdate(BaseModel):
    """Kullanıcı profilinde kısmi güncelleme (sadece gönderilen alanlar değişir)."""
    first_name: Optional[str] = Field(None, min_length=1, description="Yeni ad")
    surname: Optional[str] = Field(None, min_length=1, description="Yeni soyad")
    birthday: Optional[date] = Field(None, description="Yeni doğum tarihi (YYYY-MM-DD)")
    body_weight: Optional[float] = Field(None, gt=0, description="Güncel vücut ağırlığı (kg)")


class ExerciseCreate(BaseModel):
    """Kullanıcının sadece kendisinin göreceği özel egzersiz ekleme modeli."""
    user_id: int = Field(..., ge=1, description="Özel egzersizi ekleyen kullanıcı ID'si")
    category_id: int = Field(..., ge=1, description="tSubCategories tablosundaki alt kategori ID'si")
    exercise_name: str = Field(..., min_length=1, max_length=100, description="Yeni egzersiz adı")

class ExerciseUpdate(BaseModel):
    """Kullanıcının kendi eklediği özel egzersizin adını ve/veya kategorisini düzenleme modeli."""
    user_id: int = Field(..., ge=1, description="İşlemi yapan kullanıcı ID'si (sahiplik kontrolü için)")
    exercise_name: Optional[str] = Field(None, min_length=1, max_length=100, description="Yeni egzersiz adı")
    category_id: Optional[int] = Field(None, ge=1, description="Yeni alt kategori ID'si (tSubCategories)")

class TemplateExerciseCreate(BaseModel):
    """Bir antrenman şablonunun içindeki tek bir hareketin varsayılan ayarları."""
    exercise_id: int = Field(..., ge=1, description="tExercises tablosundaki egzersiz ID'si")
    exercises_order: int = Field(..., ge=1, description="Hareketin şablondaki sırası (1, 2, 3...)")
    default_sets: int = Field(..., ge=1, description="Hedeflenen varsayılan set sayısı")
    default_min_rep: int = Field(..., ge=1, description="Hedef tekrar aralığı alt sınırı")
    default_max_rep: int = Field(..., ge=1, description="Hedef tekrar aralığı üst sınırı")


class TemplateExerciseUpdate(BaseModel):
    """Şablondaki mevcut bir egzersizin varsayılan set/tekrar/sıra ayarlarını güncelleme modeli."""
    exercises_order: Optional[int] = Field(None, ge=1, description="Yeni sıra numarası")
    default_sets: Optional[int] = Field(None, ge=1, description="Yeni varsayılan set sayısı")
    default_min_rep: Optional[int] = Field(None, ge=1, description="Yeni minimum tekrar")
    default_max_rep: Optional[int] = Field(None, ge=1, description="Yeni maksimum tekrar")


class TemplateReorderRequest(BaseModel):
    """Şablondaki hareketlerin yeni sırasını tTemplateExercises.ID listesi olarak alır."""
    ordered_template_exercise_ids: list[int] = Field(
        ...,
        description="Yeni sıraya göre dizilmiş tüm tTemplateExercises.ID değerleri",
    )


class WorkoutTemplateCreate(BaseModel):
    """Yeni şablon ve içindeki başlangıç hareketlerini tek istekte alma modeli."""
    user_id: int = Field(..., ge=1, description="Şablonun sahibi olan kullanıcı ID'si")
    template_name: str = Field(..., min_length=1, description="Şablon adı (örn. Push Day)")
    exercises: list[TemplateExerciseCreate] = Field(
        default_factory=list,
        description="Şablona eklenecek hareket listesi (boş bırakılabilir)",
    )


class WorkoutTemplateUpdate(BaseModel):
    """Şablon adını güncelleme modeli."""
    template_name: str = Field(..., min_length=1, description="Yeni şablon adı")


class WorkoutCreate(BaseModel):
    """Şablondan bağımsız, serbest bir antrenman oturumu başlatma modeli."""
    user_id: int = Field(..., ge=1, description="Antrenmanı başlatan kullanıcı ID'si")
    workout_name: str = Field(..., min_length=1, description="Antrenman adı (örn. Push Day)")


class WorkoutUpdate(BaseModel):
    """Mevcut bir antrenman oturumunun adını güncelleme modeli."""
    workout_name: str = Field(..., min_length=1, description="Yeni antrenman adı")


class LogCreate(BaseModel):
    """Salonda tamamlanan tek bir setin kayıt ve algoritma hesaplama modeli."""
    workout_id: int = Field(..., ge=1, description="Bağlı olduğu tWorkouts oturum ID'si")
    exercise_id: int = Field(..., ge=1, description="Yapılan egzersizin ID'si")
    set_no: int = Field(..., ge=1, description="Kaçıncı set olduğu")
    weight: float = Field(..., ge=0, description="Kaldırılan ağırlık (kg, vücut ağırlığı için 0 olabilir)")
    rep: int = Field(..., ge=0, description="Gerçekleştirilen tekrar sayısı")
    rep_range_min: int = Field(..., ge=1, description="Bu set için hedeflenen minimum tekrar")
    rep_range_max: int = Field(..., ge=1, description="Bu set için hedeflenen maksimum tekrar")
    rir: int = Field(..., ge=0, description="Reps In Reserve (cepte kalan tahmini tekrar)")


class LogUpdate(BaseModel):
    """Yanlış girilen bir seti düzeltme modeli (algoritmayı otomatik yeniden hesaplar)."""
    set_no: Optional[int] = Field(None, ge=1, description="Güncel set numarası")
    weight: Optional[float] = Field(None, ge=0, description="Güncel ağırlık (kg)")
    rep: Optional[int] = Field(None, ge=0, description="Güncel tekrar sayısı")
    rep_range_min: Optional[int] = Field(None, ge=1, description="Güncel minimum tekrar hedefi")
    rep_range_max: Optional[int] = Field(None, ge=1, description="Güncel maksimum tekrar hedefi")
    rir: Optional[int] = Field(None, ge=0, description="Güncel RIR değeri")


# ==============================================================================
# 4. SİSTEM (HEALTH CHECK)
# ==============================================================================
@app.get("/", tags=["1. Sistem"], summary="Sunucu durumunu kontrol et")
def health_check():
    """API'nin ayakta olup olmadığını doğrular. Render sağlık kontrolleri için kullanılır."""
    return {"status": "ok", "message": "Progressive Overload API çalışıyor"}


# ==============================================================================
# 5. KULLANICILAR (USERS)
# ==============================================================================
@app.post("/users", tags=["2. Kullanıcılar"], summary="Yeni kullanıcı oluştur")
def create_user(user: UserCreate):
    """
    Mobil uygulama ilk açıldığında kullanıcının profil bilgilerini tUsers tablosuna kaydeder.
    Dönen 'id' değeri telefonda yerel hafızaya (AsyncStorage) kaydedilir ve sonraki isteklerde kullanılır.
    """
    first_name = clean_text(user.first_name, "Ad")
    surname = clean_text(user.surname, "Soyad")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            INSERT INTO tUsers (FirstName, SurName, BirthDay, BodyWeight)
            VALUES (%s, %s, %s, %s)
            RETURNING ID, FirstName, SurName, BirthDay, BodyWeight
            """,
            (first_name, surname, user.birthday, user.body_weight),
        )
        new_user = cur.fetchone()
        conn.commit()
        return new_user
    finally:
        cur.close()
        conn.close()


@app.get("/users/{user_id}", tags=["2. Kullanıcılar"], summary="Kullanıcı profilini getir")
def get_user(user_id: int):
    """Verilen ID'ye sahip kullanıcının profil bilgilerini döner. Kayıt yoksa 404 verir."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT ID, FirstName, SurName, BirthDay, BodyWeight FROM tUsers WHERE ID = %s",
            (user_id,),
        )
        user = cur.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
        return user
    finally:
        cur.close()
        conn.close()


@app.patch("/users/{user_id}", tags=["2. Kullanıcılar"], summary="Kullanıcı profilini / kilosunu güncelle")
def update_user(user_id: int, user: UserUpdate):
    """Kullanıcının sadece gönderilen profil alanlarını (örn. BodyWeight) günceller."""
    updates = []
    params = []

    if user.first_name is not None:
        updates.append("FirstName = %s")
        params.append(clean_text(user.first_name, "Ad"))
    if user.surname is not None:
        updates.append("SurName = %s")
        params.append(clean_text(user.surname, "Soyad"))
    if user.birthday is not None:
        updates.append("BirthDay = %s")
        params.append(user.birthday)
    if user.body_weight is not None:
        updates.append("BodyWeight = %s")
        params.append(user.body_weight)

    if not updates:
        raise HTTPException(status_code=400, detail="Güncellenecek en az bir alan gönderilmelidir")

    params.append(user_id)

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            f"""
            UPDATE tUsers
            SET {", ".join(updates)}
            WHERE ID = %s
            RETURNING ID, FirstName, SurName, BirthDay, BodyWeight
            """,
            params,
        )
        updated = cur.fetchone()
        if not updated:
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
        conn.commit()
        return updated
    finally:
        cur.close()
        conn.close()

@app.delete(
    "/users/{user_id}",
    tags=["2. Kullanıcılar"],
    summary="Kullanıcı profilini ve tüm verilerini kalıcı olarak sil",
)
def delete_user(user_id: int):
    """
    App Store ve Google Play hesap/veri silme şartı gereği kullanıcıyı ve
    ona bağlı tüm antrenman, set, şablon ve özel egzersiz kayıtlarını
    tek transaction içinde kalıcı olarak siler.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tUsers WHERE ID = %s", (user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

        # 1. Kullanıcının antrenmanlarına veya özel egzersizlerine ait tüm set kayıtları
        cur.execute(
            """
            DELETE FROM tLogs
            WHERE WorkoutID IN (SELECT ID FROM tWorkouts WHERE UsersID = %s)
               OR ExercisesID IN (SELECT ID FROM tExercises WHERE UserID = %s)
            """,
            (user_id, user_id),
        )
        deleted_logs = cur.rowcount

        # 2. Kullanıcının tüm antrenman oturumları
        cur.execute("DELETE FROM tWorkouts WHERE UsersID = %s", (user_id,))
        deleted_workouts = cur.rowcount

        # 3. Kullanıcının şablonlarındaki veya özel egzersizlerini kullanan şablon satırları
        cur.execute(
            """
            DELETE FROM tTemplateExercises
            WHERE WorkoutTemplateID IN (SELECT ID FROM tWorkoutTemplates WHERE UserID = %s)
               OR ExercisesID IN (SELECT ID FROM tExercises WHERE UserID = %s)
            """,
            (user_id, user_id),
        )

        # 4. Kullanıcının antrenman şablonları
        cur.execute("DELETE FROM tWorkoutTemplates WHERE UserID = %s", (user_id,))
        deleted_templates = cur.rowcount

        # 5. Kullanıcının kendi eklediği özel egzersizler (genel kataloğa dokunulmaz)
        cur.execute("DELETE FROM tExercises WHERE UserID = %s", (user_id,))
        deleted_exercises = cur.rowcount

        # 6. Kullanıcı profili
        cur.execute("DELETE FROM tUsers WHERE ID = %s RETURNING ID", (user_id,))
        deleted_user = cur.fetchone()

        conn.commit()
        return {
            "deleted_user_id": deleted_user["id"],
            "deleted_workouts": deleted_workouts,
            "deleted_logs": deleted_logs,
            "deleted_templates": deleted_templates,
            "deleted_custom_exercises": deleted_exercises,
        }
    finally:
        cur.close()
        conn.close()


# ==============================================================================
# 6. EGZERSİZ KÜTÜPHANESİ (CATEGORIES & EXERCISES)
# ==============================================================================
@app.get("/categories", tags=["3. Egzersizler"], summary="Ana ve alt kas kategorilerini listele")
def get_categories():
    """tMainCategories ve tSubCategories tablolarını birleştirerek filtreleme menüleri için kategori listesi döner."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT m.ID AS main_id, m.MainCategoryName, s.ID AS sub_id, s.SubCategoryName
            FROM tSubCategories s
            JOIN tMainCategories m ON s.MainCategoryID = m.ID
            ORDER BY m.ID, s.ID
            """
        )
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()


@app.get("/exercises", tags=["3. Egzersizler"], summary="Egzersizleri listele ve filtrele")
def get_exercises(
    user_id: Optional[int] = None,
    main_category_id: Optional[int] = None,
    category_id: Optional[int] = None,
    search: Optional[str] = None,
):
    """
    user_id verilirse genel kataloğu + sadece o kullanıcının özel hareketlerini döner.
    user_id verilmezse yalnızca genel kataloğu (UserID IS NULL) listeler.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        query = """
            SELECT e.ID, e.CategoryID, e.ExercisesName,
                   (e.UserID IS NOT NULL) AS is_custom,
                   s.SubCategoryName, s.MainCategoryID
            FROM tExercises e
            JOIN tSubCategories s ON e.CategoryID = s.ID
            WHERE 1=1
        """
        params = []
        if user_id is not None:
            query += " AND (e.UserID IS NULL OR e.UserID = %s)"
            params.append(user_id)
        else:
            query += " AND e.UserID IS NULL"

        if main_category_id is not None:
            query += " AND s.MainCategoryID = %s"
            params.append(main_category_id)
        if category_id is not None:
            query += " AND e.CategoryID = %s"
            params.append(category_id)
        if search and search.strip():
            query += " AND e.ExercisesName ILIKE %s"
            params.append(f"%{search.strip()}%")

        query += " ORDER BY e.ExercisesName"
        cur.execute(query, params)
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()


@app.post("/exercises", tags=["3. Egzersizler"], summary="Kullanıcıya özel egzersiz ekle")
def create_exercise(exercise: ExerciseCreate):
    """
    Sadece ilgili kullanıcının göreceği özel bir egzersiz ekler.
    Genel kataloğa (UserID = NULL) kesinlikle yazmaz; başka kullanıcıların listesine düşmez.
    """
    exercise_name = clean_text(exercise.exercise_name, "Egzersiz adı")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tUsers WHERE ID = %s", (exercise.user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

        cur.execute("SELECT ID FROM tSubCategories WHERE ID = %s", (exercise.category_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Alt kategori bulunamadı")

        cur.execute(
            """
            SELECT ID FROM tExercises
            WHERE LOWER(ExercisesName) = LOWER(%s)
              AND (UserID IS NULL OR UserID = %s)
            """,
            (exercise_name, exercise.user_id),
        )
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Bu isimde bir egzersiz zaten mevcut")

        cur.execute(
            """
            INSERT INTO tExercises (CategoryID, ExercisesName, UserID)
            VALUES (%s, %s, %s)
            RETURNING ID, CategoryID, ExercisesName, UserID, TRUE AS is_custom
            """,
            (exercise.category_id, exercise_name, exercise.user_id),
        )
        new_exercise = cur.fetchone()
        conn.commit()
        return new_exercise
    finally:
        cur.close()
        conn.close()

@app.patch(
    "/exercises/{exercise_id}",
    tags=["3. Egzersizler"],
    summary="Kullanıcının kendi özel egzersizinin adını veya kategorisini düzenle",
)
def update_exercise(exercise_id: int, data: ExerciseUpdate):
    """
    Yalnızca kullanıcının kendi oluşturduğu özel egzersizin adını ve/veya kas kategorisini günceller.
    Genel katalogdaki (UserID IS NULL) veya başka bir kullanıcıya ait hareketlere dokunulmasını engeller.
    """
    if data.exercise_name is None and data.category_id is None:
        raise HTTPException(
            status_code=400,
            detail="Güncellenecek en az bir alan (exercise_name veya category_id) gönderilmelidir",
        )

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        # 1. Egzersiz var mı ve kime ait kontrol et
        cur.execute(
            "SELECT ID, UserID, CategoryID, ExercisesName FROM tExercises WHERE ID = %s",
            (exercise_id,),
        )
        ex = cur.fetchone()
        if not ex:
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı")

        # 2. Genel katalog ve başka kullanıcı koruması
        if ex["userid"] is None:
            raise HTTPException(
                status_code=403,
                detail="Genel katalogdaki egzersizler düzenlenemez",
            )
        if ex["userid"] != data.user_id:
            raise HTTPException(
                status_code=403,
                detail="Sadece kendi eklediğiniz egzersizleri düzenleyebilirsiniz",
            )

        # 3. İsim güncelleniyorsa temizle ve çakışma kontrolü yap
        new_name = ex["exercisesname"]
        if data.exercise_name is not None:
            new_name = clean_text(data.exercise_name, "Egzersiz adı")
            cur.execute(
                """
                SELECT ID FROM tExercises
                WHERE LOWER(ExercisesName) = LOWER(%s)
                  AND (UserID IS NULL OR UserID = %s)
                  AND ID != %s
                """,
                (new_name, data.user_id, exercise_id),
            )
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Bu isimde bir egzersiz zaten mevcut")

        # 4. Kategori güncelleniyorsa alt kategorinin varlığını doğrula
        new_category_id = ex["categoryid"]
        if data.category_id is not None:
            cur.execute("SELECT ID FROM tSubCategories WHERE ID = %s", (data.category_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Alt kategori bulunamadı")
            new_category_id = data.category_id

        # 5. Güncelle
        cur.execute(
            """
            UPDATE tExercises
            SET ExercisesName = %s, CategoryID = %s
            WHERE ID = %s AND UserID = %s
            RETURNING ID, CategoryID, ExercisesName, UserID, TRUE AS is_custom
            """,
            (new_name, new_category_id, exercise_id, data.user_id),
        )
        updated = cur.fetchone()
        conn.commit()
        return updated
    finally:
        cur.close()
        conn.close()

@app.delete(
    "/exercises/{exercise_id}",
    tags=["3. Egzersizler"],
    summary="Kullanıcının kendi özel egzersizini sil",
)
def delete_exercise(
    exercise_id: int,
    user_id: int = Query(..., ge=1, description="Silme işlemini yapan kullanıcı ID'si"),
):
    """
    Yalnızca kullanıcının kendi oluşturduğu ve henüz set kaydı (tLogs) girilmemiş
    özel egzersizi siler. Genel katalog veya başka kullanıcının hareketlerine izin vermez.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        # 1. Egzersiz var mı ve kime ait?
        cur.execute("SELECT ID, UserID FROM tExercises WHERE ID = %s", (exercise_id,))
        ex = cur.fetchone()
        if not ex:
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı")

        # 2. Genel katalog ve başka kullanıcı koruması
        if ex["userid"] is None:
            raise HTTPException(
                status_code=403,
                detail="Genel katalogdaki egzersizler silinemez",
            )
        if ex["userid"] != user_id:
            raise HTTPException(
                status_code=403,
                detail="Sadece kendi eklediğiniz egzersizleri silebilirsiniz",
            )

        # 3. Geçmiş antrenman logu varsa silmeyi engelle (geçmiş veriyi korur)
        cur.execute("SELECT ID FROM tLogs WHERE ExercisesID = %s LIMIT 1", (exercise_id,))
        if cur.fetchone():
            raise HTTPException(
                status_code=400,
                detail="Bu egzersizle geçmiş set kaydı bulunduğu için silinemez; adını düzenleyebilir veya şablonunuzdan çıkarabilirsiniz",
            )

        # 4. Şablonlarda yer alıyorsa önce oradaki satırları temizle, sonra egzersizi sil
        cur.execute("DELETE FROM tTemplateExercises WHERE ExercisesID = %s", (exercise_id,))
        removed_from_templates = cur.rowcount

        cur.execute(
            "DELETE FROM tExercises WHERE ID = %s AND UserID = %s RETURNING ID",
            (exercise_id, user_id),
        )
        deleted = cur.fetchone()
        conn.commit()
        return {
            "deleted_exercise_id": deleted["id"],
            "removed_from_templates": removed_from_templates,
        }
    finally:
        cur.close()
        conn.close()

@app.get(
    "/exercises/{exercise_id}/last-log/{user_id}",
    tags=["3. Egzersizler"],
    summary="Egzersizin kullanıcıdaki son set kaydını getir",
)
def get_last_log(exercise_id: int, user_id: int):
    """
    Kullanıcının ilgili egzersizde en son yaptığı seti (kilo, tekrar, RIR, Progress önerisi) getirir.
    Serbest antrenman sırasında bir hareket seçildiğinde önceki hedefi göstermek için kullanılır.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT ID FROM tExercises WHERE ID = %s AND (UserID IS NULL OR UserID = %s)",
            (exercise_id, user_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı")
        cur.execute(
            """
            SELECT l.ID, l.WorkoutID, l.SetNo, l.Weight, l.RepRangeMin, l.RepRangeMax,
                   l.Rep, l.RIR, l.Progress, w.WorkoutDate
            FROM tLogs l
            JOIN tWorkouts w ON l.WorkoutID = w.ID
            WHERE w.UsersID = %s AND l.ExercisesID = %s
            ORDER BY w.WorkoutDate DESC, l.ID DESC
            LIMIT 1
            """,
            (user_id, exercise_id),
        )
        last = cur.fetchone()
        return last if last else {"message": "Bu egzersiz için önceki kayıt yok"}
    finally:
        cur.close()
        conn.close()


@app.get(
    "/exercises/{exercise_id}/history/{user_id}",
    tags=["3. Egzersizler"],
    summary="Egzersizin kullanıcıdaki tüm gelişim geçmişini getir",
)
def get_exercise_history(
    exercise_id: int,
    user_id: int,
    limit: int = Query(50, ge=1, le=500, description="Getirilecek maksimum set sayısı"),
):
    """
    Belirli bir egzersizde kullanıcının geçmişte yaptığı setleri en yeniden en eskiye döner.
    Mobil uygulamada gelişim grafiği ve geçmiş performans ekranı için kullanılır.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT ID FROM tExercises WHERE ID = %s AND (UserID IS NULL OR UserID = %s)",
            (exercise_id, user_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı")
        cur.execute(
            """
            SELECT l.ID, l.WorkoutID, w.WorkoutName, w.WorkoutDate,
                   l.SetNo, l.Weight, l.RepRangeMin, l.RepRangeMax, l.Rep, l.RIR, l.Progress
            FROM tLogs l
            JOIN tWorkouts w ON l.WorkoutID = w.ID
            WHERE w.UsersID = %s AND l.ExercisesID = %s
            ORDER BY w.WorkoutDate DESC, l.ID DESC
            LIMIT %s
            """,
            (user_id, exercise_id, limit),
        )
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()


# ==============================================================================
# 7. ANTRENMAN ŞABLONLARI (TEMPLATES)
# ==============================================================================
@app.post("/templates", tags=["4. Şablonlar"], summary="Yeni şablon ve egzersizlerini oluştur")
def create_template(template: WorkoutTemplateCreate):
    """
    Tek bir veritabanı işlemi (transaction) içinde önce tWorkoutTemplates başlığını,
    ardından tTemplateExercises satırlarını kaydeder. Herhangi bir kontrolde hata çıkarsa
    yarım kayıt oluşmaz.
    """
    template_name = clean_text(template.template_name, "Şablon adı")

    orders = [ex.exercises_order for ex in template.exercises]
    if len(orders) != len(set(orders)):
        raise HTTPException(status_code=400, detail="Aynı şablonda tekrar eden sıra numarası olamaz")

    for ex in template.exercises:
        if ex.default_min_rep > ex.default_max_rep:
            raise HTTPException(
                status_code=400,
                detail=f"Sıra {ex.exercises_order}: Minimum tekrar, maksimum tekrardan büyük olamaz",
            )

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        # 1. Kullanıcı var mı kontrol et
        cur.execute("SELECT ID FROM tUsers WHERE ID = %s", (template.user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

        # 2. Gönderilen tüm egzersiz ID'leri genel katalogda mı veya bu kullanıcıya mı ait?
        exercise_ids = list({ex.exercise_id for ex in template.exercises})
        if exercise_ids:
            cur.execute(
                """
                SELECT ID FROM tExercises
                WHERE ID = ANY(%s) AND (UserID IS NULL OR UserID = %s)
                """,
                (exercise_ids, template.user_id),
            )
            existing_ids = {row["id"] for row in cur.fetchall()}
            missing_ids = sorted(set(exercise_ids) - existing_ids)
            if missing_ids:
                raise HTTPException(
                    status_code=404,
                    detail=f"Bulunamayan veya erişim yetkiniz olmayan egzersiz ID'leri: {missing_ids}",
                )

        # 3. Şablon başlığını oluştur
        cur.execute(
            """
            INSERT INTO tWorkoutTemplates (UserID, TemplateName)
            VALUES (%s, %s)
            RETURNING ID, UserID, TemplateName
            """,
            (template.user_id, template_name),
        )
        new_template = cur.fetchone()
        template_id = new_template["id"]

        # 4. Şablonun hareketlerini sırayla ekle
        for ex in template.exercises:
            cur.execute(
                """
                INSERT INTO tTemplateExercises (
                    WorkoutTemplateID, ExercisesID, ExercisesOrder,
                    DefaultSets, DefaultMinRep, DefaultMaxRep
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    template_id,
                    ex.exercise_id,
                    ex.exercises_order,
                    ex.default_sets,
                    ex.default_min_rep,
                    ex.default_max_rep,
                ),
            )

        conn.commit()
        return {"template": new_template, "added_exercises": len(template.exercises)}
    finally:
        cur.close()
        conn.close()


@app.get(
    "/templates/user/{user_id}",
    tags=["4. Şablonlar"],
    summary="Kullanıcının tüm şablonlarını getir",
)
def get_user_templates(user_id: int):
    """
    Kullanıcıya ait tüm antrenman şablonlarını ve her şablonun içindeki egzersizleri
    (alt kategori adıyla ve ExercisesOrder sırasıyla) tek seferde döner.
    Not: Statik yol olduğu için '/templates/{template_id}' ucunun üstünde tanımlıdır.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT ID, UserID, TemplateName FROM tWorkoutTemplates WHERE UserID = %s ORDER BY ID",
            (user_id,),
        )
        templates = cur.fetchall()

        for t in templates:
            cur.execute(
                """
                SELECT te.ID, te.ExercisesID, e.ExercisesName,
                    (e.UserID IS NOT NULL) AS is_custom,
                    s.SubCategoryName,
                    te.ExercisesOrder, te.DefaultSets, te.DefaultMinRep, te.DefaultMaxRep
                FROM tTemplateExercises te
                JOIN tExercises e ON te.ExercisesID = e.ID
                JOIN tSubCategories s ON e.CategoryID = s.ID
                WHERE te.WorkoutTemplateID = %s
                ORDER BY te.ExercisesOrder
                """,
                (t["id"],),
            )
            t["exercises"] = cur.fetchall()

        return templates
    finally:
        cur.close()
        conn.close()


@app.get(
    "/templates/{template_id}",
    tags=["4. Şablonlar"],
    summary="Tek bir şablonun detayını getir",
)
def get_template_detail(template_id: int):
    """Belirli bir şablonun başlığını ve içindeki egzersiz listesini döner. Şablon yoksa 404 verir."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT ID, UserID, TemplateName FROM tWorkoutTemplates WHERE ID = %s",
            (template_id,),
        )
        template = cur.fetchone()
        if not template:
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")

        cur.execute(
            """
            SELECT te.ID, te.ExercisesID, e.ExercisesName,
                (e.UserID IS NOT NULL) AS is_custom,
                s.SubCategoryName,
                te.ExercisesOrder, te.DefaultSets, te.DefaultMinRep, te.DefaultMaxRep
            FROM tTemplateExercises te
            JOIN tExercises e ON te.ExercisesID = e.ID
            JOIN tSubCategories s ON e.CategoryID = s.ID
            WHERE te.WorkoutTemplateID = %s
            ORDER BY te.ExercisesOrder
            """,
            (template_id,),
        )
        template["exercises"] = cur.fetchall()
        return template
    finally:
        cur.close()
        conn.close()


@app.patch("/templates/{template_id}", tags=["4. Şablonlar"], summary="Şablon adını güncelle")
def update_template(template_id: int, data: WorkoutTemplateUpdate):
    """Mevcut bir şablonun sadece adını günceller; geçmiş antrenman adlarını etkilemez."""
    template_name = clean_text(data.template_name, "Şablon adı")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            UPDATE tWorkoutTemplates
            SET TemplateName = %s
            WHERE ID = %s
            RETURNING ID, UserID, TemplateName
            """,
            (template_name, template_id),
        )
        updated = cur.fetchone()
        if not updated:
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")
        conn.commit()
        return updated
    finally:
        cur.close()
        conn.close()


@app.delete("/templates/{template_id}", tags=["4. Şablonlar"], summary="Şablonu tamamen sil")
def delete_template(template_id: int):
    """
    Şablonu siler. Veritabanındaki ON DELETE CASCADE kuralı sayesinde tTemplateExercises
    satırları otomatik silinir; geçmiş tWorkouts ve tLogs kayıtları etkilenmez.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("DELETE FROM tWorkoutTemplates WHERE ID = %s RETURNING ID", (template_id,))
        deleted = cur.fetchone()
        if not deleted:
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")
        conn.commit()
        return {"deleted_template_id": deleted["id"]}
    finally:
        cur.close()
        conn.close()


@app.post(
    "/templates/{template_id}/exercises",
    tags=["4. Şablonlar"],
    summary="Mevcut şablona tek egzersiz ekle",
)
def add_exercise_to_template(template_id: int, ex: TemplateExerciseCreate):
    """
    Var olan bir şablona sonradan yeni bir hareket ekler.
    Şablon/egzersiz varlığını, tekrar aralığını ve sıra numarası çakışmasını kontrol eder.
    """
    if ex.default_min_rep > ex.default_max_rep:
        raise HTTPException(status_code=400, detail="Minimum tekrar, maksimum tekrardan büyük olamaz")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID, UserID FROM tWorkoutTemplates WHERE ID = %s", (template_id,))
        template = cur.fetchone()
        if not template:
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")

        cur.execute(
            "SELECT ID FROM tExercises WHERE ID = %s AND (UserID IS NULL OR UserID = %s)",
            (ex.exercise_id, template["userid"]),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı veya erişim yetkiniz yok")

        cur.execute(
            "SELECT ID FROM tTemplateExercises WHERE WorkoutTemplateID = %s AND ExercisesOrder = %s",
            (template_id, ex.exercises_order),
        )
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Bu sıra numarası şablonda zaten dolu")

        cur.execute(
            """
            INSERT INTO tTemplateExercises (
                WorkoutTemplateID, ExercisesID, ExercisesOrder,
                DefaultSets, DefaultMinRep, DefaultMaxRep
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                template_id,
                ex.exercise_id,
                ex.exercises_order,
                ex.default_sets,
                ex.default_min_rep,
                ex.default_max_rep,
            ),
        )
        added = cur.fetchone()
        conn.commit()
        return added
    finally:
        cur.close()
        conn.close()


@app.patch(
    "/templates/{template_id}/exercises/{template_exercise_id}",
    tags=["4. Şablonlar"],
    summary="Şablondaki bir egzersizin ayarlarını güncelle",
)
def update_template_exercise(
    template_id: int,
    template_exercise_id: int,
    data: TemplateExerciseUpdate,
):
    """Şablondaki tek bir hareketin varsayılan set, min/max tekrar veya sıra bilgisini günceller."""
    if all(
        v is None
        for v in (data.exercises_order, data.default_sets, data.default_min_rep, data.default_max_rep)
    ):
        raise HTTPException(status_code=400, detail="Güncellenecek en az bir alan gönderilmelidir")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT ID, ExercisesOrder, DefaultSets, DefaultMinRep, DefaultMaxRep
            FROM tTemplateExercises
            WHERE ID = %s AND WorkoutTemplateID = %s
            """,
            (template_exercise_id, template_id),
        )
        current = cur.fetchone()
        if not current:
            raise HTTPException(status_code=404, detail="Şablon egzersizi bulunamadı")

        new_order = data.exercises_order if data.exercises_order is not None else current["exercisesorder"]
        new_sets = data.default_sets if data.default_sets is not None else current["defaultsets"]
        new_min = data.default_min_rep if data.default_min_rep is not None else current["defaultminrep"]
        new_max = data.default_max_rep if data.default_max_rep is not None else current["defaultmaxrep"]

        if new_min > new_max:
            raise HTTPException(status_code=400, detail="Minimum tekrar, maksimum tekrardan büyük olamaz")

        if new_order != current["exercisesorder"]:
            cur.execute(
                """
                SELECT ID FROM tTemplateExercises
                WHERE WorkoutTemplateID = %s AND ExercisesOrder = %s AND ID != %s
                """,
                (template_id, new_order, template_exercise_id),
            )
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Bu sıra numarası şablonda zaten dolu")

        cur.execute(
            """
            UPDATE tTemplateExercises
            SET ExercisesOrder = %s, DefaultSets = %s, DefaultMinRep = %s, DefaultMaxRep = %s
            WHERE ID = %s AND WorkoutTemplateID = %s
            RETURNING *
            """,
            (new_order, new_sets, new_min, new_max, template_exercise_id, template_id),
        )
        updated = cur.fetchone()
        conn.commit()
        return updated
    finally:
        cur.close()
        conn.close()


@app.delete(
    "/templates/{template_id}/exercises/{template_exercise_id}",
    tags=["4. Şablonlar"],
    summary="Şablondan tek bir egzersizi çıkar",
)
def delete_template_exercise(template_id: int, template_exercise_id: int):
    """Şablonun tamamını silmeden sadece ilgili hareket satırını (tTemplateExercises.ID) kaldırır."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            DELETE FROM tTemplateExercises
            WHERE ID = %s AND WorkoutTemplateID = %s
            RETURNING ID
            """,
            (template_exercise_id, template_id),
        )
        deleted = cur.fetchone()
        if not deleted:
            raise HTTPException(status_code=404, detail="Şablonda bu egzersiz kaydı bulunamadı")
        conn.commit()
        return {"deleted_template_exercise_id": deleted["id"]}
    finally:
        cur.close()
        conn.close()


@app.put(
    "/templates/{template_id}/reorder",
    tags=["4. Şablonlar"],
    summary="Şablondaki egzersizlerin sırasını topluca güncelle",
)
def reorder_template_exercises(template_id: int, payload: TemplateReorderRequest):
    """
    Sürükle-bırak ile hareket yerlerini değiştirirken UNIQUE (WorkoutTemplateID, ExercisesOrder)
    kısıtına takılmadan tüm hareketleri tek işlemde 1'den başlayarak yeniden numaralandırır.
    """
    ordered_ids = payload.ordered_template_exercise_ids
    if len(ordered_ids) != len(set(ordered_ids)):
        raise HTTPException(status_code=400, detail="Listede tekrar eden egzersiz satır ID'si olamaz")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tWorkoutTemplates WHERE ID = %s", (template_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")

        cur.execute(
            "SELECT ID FROM tTemplateExercises WHERE WorkoutTemplateID = %s",
            (template_id,),
        )
        existing_ids = {row["id"] for row in cur.fetchall()}

        if set(ordered_ids) != existing_ids:
            raise HTTPException(
                status_code=400,
                detail="Gönderilen liste şablondaki tüm egzersiz satır ID'lerini eksiksiz içermelidir",
            )

        # Adım 1: UNIQUE çakışmasını önlemek için geçici benzersiz pozitif sıra değerlerine taşı
        cur.execute(
            """
            UPDATE tTemplateExercises
            SET ExercisesOrder = 100000 + ID
            WHERE WorkoutTemplateID = %s
            """,
            (template_id,),
        )

        # Adım 2: Yeni sırayı 1, 2, 3... olarak yaz
        for new_order, te_id in enumerate(ordered_ids, start=1):
            cur.execute(
                """
                UPDATE tTemplateExercises
                SET ExercisesOrder = %s
                WHERE ID = %s AND WorkoutTemplateID = %s
                """,
                (new_order, te_id, template_id),
            )

        conn.commit()
        return {"template_id": template_id, "reordered_count": len(ordered_ids)}
    finally:
        cur.close()
        conn.close()


# ==============================================================================
# 8. ANTRENMANLAR (WORKOUTS)
# ==============================================================================
@app.post("/workouts", tags=["5. Antrenmanlar"], summary="Serbest antrenman başlat")
def create_workout(workout: WorkoutCreate):
    """Şablon kullanmadan manuel adla yeni bir antrenman oturumu (tWorkouts) açar."""
    workout_name = clean_text(workout.workout_name, "Antrenman adı")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tUsers WHERE ID = %s", (workout.user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")

        cur.execute(
            """
            INSERT INTO tWorkouts (UsersID, WorkoutName, WorkoutDate)
            VALUES (%s, %s, (NOW() AT TIME ZONE 'Europe/Istanbul')::date)
            RETURNING ID, UsersID, WorkoutName, WorkoutDate
            """,
            (workout.user_id, workout_name),
        )
        new_workout = cur.fetchone()
        conn.commit()
        return new_workout
    finally:
        cur.close()
        conn.close()


@app.post(
    "/workouts/from-template/{template_id}",
    tags=["5. Antrenmanlar"],
    summary="Şablondan tek tıkla antrenman başlat",
)
def start_workout_from_template(template_id: int):
    """
    Şablon ile antrenman günlüğü arasındaki ana köprü:
    1. Şablonun adını kullanarak bugüne yeni bir tWorkouts kaydı açar (snapshot mantığı).
    2. Şablondaki egzersizleri sırasıyla ve varsayılan set/tekrar hedefleriyle getirir.
    3. Her egzersizin yanına kullanıcının en son yaptığı seti ve Progress hedefini ('last_log') ekler.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT ID, UserID, TemplateName FROM tWorkoutTemplates WHERE ID = %s",
            (template_id,),
        )
        template = cur.fetchone()
        if not template:
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")

        cur.execute(
            """
            INSERT INTO tWorkouts (UsersID, WorkoutName, WorkoutDate)
            VALUES (%s, %s, (NOW() AT TIME ZONE 'Europe/Istanbul')::date)
            RETURNING ID, UsersID, WorkoutName, WorkoutDate
            """,
            (template["userid"], template["templatename"]),
        )
        new_workout = cur.fetchone()

        cur.execute(
            """
            SELECT te.ID AS template_exercise_id, te.ExercisesID, e.ExercisesName,
                (e.UserID IS NOT NULL) AS is_custom,
                s.SubCategoryName, te.ExercisesOrder,
                te.DefaultSets, te.DefaultMinRep, te.DefaultMaxRep
            FROM tTemplateExercises te
            JOIN tExercises e ON te.ExercisesID = e.ID
            JOIN tSubCategories s ON e.CategoryID = s.ID
            WHERE te.WorkoutTemplateID = %s
            ORDER BY te.ExercisesOrder
            """,
            (template_id,),
        )
        exercises = cur.fetchall()

        for ex in exercises:
            cur.execute(
                """
                SELECT l.Weight, l.Rep, l.RIR, l.Progress, w.WorkoutDate
                FROM tLogs l
                JOIN tWorkouts w ON l.WorkoutID = w.ID
                WHERE w.UsersID = %s AND l.ExercisesID = %s
                ORDER BY w.WorkoutDate DESC, l.ID DESC
                LIMIT 1
                """,
                (template["userid"], ex["exercisesid"]),
            )
            ex["last_log"] = cur.fetchone()

        conn.commit()
        return {
            "workout": new_workout,
            "exercises": exercises,
        }
    finally:
        cur.close()
        conn.close()


@app.get(
    "/workouts/user/{user_id}",
    tags=["5. Antrenmanlar"],
    summary="Kullanıcının antrenman geçmişini listele",
)
def get_user_workouts(user_id: int):
    """Kullanıcının geçmişte yaptığı tüm antrenman oturumlarını en yeniden en eskiye sıralar."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT ID, WorkoutName, WorkoutDate
            FROM tWorkouts
            WHERE UsersID = %s
            ORDER BY WorkoutDate DESC, ID DESC
            """,
            (user_id,),
        )
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()


@app.patch("/workouts/{workout_id}", tags=["5. Antrenmanlar"], summary="Antrenman adını güncelle")
def update_workout(workout_id: int, data: WorkoutUpdate):
    """Geçmiş veya aktif bir antrenman oturumunun adını değiştirir."""
    workout_name = clean_text(data.workout_name, "Antrenman adı")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            UPDATE tWorkouts
            SET WorkoutName = %s
            WHERE ID = %s
            RETURNING ID, UsersID, WorkoutName, WorkoutDate
            """,
            (workout_name, workout_id),
        )
        updated = cur.fetchone()
        if not updated:
            raise HTTPException(status_code=404, detail="Antrenman bulunamadı")
        conn.commit()
        return updated
    finally:
        cur.close()
        conn.close()


@app.delete(
    "/workouts/{workout_id}",
    tags=["5. Antrenmanlar"],
    summary="Antrenmanı ve bağlı setlerini sil",
)
def delete_workout(workout_id: int):
    """
    Yanlışlıkla başlatılan veya iptal edilen bir antrenmanı ve ona bağlı tüm tLogs kayıtlarını
    tek transaction içinde güvenli biçimde siler.
    """
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tWorkouts WHERE ID = %s", (workout_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Antrenman bulunamadı")

        cur.execute("DELETE FROM tLogs WHERE WorkoutID = %s", (workout_id,))
        deleted_logs_count = cur.rowcount

        cur.execute("DELETE FROM tWorkouts WHERE ID = %s RETURNING ID", (workout_id,))
        deleted = cur.fetchone()
        conn.commit()
        return {
            "deleted_workout_id": deleted["id"],
            "deleted_logs_count": deleted_logs_count,
        }
    finally:
        cur.close()
        conn.close()


@app.get(
    "/workouts/{workout_id}/logs",
    tags=["5. Antrenmanlar"],
    summary="Bir antrenmandaki tüm set kayıtlarını getir",
)
def get_workout_logs(workout_id: int):
    """Belirli bir antrenman oturumunda kaydedilmiş tüm setleri egzersiz adlarıyla birlikte döner."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tWorkouts WHERE ID = %s", (workout_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Antrenman bulunamadı")

        cur.execute(
            """
            SELECT l.*, e.ExercisesName
            FROM tLogs l
            JOIN tExercises e ON l.ExercisesID = e.ID
            WHERE l.WorkoutID = %s
            ORDER BY l.ID
            """,
            (workout_id,),
        )
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()


# ==============================================================================
# 9. SET KAYITLARI VE PROGRESSIVE OVERLOAD MOTORU (LOGS)
# ==============================================================================
@app.post(
    "/logs",
    tags=["6. Set Kayıtları (Logs)"],
    summary="Set kaydet ve sonraki hafta hedefini hesapla",
)
def add_log(log: LogCreate):
    """
    Antrenman sırasında yapılan seti kaydeder ve algoritmayı tetikler:
    1. Tekrar aralığı, antrenman ve egzersiz geçerliliğini doğrular.
    2. Alt/üst vücut artış adımını belirleyip algoritma.py motorunu çalıştırır.
    3. Ana plan ve varsa ara plaka alternatif planını tLogs.Progress alanına yazar.
    """
    if log.rep_range_min > log.rep_range_max:
        raise HTTPException(status_code=400, detail="Minimum tekrar, maksimum tekrardan büyük olamaz")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID, UsersID FROM tWorkouts WHERE ID = %s", (log.workout_id,))
        workout = cur.fetchone()
        if not workout:
            raise HTTPException(status_code=404, detail="Antrenman bulunamadı")

        cur.execute(
            "SELECT ID FROM tExercises WHERE ID = %s AND (UserID IS NULL OR UserID = %s)",
            (log.exercise_id, workout["usersid"]),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı veya erişim yetkiniz yok")

        plan, progress_text = compute_progress_plan(
            cur=cur,
            exercise_id=log.exercise_id,
            weight=log.weight,
            min_rep=log.rep_range_min,
            max_rep=log.rep_range_max,
            rep=log.rep,
            rir=log.rir,
        )

        cur.execute(
            """
            INSERT INTO tLogs (
                WorkoutID, ExercisesID, SetNo, Weight,
                RepRangeMin, RepRangeMax, Rep, RIR, Progress
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                log.workout_id,
                log.exercise_id,
                log.set_no,
                log.weight,
                log.rep_range_min,
                log.rep_range_max,
                log.rep,
                log.rir,
                progress_text,
            ),
        )
        new_log = cur.fetchone()
        conn.commit()

        return {
            "log": new_log,
            "next_set_plan": plan,
        }
    finally:
        cur.close()
        conn.close()


@app.patch(
    "/logs/{log_id}",
    tags=["6. Set Kayıtları (Logs)"],
    summary="Hatalı girilen seti düzelt ve Progress hedefini yeniden hesapla",
)
def update_log(log_id: int, data: LogUpdate):
    """
    Yanlış girilen kilo, tekrar, hedef aralık veya RIR değerini düzeltir.
    Yeni değerlerle algoritma.py motorunu tekrar çalıştırarak tLogs.Progress alanını da günceller.
    """
    if all(
        v is None
        for v in (data.set_no, data.weight, data.rep, data.rep_range_min, data.rep_range_max, data.rir)
    ):
        raise HTTPException(status_code=400, detail="Güncellenecek en az bir alan gönderilmelidir")

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT * FROM tLogs WHERE ID = %s", (log_id,))
        current = cur.fetchone()
        if not current:
            raise HTTPException(status_code=404, detail="Set kaydı bulunamadı")

        new_set_no = data.set_no if data.set_no is not None else current["setno"]
        new_weight = data.weight if data.weight is not None else current["weight"]
        new_rep = data.rep if data.rep is not None else current["rep"]
        new_min = data.rep_range_min if data.rep_range_min is not None else current["reprangemin"]
        new_max = data.rep_range_max if data.rep_range_max is not None else current["reprangemax"]
        new_rir = data.rir if data.rir is not None else current["rir"]

        if new_min > new_max:
            raise HTTPException(status_code=400, detail="Minimum tekrar, maksimum tekrardan büyük olamaz")

        plan, progress_text = compute_progress_plan(
            cur=cur,
            exercise_id=current["exercisesid"],
            weight=new_weight,
            min_rep=new_min,
            max_rep=new_max,
            rep=new_rep,
            rir=new_rir,
        )

        cur.execute(
            """
            UPDATE tLogs
            SET SetNo = %s, Weight = %s, RepRangeMin = %s, RepRangeMax = %s,
                Rep = %s, RIR = %s, Progress = %s
            WHERE ID = %s
            RETURNING *
            """,
            (new_set_no, new_weight, new_min, new_max, new_rep, new_rir, progress_text, log_id),
        )
        updated_log = cur.fetchone()
        conn.commit()

        return {
            "log": updated_log,
            "next_set_plan": plan,
        }
    finally:
        cur.close()
        conn.close()


@app.delete(
    "/logs/{log_id}",
    tags=["6. Set Kayıtları (Logs)"],
    summary="Hatalı veya mükerrer set kaydını sil",
)
def delete_log(log_id: int):
    """Yanlışlıkla kaydedilen tek bir set satırını tLogs tablosundan kaldırır."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("DELETE FROM tLogs WHERE ID = %s RETURNING ID", (log_id,))
        deleted = cur.fetchone()
        if not deleted:
            raise HTTPException(status_code=404, detail="Set kaydı bulunamadı")
        conn.commit()
        return {"deleted_log_id": deleted["id"]}
    finally:
        cur.close()
        conn.close()

# ==============================================================================
# 10. MAĞAZA YASAL VE DESTEK SAYFALARI (PRIVACY POLICY & SUPPORT / DATA DELETION)
# ==============================================================================
_LEGAL_PAGE_STYLE = """
    body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        max-width: 760px;
        margin: 0 auto;
        padding: 32px 20px;
        line-height: 1.65;
        color: #1f2937;
        background: #f9fafb;
    }
    .card {
        background: #ffffff;
        border-radius: 12px;
        padding: 28px;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
    }
    h1 { margin-top: 0; color: #111827; font-size: 1.6rem; }
    h2 { margin-top: 24px; color: #111827; font-size: 1.15rem; }
    hr { border: none; border-top: 1px solid #e5e7eb; margin: 28px 0; }
    a { color: #2563eb; }
    .muted { color: #6b7280; font-size: 0.9rem; }
"""


@app.get("/privacy", response_class=HTMLResponse, include_in_schema=False)
def privacy_policy():
    """App Store ve Google Play için Gizlilik Politikası (TR + EN)."""
    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{APP_NAME} — Gizlilik Politikası / Privacy Policy</title>
    <style>{_LEGAL_PAGE_STYLE}</style>
</head>
<body>
    <div class="card">
        <h1>{APP_NAME} — Gizlilik Politikası</h1>
        <p class="muted">Son güncelleme: Aralık 2026</p>

        <h2>1. Toplanan Veriler</h2>
        <p>Uygulama yalnızca antrenman takibi ve ilerleme (progressive overload) hesaplamaları için girdiğiniz şu verileri saklar:</p>
        <ul>
            <li>Profil bilgileri: Ad, soyad, doğum tarihi ve vücut ağırlığı.</li>
            <li>Antrenman verileri: Oluşturduğunuz şablonlar, özel egzersizler, set ağırlıkları, tekrar sayıları ve RIR kayıtları.</li>
        </ul>

        <h2>2. Verilerin Kullanımı ve Paylaşımı</h2>
        <p>Verileriniz yalnızca uygulamanın temel işlevlerini sunmak amacıyla kullanılır. Üçüncü taraflarla satılmaz, reklam amaçlı paylaşılmaz ve kullanıcı takibi (tracking) yapılmaz.</p>

        <h2>3. Veri Saklama ve Silme</h2>
        <p>Tüm verilerinizi dilediğiniz zaman uygulama içindeki <strong>Profil / Ayarlar &rarr; Profilimi ve Tüm Verilerimi Sil</strong> seçeneğiyle anında ve kalıcı olarak silebilirsiniz. Uygulamayı sildiyseniz <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a> adresinden silme talebi gönderebilirsiniz.</p>

        <h2>4. İletişim</h2>
        <p>Gizlilikle ilgili sorularınız için: <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a></p>

        <hr />

        <h1>{APP_NAME} — Privacy Policy</h1>
        <p class="muted">Last updated: December 2026</p>

        <h2>1. Data We Collect</h2>
        <p>The app only stores the information you enter to provide workout tracking and progressive overload calculations:</p>
        <ul>
            <li>Profile information: First name, last name, date of birth, and body weight.</li>
            <li>Workout data: Custom exercises, workout templates, logged sets, weights, reps, and RIR values.</li>
        </ul>

        <h2>2. How We Use &amp; Share Data</h2>
        <p>Your data is used solely for app functionality. We do not sell your data, share it with third-party advertisers, or track you across apps or websites.</p>

        <h2>3. Data Retention &amp; Deletion</h2>
        <p>You can permanently delete your profile and all associated workout data at any time directly inside the app via <strong>Profile / Settings &rarr; Delete Profile &amp; All Data</strong>. Alternatively, you may request deletion by emailing <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a>.</p>

        <h2>4. Contact</h2>
        <p>For any privacy questions, contact us at <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a>.</p>
    </div>
</body>
</html>"""


@app.get("/support", response_class=HTMLResponse, include_in_schema=False)
def support_page():
    """App Store Destek URL'i ve Google Play Veri Silme URL'i sayfası (TR + EN)."""
    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{APP_NAME} — Destek ve Veri Silme / Support &amp; Data Deletion</title>
    <style>{_LEGAL_PAGE_STYLE}</style>
</head>
<body>
    <div class="card">
        <h1>{APP_NAME} — Destek ve Veri Silme</h1>

        <h2>Destek / İletişim</h2>
        <p>Hata bildirimi, öneri veya teknik destek için bizimle e-posta üzerinden iletişime geçebilirsiniz:<br />
        <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a></p>

        <h2>Hesap ve Tüm Verileri Silme</h2>
        <p>Uygulamadaki profilinizi ve tüm antrenman geçmişinizi şu adımlarla kalıcı olarak silebilirsiniz:</p>
        <ol>
            <li>Uygulamayı açın ve <strong>Profil / Ayarlar</strong> ekranına gidin.</li>
            <li><strong>"Profilimi ve Tüm Verilerimi Sil"</strong> butonuna dokunun ve onaylayın.</li>
            <li>Profiliniz, şablonlarınız, özel egzersizleriniz ve tüm set kayıtlarınız sunucudan anında ve geri döndürülemez şekilde silinir (saklama süresi: 0 gün).</li>
        </ol>
        <p>Uygulamayı cihazınızdan kaldırdıysanız ad-soyad ve kayıtlı bilgilerinizi <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a> adresine ileterek silme talebinde bulunabilirsiniz.</p>

        <hr />

        <h1>{APP_NAME} — Support &amp; Data Deletion</h1>

        <h2>Contact &amp; Support</h2>
        <p>For bug reports, feedback, or technical support, please email us at:<br />
        <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a></p>

        <h2>How to Delete Your Data</h2>
        <ol>
            <li>Open the {APP_NAME} app and go to <strong>Profile / Settings</strong>.</li>
            <li>Tap <strong>"Delete Profile &amp; All Data"</strong> and confirm.</li>
            <li>Your profile, workout templates, custom exercises, and all workout logs are immediately and permanently deleted from our servers (retention period: 0 days).</li>
        </ol>
        <p>If you no longer have access to the app, email <a href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a> to request manual deletion.</p>
    </div>
</body>
</html>"""