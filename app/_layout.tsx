import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: '#2196F3',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        <Stack.Screen 
          name="index" 
          options={{ 
            title: 'Okullar',
            headerShown: true
          }} 
        />
        <Stack.Screen 
          name="classes/[schoolId]" 
          options={{ 
            title: 'Sınıflar',
            headerShown: true
          }} 
        />
        <Stack.Screen 
          name="students/[classId]" 
          options={{ 
            title: 'Öğrenci Takip',
            headerShown: true
          }} 
        />
        <Stack.Screen 
          name="scores/[classId]" 
          options={{ 
            title: 'Toplam Puanlar',
            headerShown: true
          }} 
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
