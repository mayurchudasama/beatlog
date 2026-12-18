import {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {v4 as uuidv4} from 'uuid';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../App';
import {VISIT_OUTCOMES, type VisitOutcome} from '../models/Visit';
import {visitRepository} from '../repositories/VisitRepository';
import {syncService} from '../sync';
import {theme} from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'LogVisit'>;

const labels: Record<VisitOutcome, string> = {
  ORDER_PLACED: 'Order placed',
  NO_ORDER: 'No order',
  SHOP_CLOSED: 'Shop closed',
  FOLLOW_UP: 'Follow up',
};

export function LogVisitScreen({navigation}: Props) {
  const [shopName, setShopName] = useState('');
  const [outcome, setOutcome] = useState<VisitOutcome>('ORDER_PLACED');
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const trimmedName = shopName.trim();
    if (!trimmedName) {
      setValidationError('Enter a shop name.');
      return;
    }
    setValidationError('');
    setSaveError('');
    setSaving(true);
    try {
      await visitRepository.save({
        id: uuidv4({
          random: Uint8Array.from({length: 16}, () => Math.floor(Math.random() * 256)),
        }),
        shopName: trimmedName,
        outcome,
        note: note.trim(),
        createdAt: new Date().toISOString(),
        syncStatus: 'pending',
        attempts: 0,
        lastError: null,
      });
      navigation.goBack();
      void syncService.syncNow();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save visit.');
      setSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Shop name *</Text>
          <TextInput
            value={shopName}
            onChangeText={setShopName}
            placeholder="Enter shop name"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
            autoCapitalize="words"
            returnKeyType="done"
            accessibilityLabel="Shop name"
          />
          {validationError ? <Text style={styles.validation}>{validationError}</Text> : null}

          <Text style={styles.label}>Outcome</Text>
          <View style={styles.options}>
            {VISIT_OUTCOMES.map(option => {
              const colors = theme.colors.outcomes[option];
              const selected = outcome === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setOutcome(option)}
                  accessibilityRole="radio"
                  accessibilityLabel={labels[option]}
                  accessibilityState={{selected}}
                  style={({pressed}) => [
                    styles.option,
                    {borderColor: selected ? colors.accent : theme.colors.border},
                    selected && {backgroundColor: colors.tint},
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.optionText, {color: colors.text}, selected && styles.selectedOptionText]}>
                    {labels[option]}{selected ? '  ✓' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.noteLabelRow}>
            <Text style={styles.label}>Note (optional)</Text>
            <Text style={styles.counter}>{note.length}/300</Text>
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add a note"
            placeholderTextColor={theme.colors.textMuted}
            multiline
            maxLength={300}
            textAlignVertical="top"
            style={[styles.input, styles.note]}
            accessibilityLabel="Visit note, maximum 300 characters"
          />
        </ScrollView>
        <View style={styles.footer}>
          {saveError ? <Text style={styles.validation}>{saveError}</Text> : null}
          <Pressable
            onPress={() => void save()}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={saving ? 'Saving visit' : 'Save visit'}
            style={({pressed}) => [styles.saveButton, saving && styles.disabledButton, pressed && !saving && styles.pressed]}>
            <Text style={styles.saveButtonText}>{saving ? 'Saving…' : 'Save visit'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {flex: 1, backgroundColor: theme.colors.background},
  keyboardArea: {flex: 1},
  scroll: {flex: 1},
  content: {flexGrow: 1, paddingHorizontal: theme.spacing.xl, paddingTop: theme.spacing.md, paddingBottom: theme.spacing.lg},
  label: {fontSize: theme.fontSizes.small, fontWeight: '700', color: theme.colors.text, marginBottom: theme.spacing.sm, marginTop: theme.spacing.lg},
  input: {minHeight: theme.touchTarget, borderWidth: 1, borderColor: theme.colors.inputBorder, borderRadius: theme.radii.md, paddingHorizontal: theme.spacing.md, backgroundColor: theme.colors.surface, color: theme.colors.text, fontSize: theme.fontSizes.body},
  noteLabelRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  counter: {marginTop: theme.spacing.lg, marginBottom: theme.spacing.sm, color: theme.colors.textMuted, fontSize: theme.fontSizes.caption},
  note: {height: theme.touchTarget * 2 + theme.spacing.md, paddingTop: theme.spacing.md},
  options: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: theme.spacing.sm},
  option: {width: '48%', minHeight: theme.touchTarget + theme.spacing.xl, justifyContent: 'center', paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, borderRadius: theme.radii.md, borderWidth: 2, backgroundColor: theme.colors.surface},
  optionText: {fontSize: theme.fontSizes.small, fontWeight: '600'},
  selectedOptionText: {fontWeight: '700'},
  validation: {marginTop: theme.spacing.sm, color: theme.colors.error, fontSize: theme.fontSizes.small},
  footer: {paddingHorizontal: theme.spacing.xl, paddingTop: theme.spacing.sm, paddingBottom: theme.spacing.sm, backgroundColor: theme.colors.background},
  saveButton: {minHeight: theme.touchTarget + theme.spacing.xs, justifyContent: 'center', alignItems: 'center', borderRadius: theme.radii.md, backgroundColor: theme.colors.primary},
  disabledButton: {opacity: 0.6},
  saveButtonText: {color: theme.colors.surface, fontWeight: '700', fontSize: theme.fontSizes.body},
  pressed: {opacity: 0.72},
});
