from datetime import date
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from database import get_db_connection
from algoritma import calculate_next_set

app = FastAPI(title="Progressive Overload API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class UserCreate(BaseModel):
    first_name: str
    surname: str
    birthday: date
    body_weight: float

class WorkoutCreate(BaseModel):
    user_id: int
    workout_name: str

class LogCreate(BaseModel):
    workout_id: int
    exercise_id: int
    set_no: int
    weight: float
    rep: int
    rep_range_min: int
    rep_range_max: int
    rir: int

@app.get("/")
def health_check():
    return {"status": "ok", "message": "Progressive Overload API çalışıyor"}

@app.post("/users")
def create_user(user: UserCreate):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            INSERT INTO tUsers (FirstName, SurName, BirthDay, BodyWeight)
            VALUES (%s, %s, %s, %s)
            RETURNING ID, FirstName, SurName, BirthDay, BodyWeight
            """,
            (user.first_name, user.surname, user.birthday, user.body_weight),
        )
        new_user = cur.fetchone()
        conn.commit()
        return new_user
    finally:
        cur.close()
        conn.close()

@app.get("/users/{user_id}")
def get_user(user_id: int):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT * FROM tUsers WHERE ID = %s", (user_id,))
        user = cur.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
        return user
    finally:
        cur.close()
        conn.close()

@app.get("/categories")
def get_categories():
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("""
            SELECT s.ID AS sub_id, s.SubCategoryName, m.ID AS main_id, m.MainCategoryName
            FROM tSubCategories s
            JOIN tMainCategories m ON s.MainCategoryID = m.ID
            ORDER BY m.ID, s.ID
        """)
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()

@app.get("/exercises")
def get_exercises(
    main_category_id: Optional[int] = None,
    category_id: Optional[int] = None,
    search: Optional[str] = None,
):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        query = """
            SELECT e.ID, e.CategoryID, e.ExercisesName,
                   s.SubCategoryName, s.MainCategoryID
            FROM tExercises e
            JOIN tSubCategories s ON e.CategoryID = s.ID
            WHERE 1=1
        """
        params = []
        if main_category_id:
            query += " AND s.MainCategoryID = %s"
            params.append(main_category_id)
        if category_id:
            query += " AND e.CategoryID = %s"
            params.append(category_id)
        if search:
            query += " AND e.ExercisesName ILIKE %s"
            params.append(f"%{search}%")
        query += " ORDER BY e.ExercisesName"
        cur.execute(query, params)
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()

@app.post("/workouts")
def create_workout(workout: WorkoutCreate):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            INSERT INTO tWorkouts (UsersID, WorkoutName)
            VALUES (%s, %s)
            RETURNING ID, UsersID, WorkoutName, WorkoutDate
            """,
            (workout.user_id, workout.workout_name),
        )
        new_workout = cur.fetchone()
        conn.commit()
        return new_workout
    finally:
        cur.close()
        conn.close()

@app.get("/workouts/user/{user_id}")
def get_user_workouts(user_id: int):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT ID, WorkoutName, WorkoutDate
            FROM tWorkouts
            WHERE UsersID = %s
            ORDER BY WorkoutDate DESC
            """,
            (user_id,),
        )
        return cur.fetchall()
    finally:
        cur.close()
        conn.close()

@app.get("/exercises/{exercise_id}/last-log/{user_id}")
def get_last_log(exercise_id: int, user_id: int):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT l.Weight, l.Rep, l.RIR, l.Progress, w.WorkoutDate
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

@app.post("/logs")
def add_log(log: LogCreate):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        # 1. Antrenman var mı kontrol et
        cur.execute("SELECT ID FROM tWorkouts WHERE ID = %s", (log.workout_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Antrenman bulunamadı")

        # 2. Egzersizin ana kategorisini çek (Alt vücut mu üst vücut mu?)
        cur.execute(
            """
            SELECT m.MainCategoryName
            FROM tExercises e
            JOIN tSubCategories s ON e.CategoryID = s.ID
            JOIN tMainCategories m ON s.MainCategoryID = m.ID
            WHERE e.ID = %s
            """,
            (log.exercise_id,),
        )
        ex_info = cur.fetchone()
        if not ex_info:
            raise HTTPException(status_code=404, detail="Egzersiz bulunamadı")

        is_lower_body = ex_info["maincategoryname"] == "Leg Workouts"

        # 3. Senin algoritmanı çalıştır
        plan = calculate_next_set(
            current_weight=log.weight,
            min_rep=log.rep_range_min,
            max_rep=log.rep_range_max,
            actual_reps=log.rep,
            rir=log.rir,
            is_lower_body=is_lower_body,
        )
        progress_text = plan["primary_plan"]["message"]
        if "alternative_plan" in plan:
            progress_text += f" | {plan['alternative_plan']['message']}"

        # 4. Veritabanına kaydet
        cur.execute(
            """
            INSERT INTO tLogs (WorkoutID, ExercisesID, SetNo, Weight, RepRangeMin, RepRangeMax, Rep, RIR, Progress)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                log.workout_id, log.exercise_id, log.set_no, log.weight,
                log.rep_range_min, log.rep_range_max, log.rep, log.rir, progress_text
            ),
        )
        new_log = cur.fetchone()
        conn.commit()

        # 5. Hem kaydedilen seti hem de alternatif plan dahil tüm öneriyi dön
        return {
            "log": new_log,
            "next_set_plan": plan
        }
    finally:
        cur.close()
        conn.close()

