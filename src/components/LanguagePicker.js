import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import AppText from './AppText';
import { useLanguage } from '../context/LanguageContext';
import { theme } from '../theme';

const OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

export default function LanguagePicker() {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={styles.trigger}
        accessibilityRole="button"
        accessibilityLabel={`App language: ${language.toUpperCase()}. Choose language`}
      >
        <Ionicons name="globe-outline" size={16} color={theme.colors.white} />
        <AppText size="xs" weight="bold" color="inverse">{language.toUpperCase()}</AppText>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <AppText size="md" weight="bold" color="navy" style={styles.title}>
              App language
            </AppText>
            {OPTIONS.map((option) => {
              const selected = language === option.code;
              return (
                <Pressable
                  key={option.code}
                  onPress={async () => {
                    await setLanguage(option.code);
                    setOpen(false);
                  }}
                  style={[styles.option, selected && styles.optionSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <AppText size="sm" weight={selected ? 'semibold' : 'medium'} color={selected ? 'brand' : 'primary'}>
                    {option.label}
                  </AppText>
                  {selected ? <Ionicons name="checkmark" size={18} color={theme.colors.primaryBlue} /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minWidth: 56,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.secondaryBlue,
    backgroundColor: theme.colors.primaryBlue,
    ...theme.shadows.subtle,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 28,
    backgroundColor: 'rgba(7, 20, 48, 0.38)',
  },
  sheet: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: theme.colors.white,
    ...theme.shadows.subtle,
  },
  title: {
    marginBottom: 8,
  },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  optionSelected: {
    backgroundColor: theme.colors.lightBlue,
  },
});
