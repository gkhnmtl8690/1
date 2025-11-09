from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from bson import ObjectId
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from io import BytesIO

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Helper function to convert ObjectId to string
def objectid_to_str(obj):
    if isinstance(obj, ObjectId):
        return str(obj)
    return obj

# Define Models
class School(BaseModel):
    name: str

class SchoolResponse(BaseModel):
    id: str
    name: str
    createdAt: datetime

class Class(BaseModel):
    schoolId: str
    name: str

class ClassResponse(BaseModel):
    id: str
    schoolId: str
    name: str
    createdAt: datetime

class Student(BaseModel):
    classId: str
    schoolNumber: str
    fullName: str

class StudentResponse(BaseModel):
    id: str
    classId: str
    schoolNumber: str
    fullName: str
    createdAt: datetime

class BulkStudentsRequest(BaseModel):
    classId: str
    students: List[dict]  # [{schoolNumber, fullName}]

class WeeklyRecord(BaseModel):
    studentId: str
    mark: str  # '+', '-', 'G'

class WeeklySaveRequest(BaseModel):
    classId: str
    weekDate: str  # ISO date string
    records: List[WeeklyRecord]

class ReportRequest(BaseModel):
    classId: str
    semester: str  # '1. DÖNEM' or '2. DÖNEM'
    gradeType: str  # '1. DERS ETKİNLİK NOTU' or '2. DERS ETKİNLİK NOTU'

# ==================== SCHOOL ENDPOINTS ====================
@api_router.post("/schools", response_model=SchoolResponse)
async def create_school(school: School):
    school_dict = {
        "name": school.name,
        "createdAt": datetime.utcnow()
    }
    result = await db.schools.insert_one(school_dict)
    school_dict["id"] = str(result.inserted_id)
    school_dict["_id"] = result.inserted_id
    return SchoolResponse(
        id=str(result.inserted_id),
        name=school_dict["name"],
        createdAt=school_dict["createdAt"]
    )

@api_router.get("/schools", response_model=List[SchoolResponse])
async def get_schools():
    schools = await db.schools.find().sort("createdAt", -1).to_list(1000)
    return [
        SchoolResponse(
            id=str(school["_id"]),
            name=school["name"],
            createdAt=school["createdAt"]
        )
        for school in schools
    ]

