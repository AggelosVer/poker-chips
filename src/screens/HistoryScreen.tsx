import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Alert, Button } from 'react-native';
import { supabase } from '../api/supabase';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type HistoryScreenRouteProp = RouteProp<RootStackParamList, 'History'>;

type Props = {
  route: HistoryScreenRouteProp;
};

type LedgerEntry = {
  id: string;
  created_at: string;
  type: string;
  amount_cents: number;
  actor_id: string;
  display_name: string;
};

const HistoryScreen = ({ route }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { partyId, hostId } = route.params;
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const { user } = useAuth();

  const fetchHistory = useCallback(async () => {
    const { data, error } = await supabase
      .from('ledger')
      .select(`
        id, created_at, type, amount_cents, actor_id,
        party_members ( display_name )
      `)
      .eq('party_id', partyId)
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert(t('error'), t('failedToFetchHistory'));
      return;
    }

    const formattedLedger = data.map((entry: any) => ({
      ...entry,
      display_name: entry.party_members.display_name,
    }));

    setLedger(formattedLedger);
  }, [partyId, t]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleUndo = async () => {
    if (ledger.length === 0) return;

    const lastEntry = ledger[0];

    Alert.alert(t('undoLastTransaction'), t('areYouSure'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('ok'),
        onPress: async () => {
          try {
            const { error } = await supabase.from('ledger').insert({
              party_id: partyId,
              actor_id: lastEntry.actor_id,
              type: 'ADJUST',
              amount_cents: -lastEntry.amount_cents, // Reverse the amount
              meta: { undone_entry_id: lastEntry.id },
            });

            if (error) throw error;
            fetchHistory(); // Refresh history
          } catch (e: any) {
            Alert.alert(t('error'), t('failedToUndoTransaction'));
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={ledger}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.entryItem, { borderBottomColor: theme.colors.border }]}>
            <Text style={{ color: theme.colors.text }}>{new Date(item.created_at).toLocaleString()}</Text>
            <Text style={{ color: theme.colors.text }}>{item.display_name} {item.type.toLowerCase().replace('_',' ')}s</Text>
            <Text style={{ color: theme.colors.text }}>${(item.amount_cents / 100).toFixed(2)}</Text>
          </View>
        )}
      />
      {user?.id === hostId && <Button title={t('undoLastTransaction')} onPress={handleUndo} color={theme.colors.primary} />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 10 },
  entryItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1 },
});

export default HistoryScreen;
