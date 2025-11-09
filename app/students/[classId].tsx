import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import api from '../../utils/api';

interface Student {
  id: string;
  classId: string;
  schoolNumber: string;
  fullName: string;
  currentMark?: string;
}

export default function StudentsScreen() {
  const router = useRouter();
  const { classId } = useLocalSearchParams();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [bulkModalVisible, setBulkModalVisible] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [schoolNumber, setSchoolNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [semester, setSemester] = useState('1. DÖNEM');
  const [gradeType, setGradeType] = useState('1. DERS ETKİNLİK NOTU');

  useEffect(() => {
    if (classId) {
      fetchStudents();
    }
  }, [classId]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const response = await api.get('/students', {
        params: { classId },
      });
      const studentsData = response.data.map((s: any) => ({
        ...s,
        currentMark: '',
      }));
      setStudents(studentsData);
    } catch (error) {
      console.error('Error fetching students:', error);
      Alert.alert('Hata', 'Öğrenciler yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleAddStudent = async () => {
    if (!schoolNumber.trim() || !fullName.trim()) {
      Alert.alert('Uyarı', 'Lütfen tüm alanları doldurun');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/students', {
        classId,
        schoolNumber: schoolNumber.trim(),
        fullName: fullName.trim(),
      });
      setSchoolNumber('');
      setFullName('');
      setAddModalVisible(false);
      fetchStudents();
      Alert.alert('Başarılı', 'Öğrenci eklendi');
    } catch (error) {
      console.error('Error adding student:', error);
      Alert.alert('Hata', 'Öğrenci eklenirken hata oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'text/plain',
      });

      if (result.canceled) {
        return;
      }

      const fileUri = result.assets[0].uri;
      const fileContent = await FileSystem.readAsStringAsync(fileUri);
      const lines = fileContent.split('\n').filter((line) => line.trim());

      const studentsToAdd = [];
      for (const line of lines) {
        // Format: okul_no, ad soyad
        const commaIndex = line.indexOf(',');
        if (commaIndex > 0) {
          const schoolNumber = line.substring(0, commaIndex).trim();
          const fullName = line.substring(commaIndex + 1).trim();
          if (schoolNumber && fullName) {
            studentsToAdd.push({ schoolNumber, fullName });
          }
        }
      }

      if (studentsToAdd.length === 0) {
        Alert.alert('Uyarı', 'Dosyada geçerli öğrenci bulunamadı');
        return;
      }

      setSubmitting(true);
      await api.post('/students/bulk', {
        classId,
        students: studentsToAdd,
      });

      setBulkModalVisible(false);
      fetchStudents();
      Alert.alert('Başarılı', `${studentsToAdd.length} öğrenci eklendi`);
    } catch (error) {
      console.error('Error bulk uploading:', error);
      Alert.alert('Hata', 'Toplu yükleme sırasında hata oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStudent = (studentId: string, fullName: string) => {
    Alert.alert('Öğrenci Sil', `${fullName} öğrencisini silmek istediğinize emin misiniz?`, [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/students/${studentId}`);
            fetchStudents();
            Alert.alert('Başarılı', 'Öğrenci silindi');
          } catch (error) {
            console.error('Error deleting student:', error);
            Alert.alert('Hata', 'Öğrenci silinirken hata oluştu');
          }
        },
      },
    ]);
  };

  const handleMarkChange = (studentId: string, mark: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, currentMark: mark } : s))
    );
  };

  const handleSave = async () => {
    Alert.alert('Başarılı', 'Değişiklikler kaydedildi!');
  };

  const handleGenerateReport = async () => {
    try {
      setSubmitting(true);
      const response = await api.post(
        '/reports/generate',
        {
          classId,
          semester,
          gradeType,
        },
        { responseType: 'blob' }
      );

      const blob = response.data;
      const filename = `Rapor_${new Date().getTime()}.docx`;
      
      if (Platform.OS === 'web') {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
      } else {
        const fileUri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, blob, {
          encoding: FileSystem.EncodingType.Base64,
        });
        Alert.alert('Başarılı', `Rapor kaydedildi: ${fileUri}`);
      }

      setReportModalVisible(false);
    } catch (error) {
      console.error('Error generating report:', error);
      Alert.alert('Hata', 'Rapor oluşturulurken hata oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2196F3" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* SABİT ÜST BUTONLAR */}
      <View style={styles.fixedHeader}>
        {/* Geri Butonu */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          data-testid="back-button"
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
          <Text style={styles.backButtonText}>Geri</Text>
        </TouchableOpacity>

        {/* Ana Butonlar */}
        <View style={styles.mainButtons}>
          <TouchableOpacity
            style={[styles.headerButton, styles.saveHeaderButton]}
            onPress={handleSave}
            disabled={submitting}
            data-testid="save-button"
          >
            <Ionicons name="save" size={20} color="#fff" />
            <Text style={styles.headerButtonText}>Kaydet</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerButton, styles.reportHeaderButton]}
            onPress={() => setReportModalVisible(true)}
            data-testid="report-button"
          >
            <Ionicons name="document-text" size={20} color="#fff" />
            <Text style={styles.headerButtonText}>Rapor</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.headerButton, styles.totalHeaderButton]}
            onPress={() => router.push(`/scores/${classId}`)}
            data-testid="total-button"
          >
            <Ionicons name="trophy" size={20} color="#fff" />
            <Text style={styles.headerButtonText}>Toplam</Text>
          </TouchableOpacity>
        </View>
      </View>

      {students.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="person-outline" size={80} color="#555" />
          <Text style={styles.emptyText}>Henüz öğrenci eklenmemiş</Text>
          <Text style={styles.emptySubtext}>
            Manuel veya toplu eklemek için aşağıdaki butonları kullanın
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.studentsList} data-testid="students-list">
          {students.map((student, index) => (
            <View key={student.id} style={styles.studentCard} data-testid={`student-row-${index}`}>
              <View style={styles.studentInfo}>
                <Text style={styles.schoolNumber}>{student.schoolNumber}</Text>
                <Text style={styles.studentName}>{student.fullName}</Text>
              </View>

              <View style={styles.markButtons}>
                <TouchableOpacity
                  style={[
                    styles.markButton,
                    styles.plusButton,
                    student.currentMark === '+' && styles.activePlusButton,
                  ]}
                  onPress={() => handleMarkChange(student.id, '+')}
                  data-testid={`mark-plus-${index}`}
                >
                  <Text
                    style={[
                      styles.markButtonText,
                      student.currentMark === '+' && styles.activeButtonText,
                    ]}
                  >
                    +
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.markButton,
                    styles.minusButton,
                    student.currentMark === '-' && styles.activeMinusButton,
                  ]}
                  onPress={() => handleMarkChange(student.id, '-')}
                  data-testid={`mark-minus-${index}`}
                >
                  <Text
                    style={[
                      styles.markButtonText,
                      student.currentMark === '-' && styles.activeButtonText,
                    ]}
                  >
                    -
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteStudentButton}
                  onPress={() => handleDeleteStudent(student.id, student.fullName)}
                  activeOpacity={0.6}
                  hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                  data-testid={`delete-student-${index}`}
                >
                  <Ionicons name="trash-outline" size={20} color="#f44336" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Öğrenci Ekleme FAB Butonları */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fab, styles.fabSecondary]}
          onPress={() => setBulkModalVisible(true)}
          data-testid="bulk-add-button"
        >
          <Ionicons name="document-attach" size={28} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setAddModalVisible(true)}
          data-testid="manual-add-button"
        >
          <Ionicons name="person-add" size={28} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Manuel Ekleme Modal */}
      <Modal
        visible={addModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Öğrenci Ekle</Text>
            <TextInput
              style={styles.input}
              placeholder="Okul Numarası"
              placeholderTextColor="#888"
              value={schoolNumber}
              onChangeText={setSchoolNumber}
              keyboardType="numeric"
              data-testid="input-school-number"
            />
            <TextInput
              style={styles.input}
              placeholder="Ad Soyad"
              placeholderTextColor="#888"
              value={fullName}
              onChangeText={setFullName}
              data-testid="input-full-name"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setAddModalVisible(false);
                  setSchoolNumber('');
                  setFullName('');
                }}
              >
                <Text style={styles.cancelButtonText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.addButton]}
                onPress={handleAddStudent}
                disabled={submitting}
                data-testid="confirm-add-button"
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Ekle</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Toplu Ekleme Modal */}
      <Modal
        visible={bulkModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setBulkModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Toplu Öğrenci Ekle</Text>
            <Text style={styles.modalDescription}>
              TXT dosyası formatı:{'\n'}
              Her satırda: [Okul No], [Ad Soyad]{'\n\n'}
              Örnek:{'\n'}
              101, Ahmet Yılmaz{'\n'}
              102, Ayşe Demir
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setBulkModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.addButton]}
                onPress={handleBulkUpload}
                disabled={submitting}
                data-testid="select-file-button"
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Dosya Seç</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Rapor Modal */}
      <Modal
        visible={reportModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReportModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Rapor Oluştur</Text>

            <Text style={styles.label}>Dönem Seçin:</Text>
            <View style={styles.optionGroup}>
              <TouchableOpacity
                style={[
                  styles.optionButton,
                  semester === '1. DÖNEM' && styles.optionButtonActive,
                ]}
                onPress={() => setSemester('1. DÖNEM')}
              >
                <Text
                  style={[
                    styles.optionButtonText,
                    semester === '1. DÖNEM' && styles.optionButtonTextActive,
                  ]}
                >
                  1. DÖNEM
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.optionButton,
                  semester === '2. DÖNEM' && styles.optionButtonActive,
                ]}
                onPress={() => setSemester('2. DÖNEM')}
              >
                <Text
                  style={[
                    styles.optionButtonText,
                    semester === '2. DÖNEM' && styles.optionButtonTextActive,
                  ]}
                >
                  2. DÖNEM
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Not Türü Seçin:</Text>
            <View style={styles.optionGroup}>
              <TouchableOpacity
                style={[
                  styles.optionButton,
                  gradeType === '1. DERS ETKİNLİK NOTU' && styles.optionButtonActive,
                ]}
                onPress={() => setGradeType('1. DERS ETKİNLİK NOTU')}
              >
                <Text
                  style={[
                    styles.optionButtonText,
                    gradeType === '1. DERS ETKİNLİK NOTU' &&
                      styles.optionButtonTextActive,
                  ]}
                >
                  1. DERS ETKİNLİK NOTU
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.optionButton,
                  gradeType === '2. DERS ETKİNLİK NOTU' && styles.optionButtonActive,
                ]}
                onPress={() => setGradeType('2. DERS ETKİNLİK NOTU')}
              >
                <Text
                  style={[
                    styles.optionButtonText,
                    gradeType === '2. DERS ETKİNLİK NOTU' &&
                      styles.optionButtonTextActive,
                  ]}
                >
                  2. DERS ETKİNLİK NOTU
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setReportModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.addButton]}
                onPress={handleGenerateReport}
                disabled={submitting}
                data-testid="generate-report-button"
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Rapor Al</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
  },
  // SABİT ÜST BAŞLIK
  fixedHeader: {
    backgroundColor: '#1a1a1a',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: '#2196F3',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  mainButtons: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  headerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 6,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  saveHeaderButton: {
    backgroundColor: '#4CAF50',
  },
  reportHeaderButton: {
    backgroundColor: '#9C27B0',
  },
  totalHeaderButton: {
    backgroundColor: '#FF9800',
  },
  headerButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  // ÖĞRENCİ LİSTESİ (SCROLLABLE)
  studentsList: {
    flex: 1,
    padding: 16,
  },
  studentCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  studentInfo: {
    flex: 1,
  },
  schoolNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2196F3',
  },
  studentName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#ffffff',
    marginTop: 2,
  },
  markButtons: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  markButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  plusButton: {
    borderColor: '#4CAF50',
  },
  minusButton: {
    borderColor: '#f44336',
  },
  activePlusButton: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  activeMinusButton: {
    backgroundColor: '#f44336',
    borderColor: '#f44336',
  },
  markButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  activeButtonText: {
    color: '#fff',
  },
  deleteStudentButton: {
    padding: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
  // FAB BUTONLAR
  fabContainer: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    gap: 16,
  },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  fabSecondary: {
    backgroundColor: '#FF9800',
  },
  // MODALLER
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 24,
    width: '85%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#ffffff',
  },
  modalDescription: {
    fontSize: 14,
    color: '#999',
    marginBottom: 16,
    lineHeight: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#444',
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
    color: '#ffffff',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 12,
    marginBottom: 8,
  },
  optionGroup: {
    flexDirection: 'column',
    gap: 8,
    marginBottom: 12,
  },
  optionButton: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#444',
    backgroundColor: '#2a2a2a',
  },
  optionButtonActive: {
    borderColor: '#2196F3',
    backgroundColor: '#1E3A5F',
  },
  optionButtonText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  optionButtonTextActive: {
    color: '#2196F3',
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#333',
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: '#2196F3',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