@app.get("/workouts/{workout_id}/logs")
def get_workout_logs(workout_id: int):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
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

# --- Antrenman Şablonları (Templates) ---
class TemplateExerciseCreate(BaseModel):
    exercise_id: int
    exercises_order: int
    default_sets: int
    default_min_rep: int
    default_max_rep: int

class WorkoutTemplateCreate(BaseModel):
    user_id: int
    template_name: str
    exercises: list[TemplateExerciseCreate]

# 9. Yeni Antrenman Şablonu + Egzersizlerini Oluştur
@app.post("/templates")
def create_template(template: WorkoutTemplateCreate):
    orders = [ex.exercises_order for ex in template.exercises]
    if len(orders) != len(set(orders)):
        raise HTTPException(status_code=400, detail="Aynı şablonda tekrar eden sıra numarası olamaz")
    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute(
            """
            INSERT INTO tWorkoutTemplates (UserID, TemplateName)
            VALUES (%s, %s)
            RETURNING ID, UserID, TemplateName
            """,
            (template.user_id, template.template_name),
        )
        new_template = cur.fetchone()
        template_id = new_template["id"]
        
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
                    template_id, ex.exercise_id, ex.exercises_order,
                    ex.default_sets, ex.default_min_rep, ex.default_max_rep
                ),
            )

        conn.commit()
        return {"template": new_template, "added_exercises": len(template.exercises)}
    finally:
        cur.close()
        conn.close()

# 10. Kullanıcının Şablonlarını ve İçindeki Egzersizleri Getir
@app.get("/templates/user/{user_id}")
def get_user_templates(user_id: int):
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
                SELECT te.ID, te.ExercisesID, e.ExercisesName, te.ExercisesOrder,
                       te.DefaultSets, te.DefaultMinRep, te.DefaultMaxRep
                FROM tTemplateExercises te
                JOIN tExercises e ON te.ExercisesID = e.ID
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

# 10b. Tek Bir Şablonun Detayını ve Egzersizlerini Getir
@app.get("/templates/{template_id}")
def get_template_detail(template_id: int):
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
            SELECT te.ID, te.ExercisesID, e.ExercisesName, s.SubCategoryName,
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

# 11. Mevcut Şablona Tek Egzersiz Ekle
@app.post("/templates/{template_id}/exercises")
def add_exercise_to_template(template_id: int, ex: TemplateExerciseCreate):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute("SELECT ID FROM tWorkoutTemplates WHERE ID = %s", (template_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")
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
                template_id, ex.exercise_id, ex.exercises_order,
                ex.default_sets, ex.default_min_rep, ex.default_max_rep
            ),
        )
        added = cur.fetchone()
        conn.commit()
        return added
    finally:
        cur.close()
        conn.close()

# 12. Şablon Sil (Bağlı egzersiz satırları CASCADE ile otomatik silinir)
@app.delete("/templates/{template_id}")
def delete_template(template_id: int):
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

# 13. Şablondan Tek Tıkla Antrenman Başlat (Geçen Haftanın Hedefleriyle Birlikte)
@app.post("/workouts/from-template/{template_id}")
def start_workout_from_template(template_id: int):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        # 1. Şablonu bul
        cur.execute(
            "SELECT ID, UserID, TemplateName FROM tWorkoutTemplates WHERE ID = %s",
            (template_id,),
        )
        template = cur.fetchone()
        if not template:
            raise HTTPException(status_code=404, detail="Şablon bulunamadı")

        # 2. Şablonun adını kullanarak bugünün antrenmanını (tWorkouts) otomatik aç
        cur.execute(
            """
            INSERT INTO tWorkouts (UsersID, WorkoutName)
            VALUES (%s, %s)
            RETURNING ID, UsersID, WorkoutName, WorkoutDate
            """,
            (template["userid"], template["templatename"]),
        )
        new_workout = cur.fetchone()

        # 3. Şablondaki egzersizleri sırasıyla getir
        cur.execute(
            """
            SELECT te.ExercisesID, e.ExercisesName, te.ExercisesOrder,
                   te.DefaultSets, te.DefaultMinRep, te.DefaultMaxRep
            FROM tTemplateExercises te
            JOIN tExercises e ON te.ExercisesID = e.ID
            WHERE te.WorkoutTemplateID = %s
            ORDER BY te.ExercisesOrder
            """,
            (template_id,),
        )
        exercises = cur.fetchall()

        # 4. Her egzersizin yanına kullanıcının en son yaptığı seti ve Progress mesajını ekle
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
