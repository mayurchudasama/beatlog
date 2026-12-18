import {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {v4 as uuidv4} from 'uuid';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../App';
import {VISIT_OUTCOMES, type VisitOutcome} from '../models/Visit';
import {visitRepository} from '../repositories/VisitRepository';
import {syncService} from '../sync';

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
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.label}>Shop name *</Text>
      <TextInput
        value={shopName}
        onChangeText={setShopName}
        placeholder="Enter shop name"
        style={styles.input}
        autoCapitalize="words"
        returnKeyType="done"
      />
      {validationError ? <Text style={styles.validation}>{validationError}</Text> : null}

      <Text style={styles.label}>Outcome</Text>
      <View style={styles.options}>
        {VISIT_OUTCOMES.map(option => (
          <Pressable
            key={option}
            onPress={() => setOutcome(option)}
            accessibilityRole="radio"
            accessibilityState={{selected: outcome === option}}
            style={[styles.option, outcome === option && styles.selectedOption]}>
            <Text style={[styles.optionText, outcome === option && styles.selectedOptionText]}>
              {labels[option]}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Note (optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Add a note"
        multiline
        textAlignVertical="top"
        style={[styles.input, styles.note]}
      />
      {saveError ? <Text style={styles.validation}>{saveError}</Text> : null}
      <Pressable
        onPress={() => void save()}
        disabled={saving}
        accessibilityRole="button"
        style={[styles.saveButton, saving && styles.disabledButton]}>
        <Text style={styles.saveButtonText}>{saving ? 'Saving…' : 'Save visit'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {padding: 20, paddingBottom: 40},
  label: {fontSize: 15, fontWeight: '700', color: '#243B33', marginBottom: 8, marginTop: 18},
  input: {minHeight: 48, borderWidth: 1, borderColor: '#C9D4CF', borderRadius: 9, paddingHorizontal: 12, backgroundColor: '#FFFFFF', color: '#172A24'},
  note: {height: 120, paddingTop: 12},
  options: {gap: 9},
  option: {paddingHorizontal: 13, paddingVertical: 12, borderRadius: 9, borderWidth: 1, borderColor: '#C9D4CF', backgroundColor: '#FFFFFF'},
  selectedOption: {borderColor: '#176B58', backgroundColor: '#E4F2ED'},
  optionText: {color: '#3E514A'},
  selectedOptionText: {color: '#145541', fontWeight: '700'},
  validation: {marginTop: 7, color: '#A12C24'},
  saveButton: {marginTop: 24, minHeight: 50, justifyContent: 'center', alignItems: 'center', borderRadius: 10, backgroundColor: '#176B58'},
  disabledButton: {opacity: 0.6},
  saveButtonText: {color: '#FFFFFF', fontWeight: '700', fontSize: 16},
});