@api_router.delete("/schools/{school_id}")
async def delete_school(school_id: str):
    try:
        # Delete school
        result = await db.schools.delete_one({"_id": ObjectId(school_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Okul bulunamadı")
        
        # Delete all related classes
        classes = await db.classes.find({"schoolId": school_id}).to_list(1000)
        class_ids = [str(c["_id"]) for c in classes]
        
        # Delete all related students
        if class_ids:
            await db.students.delete_many({"classId": {"$in": class_ids}})
            # Delete all related weekly records
            await db.weekly_records.delete_many({"classId": {"$in": class_ids}})
        
        # Delete classes
        await db.classes.delete_many({"schoolId": school_id})
        
        return {"message": "Okul ve ilgili tüm veriler silindi"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ==================== CLASS ENDPOINTS ====================
@api_router.post("/classes", response_model=ClassResponse)
async def create_class(class_data: Class):
    class_dict = {
        "schoolId": class_data.schoolId,
        "name": class_data.name,
        "createdAt": datetime.utcnow()
    }
    result = await db.classes.insert_one(class_dict)
    return ClassResponse(
        id=str(result.inserted_id),
        schoolId=class_dict["schoolId"],
        name=class_dict["name"],
        createdAt=class_dict["createdAt"]
    )

@api_router.get("/classes", response_model=List[ClassResponse])
async def get_classes(schoolId: str):
    classes = await db.classes.find({"schoolId": schoolId}).sort("createdAt", -1).to_list(1000)
    return [
        ClassResponse(
            id=str(c["_id"]),
            schoolId=c["schoolId"],
            name=c["name"],
            createdAt=c["createdAt"]
        )
        for c in classes
    ]

@api_router.delete("/classes/{class_id}")
async def delete_class(class_id: str):
    try:
        # Delete class
        result = await db.classes.delete_one({"_id": ObjectId(class_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Sınıf bulunamadı")
        
        # Delete all related students
        await db.students.delete_many({"classId": class_id})
        
        # Delete all related weekly records
        await db.weekly_records.delete_many({"classId": class_id})
        
        return {"message": "Sınıf ve ilgili tüm veriler silindi"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ==================== STUDENT ENDPOINTS ====================
@api_router.post("/students", response_model=StudentResponse)
async def create_student(student: Student):
    student_dict = {
        "classId": student.classId,
        "schoolNumber": student.schoolNumber,
        "fullName": student.fullName,
        "createdAt": datetime.utcnow()
    }
    result = await db.students.insert_one(student_dict)
    return StudentResponse(
        id=str(result.inserted_id),
        classId=student_dict["classId"],
        schoolNumber=student_dict["schoolNumber"],
        fullName=student_dict["fullName"],
        createdAt=student_dict["createdAt"]
    )

@api_router.post("/students/bulk")
async def create_bulk_students(data: BulkStudentsRequest):
    students_to_insert = []
    for student_data in data.students:
        students_to_insert.append({
            "classId": data.classId,
            "schoolNumber": student_data["schoolNumber"],
            "fullName": student_data["fullName"],
            "createdAt": datetime.utcnow()
        })
    
    if students_to_insert:
        await db.students.insert_many(students_to_insert)
    
    return {"message": f"{len(students_to_insert)} öğrenci eklendi"}

@api_router.get("/students", response_model=List[StudentResponse])
async def get_students(classId: str):
    students = await db.students.find({"classId": classId}).sort("schoolNumber", 1).to_list(1000)
    return [
        StudentResponse(
            id=str(s["_id"]),
            classId=s["classId"],
            schoolNumber=s["schoolNumber"],
            fullName=s["fullName"],
            createdAt=s["createdAt"]
        )
        for s in students
    ]

@api_router.delete("/students/{student_id}")
async def delete_student(student_id: str):
    try:
        result = await db.students.delete_one({"_id": ObjectId(student_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Öğrenci bulunamadı")
        
        # Delete all related weekly records
        await db.weekly_records.delete_many({"studentId": student_id})
        
        return {"message": "Öğrenci silindi"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ==================== WEEKLY RECORDS ENDPOINTS ====================
@api_router.post("/weekly-records")
async def save_weekly_records(data: WeeklySaveRequest):
    # Delete existing records for this week and class
    await db.weekly_records.delete_many({
        "classId": data.classId,
        "weekDate": data.weekDate
    })
    
    # Insert new records
    records_to_insert = []
    for record in data.records:
        records_to_insert.append({
            "classId": data.classId,
            "studentId": record.studentId,
            "weekDate": data.weekDate,
            "mark": record.mark,
            "createdAt": datetime.utcnow()
        })
    
    if records_to_insert:
        await db.weekly_records.insert_many(records_to_insert)
    
    return {"message": "Haftalık kayıt başarıyla kaydedildi"}

@api_router.get("/weekly-records")
async def get_weekly_records(classId: str):
    records = await db.weekly_records.find({"classId": classId}).to_list(10000)
    return [
        {
            "id": str(r["_id"]),
            "classId": r["classId"],
            "studentId": r["studentId"],
            "weekDate": r["weekDate"],
            "mark": r["mark"],
            "createdAt": r["createdAt"]
        }
        for r in records
    ]

# ==================== SCORES ENDPOINT ====================
@api_router.get("/students/scores/{class_id}")
async def get_student_scores(class_id: str):
    students = await db.students.find({"classId": class_id}).sort("schoolNumber", 1).to_list(1000)
    
    result = []
    for student in students:
        student_id = str(student["_id"])
        # Get all records for this student
        records = await db.weekly_records.find({"studentId": student_id}).to_list(10000)
        
        # Calculate score: start with 100, subtract 5 for each '-'
        score = 100
        minus_count = sum(1 for r in records if r["mark"] == "-")
        score -= (minus_count * 5)
        
        result.append({
            "id": student_id,
            "schoolNumber": student["schoolNumber"],
            "fullName": student["fullName"],
            "totalScore": score,
            "plusCount": sum(1 for r in records if r["mark"] == "+"),
            "minusCount": minus_count,
            "absentCount": sum(1 for r in records if r["mark"] == "G")
        })
    
    return result

# ==================== REPORT GENERATION ====================
@api_router.post("/reports/generate")
async def generate_report(data: ReportRequest):
    try:
        # Get class and school info
        class_info = await db.classes.find_one({"_id": ObjectId(data.classId)})
        if not class_info:
            raise HTTPException(status_code=404, detail="Sınıf bulunamadı")
        
        school_info = await db.schools.find_one({"_id": ObjectId(class_info["schoolId"])})
        if not school_info:
            raise HTTPException(status_code=404, detail="Okul bulunamadı")
        
        # Get all students
        students = await db.students.find({"classId": data.classId}).sort("schoolNumber", 1).to_list(1000)
        
        # Get all weekly records for this class
        records = await db.weekly_records.find({"classId": data.classId}).to_list(10000)
        
        # Organize records by week
        weeks = sorted(list(set([r["weekDate"] for r in records])))
        
        # Create Word document
        doc = Document()
        
        # Set page to landscape for better table fit
        section = doc.sections[0]
        section.page_width = Inches(11.69)  # A4 landscape width
        section.page_height = Inches(8.27)  # A4 landscape height
        
        # Add title
        title = doc.add_paragraph()
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = title.add_run(
            f"2025-2026 EĞİTİM ÖĞRETİM YILI\n"
            f"{school_info['name'].upper()} MÜZİK DERSİ\n"
            f"{class_info['name'].upper()}\n"
            f"{data.semester}\n"
            f"{data.gradeType}"
        )
        run.bold = True
        run.font.size = Pt(12)
        
        doc.add_paragraph()  # Space
        
        # Create table
        num_cols = 3 + len(weeks) + 1  # Okul No + İsim + Weeks + Toplam Not
        table = doc.add_table(rows=1, cols=num_cols)
        table.style = 'Light Grid Accent 1'
        
        # Header row
        header_cells = table.rows[0].cells
        header_cells[0].text = 'Okul No'
        header_cells[1].text = 'İsim Soyisim'
        
        for i, week in enumerate(weeks):
            header_cells[2 + i].text = f'Hafta {i+1}'
        
        header_cells[-1].text = 'Toplam Not'
        
        # Make header bold
        for cell in header_cells:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run.bold = True
        
        # Add student rows
        for student in students:
            student_id = str(student["_id"])
            row_cells = table.add_row().cells
            
            row_cells[0].text = student["schoolNumber"]
            row_cells[1].text = student["fullName"]
            
            # Get student records by week
            student_records = [r for r in records if r["studentId"] == student_id]
            
            minus_count = 0
            for i, week in enumerate(weeks):
                week_record = next((r for r in student_records if r["weekDate"] == week), None)
                if week_record:
                    row_cells[2 + i].text = week_record["mark"]
                    if week_record["mark"] == "-":
                        minus_count += 1
                else:
                    row_cells[2 + i].text = ""
            
            # Calculate total score
            total_score = 100 - (minus_count * 5)
            row_cells[-1].text = str(total_score)
        
        # Save to BytesIO
        file_stream = BytesIO()
        doc.save(file_stream)
        file_stream.seek(0)
        
        # Return as downloadable file
        # Use ASCII-safe filename to avoid encoding issues
        import urllib.parse
        safe_school_name = urllib.parse.quote(school_info['name'].encode('utf-8'))
        safe_class_name = urllib.parse.quote(class_info['name'].encode('utf-8'))
        safe_semester = urllib.parse.quote(data.semester.encode('utf-8'))
        filename = f"Rapor_{safe_school_name}_{safe_class_name}_{safe_semester}.docx"
        
        return StreamingResponse(
            file_stream,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f"attachment; filename*=UTF-8''{filename}"}
        )
    
    except Exception as e:
        logger.error(f"Report generation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
