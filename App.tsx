import {Pressable, StatusBar, StyleSheet, Text, useColorScheme} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {LogVisitScreen} from './src/screens/LogVisitScreen';
import {TodaysVisitsScreen} from './src/screens/TodaysVisitsScreen';
import {syncService} from './src/sync';
import {useSyncOnReconnect} from './src/sync/useSyncOnReconnect';

export type RootStackParamList = {
  Today: undefined;
  LogVisit: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  useSyncOnReconnect(syncService);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            name="Today"
            component={TodaysVisitsScreen}
            options={({navigation}) => ({
              title: "Today's Visits",
              headerRight: () => (
                <StackButton label="Log visit" onPress={() => navigation.navigate('LogVisit')} />
              ),
            })}
          />
          <Stack.Screen
            name="LogVisit"
            component={LogVisitScreen}
            options={{title: 'Log visit'}}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

function StackButton({label, onPress}: {label: string; onPress: () => void}) {
  return (
    <Pressable onPress={onPress} style={styles.headerButton} accessibilityRole="button">
      <Text style={styles.headerButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerButton: {paddingHorizontal: 8, paddingVertical: 6},
  headerButtonText: {color: '#176B58', fontWeight: '700'},
});

export default App;
