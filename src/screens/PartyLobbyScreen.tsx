import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Alert, ActivityIndicator, Button, Clipboard } from 'react-native';
import { supabase } from '../api/supabase';
import { useAuth } from '../contexts/AuthContext';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/RootNavigator';
import AddToPotModal from '../components/AddToPotModal';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type PartyLobbyScreenRouteProp = RouteProp<RootStackParamList, 'PartyLobby'>;

type Props = {
  route: PartyLobbyScreenRouteProp;
  navigation: any;
};

type Party = {
  id: string;
  name: string;
  buy_in: number;
  code: string;
  host_id: string;
};

type Player = {
  id: string;
  display_name: string;
  balance: number; // in cents
};

type Pot = {
  id: string;
  amount_cents: number;
}

const PartyLobbyScreen = ({ route, navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { partyId } = route.params;
  const { user } = useAuth();
  const [party, setParty] = useState<Party | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [pot, setPot] = useState<Pot | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAddToPotModalVisible, setAddToPotModalVisible] = useState(false);

  const fetchPartyData = useCallback(async () => {
    try {
      const { data: partyData, error: partyError } = await supabase
        .from('parties')
        .select('id, name, buy_in, code, host_id')
        .eq('id', partyId)
        .single();
      if (partyError) throw partyError;
      setParty(partyData);
      await fetchPlayersAndBalances();
      await fetchPot();
    } catch (error: any) {
      Alert.alert(t('error'), error.message || t('failedToFetchPartyDetails'));
    } finally {
      setLoading(false);
    }
  }, [partyId, t]);

  const fetchPlayersAndBalances = useCallback(async () => {
    const { data: membersData, error: membersError } = await supabase
      .from('party_members')
      .select('user_id, display_name')
      .eq('party_id', partyId);
    if (membersError) throw membersError;

    const playersWithBalances = await Promise.all(
      membersData.map(async (member) => {
        const { data: ledgerData, error: ledgerError } = await supabase
          .from('ledger')
          .select('amount_cents')
          .eq('party_id', partyId)
          .eq('actor_id', member.user_id);
        if (ledgerError) throw ledgerError;
        const balance = ledgerData.reduce((acc, entry) => acc + entry.amount_cents, 0);
        return { id: member.user_id, display_name: member.display_name, balance };
      })
    );
    setPlayers(playersWithBalances);
  }, [partyId]);

  const fetchPot = useCallback(async () => {
    const { data, error } = await supabase
      .from('pots')
      .select('id, amount_cents')
      .eq('party_id', partyId)
      .single();
    
    if (error && error.code === 'PGRST116') { // "No rows found"
      const { data: newPot, error: newPotError } = await supabase
        .from('pots')
        .insert({ party_id: partyId, amount_cents: 0 })
        .select('id, amount_cents')
        .single();
      if (newPotError) throw newPotError;
      setPot(newPot);
    } else if (error) {
      throw error;
    } else {
      setPot(data);
    }
  }, [partyId]);

  const handleRebuy = () => {
    Alert.alert(
      t('confirmRebuy'),
      t('areYouSureRebuy', { amount: (party!.buy_in / 100).toFixed(2) }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('ok'),
          onPress: async () => {
            try {
              const { error } = await supabase.from('ledger').insert({
                party_id: partyId,
                actor_id: user!.id,
                type: 'REBUY',
                amount_cents: party!.buy_in,
              });
              if (error) throw error;
            } catch (error: any) {
              Alert.alert(t('error'), error.message || t('failedToProcessRebuy'));
            }
          },
        },
      ]
    );
  };

  const onAddPot = async (amountToAdd: number) => {
    try {
      const { error } = await supabase.rpc('add_to_pot', { 
        p_party_id: partyId, 
        p_user_id: user!.id, 
        p_amount_cents: amountToAdd 
      });
      if (error) throw error;
    } catch (error: any) {
      Alert.alert(t('error'), error.message || t('failedToAddToPot'));
    }
    setAddToPotModalVisible(false);
  };

  const handleSharePartyCode = () => {
    Clipboard.setString(party!.code);
    Alert.alert(t('partyCodeCopied'), t('partyCodeCopiedToClipboard'));
  };

  useEffect(() => {
    fetchPartyData();
    const channel = supabase.channel(`party-${partyId}`);
    channel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ledger', filter: `party_id=eq.${partyId}` }, () => {
        fetchPlayersAndBalances();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'party_members', filter: `party_id=eq.${partyId}` }, () => {
        fetchPlayersAndBalances();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pots', filter: `party_id=eq.${partyId}` }, (payload) => {
        setPot(payload.new as Pot);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [partyId, fetchPartyData, fetchPlayersAndBalances, fetchPot]);

  if (loading) {
    return <ActivityIndicator style={{ flex: 1, justifyContent: 'center' }} />;
  }

  if (!party) {
    return <Text style={{ color: theme.colors.text }}>{t('partyNotFound')}</Text>;
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <AddToPotModal 
        visible={isAddToPotModalVisible} 
        onClose={() => setAddToPotModalVisible(false)} 
        onAdd={onAddPot} 
      />
      <Text style={[styles.partyName, { color: theme.colors.text }]}>{party.name}</Text>
      <View style={styles.potContainer}>
        <Text style={[styles.potLabel, { color: theme.colors.text }]}>{t('currentPot')}</Text>
        <Text style={[styles.potAmount, { color: theme.colors.text }]}>${((pot?.amount_cents ?? 0) / 100).toFixed(2)}</Text>
      </View>
      <Text style={[styles.header, { color: theme.colors.text }]}>{t('players')}</Text>
      <FlatList
        data={players}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={[styles.playerItem, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <Text style={[styles.playerName, { color: theme.colors.text }]}>{item.display_name}</Text>
            <Text style={[styles.playerBalance, { color: theme.colors.text }]}>${(item.balance / 100).toFixed(2)}</Text>
          </View>
        )}
      />
      <View style={styles.actionsContainer}>
        <Button title={t('shareCode')} onPress={handleSharePartyCode} color={theme.colors.primary} />
        <Button title={t('rebuy')} onPress={handleRebuy} color={theme.colors.primary} />
        <Button title={t('addToPot')} onPress={() => setAddToPotModalVisible(true)} color={theme.colors.primary} />
        <Button title={t('history')} onPress={() => navigation.navigate('History', { partyId, hostId: party.host_id })} color={theme.colors.primary} />
        <Button title={t('settle')} onPress={() => navigation.navigate('Settlement', { partyId })} color={theme.colors.primary} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  partyName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  potContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  potLabel: {
    fontSize: 18,
  },
  potAmount: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  header: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
  },
  playerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    borderRadius: 5,
    borderWidth: 1,
    marginBottom: 10,
  },
  playerName: {
    fontSize: 18,
  },
  playerBalance: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  actionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
  },
});

export default PartyLobbyScreen;
