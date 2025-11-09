#!/usr/bin/env python3
"""
Öğrenci Takip Uygulaması Backend Test Suite
Tests all backend APIs for the student tracking application
"""

import requests
import json
import sys
from datetime import datetime, timedelta
import os

# Get backend URL from environment
BACKEND_URL = "https://schoolflow-33.preview.emergentagent.com/api"

class StudentTrackingAPITest:
    def __init__(self):
        self.base_url = BACKEND_URL
        self.test_data = {}
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })
        
    def log(self, message, level="INFO"):
        """Log test messages"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")
        
    def test_connection(self):
        """Test basic connection to backend"""
        try:
            response = self.session.get(f"{self.base_url}/schools")
            self.log(f"Backend connection test - Status: {response.status_code}")
            return response.status_code in [200, 404]  # 404 is OK if no schools exist
        except Exception as e:
            self.log(f"Backend connection failed: {str(e)}", "ERROR")
            return False
    
    def test_school_management(self):
        """Test school CRUD operations"""
        self.log("=== Testing School Management ===")
        
        # Test 1: Create school
        school_data = {
            "name": "Atatürk İlkokulu"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/schools", json=school_data)
            self.log(f"POST /schools - Status: {response.status_code}")
            
            if response.status_code == 200:
                school = response.json()
                self.test_data['school_id'] = school['id']
                self.log(f"School created successfully: {school['name']} (ID: {school['id']})")
            else:
                self.log(f"Failed to create school: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"School creation error: {str(e)}", "ERROR")
            return False
        
        # Test 2: Get all schools
        try:
            response = self.session.get(f"{self.base_url}/schools")
            self.log(f"GET /schools - Status: {response.status_code}")
            
            if response.status_code == 200:
                schools = response.json()
                self.log(f"Retrieved {len(schools)} schools")
                if len(schools) > 0:
                    self.log(f"First school: {schools[0]['name']}")
            else:
                self.log(f"Failed to get schools: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Get schools error: {str(e)}", "ERROR")
            return False
        
        return True
    
    def test_class_management(self):
        """Test class CRUD operations"""
        self.log("=== Testing Class Management ===")
        
        if 'school_id' not in self.test_data:
            self.log("No school ID available for class testing", "ERROR")
            return False
        
        # Test 1: Create class
        class_data = {
            "schoolId": self.test_data['school_id'],
            "name": "5-A Sınıfı"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/classes", json=class_data)
            self.log(f"POST /classes - Status: {response.status_code}")
            
            if response.status_code == 200:
                class_obj = response.json()
                self.test_data['class_id'] = class_obj['id']
                self.log(f"Class created successfully: {class_obj['name']} (ID: {class_obj['id']})")
            else:
                self.log(f"Failed to create class: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Class creation error: {str(e)}", "ERROR")
            return False
        
        # Test 2: Get classes for school
        try:
            response = self.session.get(f"{self.base_url}/classes?schoolId={self.test_data['school_id']}")
            self.log(f"GET /classes?schoolId - Status: {response.status_code}")
            
            if response.status_code == 200:
                classes = response.json()
                self.log(f"Retrieved {len(classes)} classes for school")
                if len(classes) > 0:
                    self.log(f"First class: {classes[0]['name']}")
            else:
                self.log(f"Failed to get classes: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Get classes error: {str(e)}", "ERROR")
            return False
        
        return True
    
    def test_student_management(self):
        """Test student CRUD operations"""
        self.log("=== Testing Student Management ===")
        
        if 'class_id' not in self.test_data:
            self.log("No class ID available for student testing", "ERROR")
            return False
        
        # Test 1: Create single student
        student_data = {
            "classId": self.test_data['class_id'],
            "schoolNumber": "2025001",
            "fullName": "Ahmet Yılmaz"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/students", json=student_data)
            self.log(f"POST /students - Status: {response.status_code}")
            
            if response.status_code == 200:
                student = response.json()
                self.test_data['student_id'] = student['id']
                self.log(f"Student created successfully: {student['fullName']} (ID: {student['id']})")
            else:
                self.log(f"Failed to create student: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Student creation error: {str(e)}", "ERROR")
            return False
        
        # Test 2: Create bulk students
        bulk_data = {
            "classId": self.test_data['class_id'],
            "students": [
                {"schoolNumber": "2025002", "fullName": "Ayşe Demir"},
                {"schoolNumber": "2025003", "fullName": "Mehmet Kaya"},
                {"schoolNumber": "2025004", "fullName": "Fatma Özkan"}
            ]
        }
        
        try:
            response = self.session.post(f"{self.base_url}/students/bulk", json=bulk_data)
            self.log(f"POST /students/bulk - Status: {response.status_code}")
            
            if response.status_code == 200:
                result = response.json()
                self.log(f"Bulk students created: {result['message']}")
            else:
                self.log(f"Failed to create bulk students: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Bulk student creation error: {str(e)}", "ERROR")
            return False
        
        # Test 3: Get students for class
        try:
            response = self.session.get(f"{self.base_url}/students?classId={self.test_data['class_id']}")
            self.log(f"GET /students?classId - Status: {response.status_code}")
            
            if response.status_code == 200:
                students = response.json()
                self.test_data['all_students'] = students
                self.log(f"Retrieved {len(students)} students for class")
                for student in students:
                    self.log(f"Student: {student['schoolNumber']} - {student['fullName']}")
            else:
                self.log(f"Failed to get students: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Get students error: {str(e)}", "ERROR")
            return False
        
        return True
    
    def test_weekly_records(self):
        """Test weekly records functionality"""
        self.log("=== Testing Weekly Records ===")
        
        if 'class_id' not in self.test_data or 'all_students' not in self.test_data:
            self.log("No class ID or students available for weekly records testing", "ERROR")
            return False
        
        # Test 1: Save weekly records
        week_date = datetime.now().strftime("%Y-%m-%d")
        records_data = {
            "classId": self.test_data['class_id'],
            "weekDate": week_date,
            "records": []
        }
        
        # Create records for all students with different marks
        marks = ["+", "-", "G", "+"]
        for i, student in enumerate(self.test_data['all_students']):
            mark = marks[i % len(marks)]
            records_data["records"].append({
                "studentId": student['id'],
                "mark": mark
            })
        
        try:
            response = self.session.post(f"{self.base_url}/weekly-records", json=records_data)
            self.log(f"POST /weekly-records - Status: {response.status_code}")
            
            if response.status_code == 200:
                result = response.json()
                self.log(f"Weekly records saved: {result['message']}")
            else:
                self.log(f"Failed to save weekly records: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Weekly records save error: {str(e)}", "ERROR")
            return False
        
        # Test 2: Get weekly records
        try:
            response = self.session.get(f"{self.base_url}/weekly-records?classId={self.test_data['class_id']}")
            self.log(f"GET /weekly-records?classId - Status: {response.status_code}")
            
            if response.status_code == 200:
                records = response.json()
                self.log(f"Retrieved {len(records)} weekly records")
                for record in records[:3]:  # Show first 3 records
                    self.log(f"Record: Student {record['studentId']} - Mark: {record['mark']}")
            else:
                self.log(f"Failed to get weekly records: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Get weekly records error: {str(e)}", "ERROR")
            return False
        
        return True
    
    def test_scoring_system(self):
        """Test student scoring system"""
        self.log("=== Testing Scoring System ===")
        
        if 'class_id' not in self.test_data:
            self.log("No class ID available for scoring testing", "ERROR")
            return False
        
        try:
            response = self.session.get(f"{self.base_url}/students/scores/{self.test_data['class_id']}")
            self.log(f"GET /students/scores/{self.test_data['class_id']} - Status: {response.status_code}")
            
            if response.status_code == 200:
                scores = response.json()
                self.log(f"Retrieved scores for {len(scores)} students")
                
                for score in scores:
                    self.log(f"Student: {score['schoolNumber']} - {score['fullName']}")
                    self.log(f"  Score: {score['totalScore']} (+:{score['plusCount']}, -:{score['minusCount']}, G:{score['absentCount']})")
                    
                    # Verify scoring logic: 100 - (minusCount * 5)
                    expected_score = 100 - (score['minusCount'] * 5)
                    if score['totalScore'] == expected_score:
                        self.log(f"  ✓ Scoring calculation correct")
                    else:
                        self.log(f"  ✗ Scoring calculation error: expected {expected_score}, got {score['totalScore']}", "ERROR")
                        return False
                        
            else:
                self.log(f"Failed to get student scores: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Get student scores error: {str(e)}", "ERROR")
            return False
        
        return True
    
    def test_report_generation(self):
        """Test report generation"""
        self.log("=== Testing Report Generation ===")
        
        if 'class_id' not in self.test_data:
            self.log("No class ID available for report testing", "ERROR")
            return False
        
        report_data = {
            "classId": self.test_data['class_id'],
            "semester": "1. DÖNEM",
            "gradeType": "1. DERS ETKİNLİK NOTU"
        }
        
        try:
            response = self.session.post(f"{self.base_url}/reports/generate", json=report_data)
            self.log(f"POST /reports/generate - Status: {response.status_code}")
            
            if response.status_code == 200:
                # Check if response is a file (Word document)
                content_type = response.headers.get('content-type', '')
                if 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' in content_type:
                    self.log(f"✓ Report generated successfully as Word document")
                    self.log(f"  Content-Type: {content_type}")
                    self.log(f"  Content-Length: {len(response.content)} bytes")
                else:
                    self.log(f"✓ Report generated (Content-Type: {content_type})")
            else:
                self.log(f"Failed to generate report: {response.text}", "ERROR")
                return False
                
        except Exception as e:
            self.log(f"Report generation error: {str(e)}", "ERROR")
            return False
        
        return True
    
    def test_delete_operations(self):
        """Test delete operations (cleanup)"""
        self.log("=== Testing Delete Operations ===")
        
        # Test 1: Delete student
        if 'student_id' in self.test_data:
            try:
                response = self.session.delete(f"{self.base_url}/students/{self.test_data['student_id']}")
                self.log(f"DELETE /students/{self.test_data['student_id']} - Status: {response.status_code}")
                
                if response.status_code == 200:
                    result = response.json()
                    self.log(f"Student deleted: {result['message']}")
                else:
                    self.log(f"Failed to delete student: {response.text}", "ERROR")
                    
            except Exception as e:
                self.log(f"Student deletion error: {str(e)}", "ERROR")
        
        # Test 2: Delete class
        if 'class_id' in self.test_data:
            try:
                response = self.session.delete(f"{self.base_url}/classes/{self.test_data['class_id']}")
                self.log(f"DELETE /classes/{self.test_data['class_id']} - Status: {response.status_code}")
                
                if response.status_code == 200:
                    result = response.json()
                    self.log(f"Class deleted: {result['message']}")
                else:
                    self.log(f"Failed to delete class: {response.text}", "ERROR")
                    
            except Exception as e:
                self.log(f"Class deletion error: {str(e)}", "ERROR")
        
        # Test 3: Delete school
        if 'school_id' in self.test_data:
            try:
                response = self.session.delete(f"{self.base_url}/schools/{self.test_data['school_id']}")
                self.log(f"DELETE /schools/{self.test_data['school_id']} - Status: {response.status_code}")
                
                if response.status_code == 200:
                    result = response.json()
                    self.log(f"School deleted: {result['message']}")
                else:
                    self.log(f"Failed to delete school: {response.text}", "ERROR")
                    
            except Exception as e:
                self.log(f"School deletion error: {str(e)}", "ERROR")
        
        return True
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        self.log(f"Starting Student Tracking API Tests")
        self.log(f"Backend URL: {self.base_url}")
        
        test_results = {}
        
        # Test connection first
        if not self.test_connection():
            self.log("Backend connection failed - aborting tests", "ERROR")
            return False
        
        # Run all test suites
        test_suites = [
            ("School Management", self.test_school_management),
            ("Class Management", self.test_class_management),
            ("Student Management", self.test_student_management),
            ("Weekly Records", self.test_weekly_records),
            ("Scoring System", self.test_scoring_system),
            ("Report Generation", self.test_report_generation),
            ("Delete Operations", self.test_delete_operations)
        ]
        
        for suite_name, test_func in test_suites:
            self.log(f"\n{'='*50}")
            try:
                result = test_func()
                test_results[suite_name] = result
                status = "✓ PASSED" if result else "✗ FAILED"
                self.log(f"{suite_name}: {status}")
            except Exception as e:
                test_results[suite_name] = False
                self.log(f"{suite_name}: ✗ FAILED - {str(e)}", "ERROR")
        
        # Summary
        self.log(f"\n{'='*50}")
        self.log("TEST SUMMARY")
        self.log(f"{'='*50}")
        
        passed = sum(1 for result in test_results.values() if result)
        total = len(test_results)
        
        for suite_name, result in test_results.items():
            status = "✓ PASSED" if result else "✗ FAILED"
            self.log(f"{suite_name}: {status}")
        
        self.log(f"\nOverall: {passed}/{total} test suites passed")
        
        return passed == total

if __name__ == "__main__":
    tester = StudentTrackingAPITest()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)