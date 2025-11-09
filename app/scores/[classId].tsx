import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import api from '../../utils/api';

interface StudentScore {
  id: string;
  schoolNumber: string;
  fullName: string;
  totalScore: number;
  plusCount: number;
  minusCount: number;
  absentCount: number;
}

export default function ScoresScreen() {
  const { classId } = useLocalSearchParams();
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (classId) {
      fetchScores();
    }
  }, [classId]);

  const fetchScores = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/students/scores/${classId}`);
      setScores(response.data);
    } catch (error) {
      console.error('Error fetching scores:', error);
      Alert.alert('Hata', 'Puanlar yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const renderScore = ({ item }: { item: StudentScore }) => {
    const getScoreColor = (score: number) => {
      if (score >= 90) return '#4CAF50';
      if (score >= 70) return '#FF9800';
      return '#f44336';
    };

    return (
      <View style={styles.scoreCard}>
        <View style={styles.studentInfo}>
          <Text style={styles.schoolNumber}>{item.schoolNumber}</Text>
          <Text style={styles.studentName}>{item.fullName}</Text>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Ionicons name="add-circle" size={20} color="#4CAF50" />
            <Text style={styles.statValue}>{item.plusCount}</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="remove-circle" size={20} color="#f44336" />
            <Text style={styles.statValue}>{item.minusCount}</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="alert-circle" size={20} color="#2196F3" />
            <Text style={styles.statValue}>{item.absentCount}</Text>
          </View>
        </View>

        <View
          style={[
            styles.scoreCircle,
            { backgroundColor: getScoreColor(item.totalScore) },
          ]}
        >
          <Text style={styles.scoreText}>{item.totalScore}</Text>
        </View>
      </View>
    );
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
      {scores.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="trophy-outline" size={80} color="#555" />
          <Text style={styles.emptyText}>Henüz puanlama yapılmamış</Text>
          <Text style={styles.emptySubtext}>
            Haftalık takip ekranından işaretleme yapın
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
              <Text style={styles.legendText}>90-100: Mükemmel</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FF9800' }]} />
              <Text style={styles.legendText}>70-89: İyi</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#f44336' }]} />
              <Text style={styles.legendText}>0-69: Gelişmeli</Text>
            </View>
          </View>

          <FlatList
            data={scores}
            renderItem={renderScore}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
          />
        </>
      )}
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
  header: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-around',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    color: '#999',
  },
  listContainer: {
    padding: 16,
  },
  scoreCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  studentInfo: {
    flex: 1,
  },
  schoolNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
  },
  studentName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#ffffff',
    marginTop: 2,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginRight: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  scoreCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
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
});
