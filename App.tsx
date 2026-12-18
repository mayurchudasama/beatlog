import {Pressable, StatusBar, StyleSheet, Text, View, useColorScheme} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import BootSplash from 'react-native-bootsplash';
import {LogVisitScreen} from './src/screens/LogVisitScreen';
import {TodaysVisitsScreen} from './src/screens/TodaysVisitsScreen';
import {syncService} from './src/sync';
import {useSyncOnReconnect} from './src/sync/useSyncOnReconnect';
import {theme} from './src/theme';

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
      <NavigationContainer onReady={() => void BootSplash.hide({fade: true})}>
        <Stack.Navigator>
          <Stack.Screen
            name="Today"
            component={TodaysVisitsScreen}
            options={({navigation}) => ({
              headerTitle: () => <ListHeaderTitle />,
              headerTitleAlign: 'left',
              headerRight: () => (
                <StackButton label="↻ Sync" onPress={() => void syncService.syncNow()} />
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

function ListHeaderTitle() {
  const date = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
  return (
    <View>
      <Text style={styles.headerTitle}>Today's Visits</Text>
      <Text style={styles.headerSubtitle}>{date}</Text>
    </View>
  );
}

function StackButton({label, onPress}: {label: string; onPress: () => void}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Sync now"
      style={({pressed}) => [styles.headerButton, pressed && styles.pressed]}>
      <Text style={styles.headerButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerTitle: {fontSize: theme.fontSizes.title, fontWeight: '700', color: theme.colors.text},
  headerSubtitle: {fontSize: theme.fontSizes.caption, color: theme.colors.textSecondary},
  headerButton: {minWidth: theme.touchTarget, minHeight: theme.touchTarget, justifyContent: 'center', paddingHorizontal: theme.spacing.sm},
  headerButtonText: {fontSize: theme.fontSizes.small, color: theme.colors.primary, fontWeight: '700'},
  pressed: {opacity: 0.72},
});

export default App;
