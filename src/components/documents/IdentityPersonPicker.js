import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, LoadingIndicator } from '../';
import { fetchConsistencyReport } from '../../services/consistencyService';
import { theme } from '../../theme';

const MULTI_PERSON_RELATIONS = ['brother', 'sister', 'other'];

export default function IdentityPersonPicker({ token, relation, value, onChange }) {
  const [people, setPeople] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const enabled = MULTI_PERSON_RELATIONS.includes(relation);

  useEffect(() => {
    if (!enabled || loaded || loading || !token) return;
    let active = true;
    setLoading(true);
    fetchConsistencyReport(token)
      .then((report) => {
        if (active) {
          setPeople(Array.isArray(report?.people) ? report.people : []);
          setLoaded(true);
          setError('');
        }
      })
      .catch(() => {
        if (active) setError('Could not load existing family identities. You can leave this document unassigned and choose later.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [enabled, loaded, loading, token]);

  if (!enabled) return null;
  const matchingPeople = people.filter((person) => person.relation === relation);
  return (
    <View style={styles.container}>
      <AppText size="xs" color="secondary">Choose an existing {relation}, or create a new identity.</AppText>
      {loading ? <LoadingIndicator message="Loading people…" /> : null}
      {error ? <AppText size="xs" color="error">{error}</AppText> : null}
      {!loading && !error ? (
        <View style={styles.options}>
          {matchingPeople.map((person) => {
            const id = String(person._id || person.id);
            return (
              <Pressable key={id} onPress={() => onChange(id)} style={[styles.option, value === id && styles.optionSelected]}>
                <AppText size="xs" weight="semibold" color={value === id ? 'brand' : 'secondary'} numberOfLines={1}>{person.label || `${relation} ${matchingPeople.indexOf(person) + 1}`}</AppText>
              </Pressable>
            );
          })}
          <Pressable onPress={() => onChange('new')} style={[styles.option, value === 'new' && styles.optionSelected]}>
            <AppText size="xs" weight="semibold" color={value === 'new' ? 'brand' : 'secondary'}>Add new {relation}</AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 7, marginTop: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: { maxWidth: '100%', minHeight: 32, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.white },
  optionSelected: { borderColor: '#AFC6FA', backgroundColor: theme.colors.lightBlue },
});
