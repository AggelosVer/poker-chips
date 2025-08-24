import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Button, FlatList, TouchableOpacity, Alert, Linking } from 'react-native';
import { supabase } from '../api/supabase';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type SettlementScreenRouteProp = RouteProp<RootStackParamList, 'Settlement'>;

type Props = {
  route: SettlementScreenRouteProp;
  navigation: any; // TODO: type this properly
};

type Player = {
  id: string;
  display_name: string;
  balance: number;
  net: number;
};

type Settlement = {
  from: string;
  to: string;
  amount: number;
};

const SettlementScreen = ({ route, navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { partyId } = route.params;
  const [players, setPlayers] = useState<Player[]>([]);
  const [winners, setWinners] = useState<string[]>([]);
  const [pot, setPot] = useState(0);
  const [settlement, setSettlement] = useState<Settlement[] | null>(null);

  const fetchPlayersAndPot = useCallback(async () => {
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
        return { id: member.user_id, display_name: member.display_name, balance, net: 0 };
      })
    );
    setPlayers(playersWithBalances);

    const { data: potData, error: potError } = await supabase
      .from('pots')
      .select('amount_cents')
      .eq('party_id', partyId)
      .single();
    if (potError) throw potError;
    setPot(potData.amount_cents);

  }, [partyId]);

  useEffect(() => {
    fetchPlayersAndPot();
  }, [fetchPlayersAndPot]);

  const toggleWinner = (playerId: string) => {
    setWinners(prev => 
      prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]
    );
  };

  const handleSettle = async () => {
    if (winners.length === 0) {
      Alert.alert(t('error'), t('selectWinner'));
      return;
    }

    const amountPerWinner = pot / winners.length;

    const finalPlayers = players.map(p => {
      const winnings = winners.includes(p.id) ? amountPerWinner : 0;
      const totalInvested = p.balance;
      const net = winnings - totalInvested;
      return { ...p, net };
    });

    const debtors = finalPlayers.filter(p => p.net < 0).sort((a, b) => a.net - b.net);
    const creditors = finalPlayers.filter(p => p.net > 0).sort((a, b) => b.net - a.net);
    
    const settlements: Settlement[] = [];

    let debtorIndex = 0;
    let creditorIndex = 0;

    while(debtorIndex < debtors.length && creditorIndex < creditors.length) {
      const debtor = debtors[debtorIndex];
      const creditor = creditors[creditorIndex];
      const amountToSettle = Math.min(-debtor.net, creditor.net);

      settlements.push({ 
        from: debtor.display_name, 
        to: creditor.display_name, 
        amount: amountToSettle 
      });

      debtor.net += amountToSettle;
      creditor.net -= amountToSettle;

      if (debtor.net === 0) debtorIndex++;
      if (creditor.net === 0) creditorIndex++;
    }

    setSettlement(settlements);
  };

  const handlePaymentLink = (type: string, amount: number, to: string) => {
    let url = '';
    switch (type) {
      case 'revolut':
        url = `revolut://send?amount=${amount / 100}&currency=USD&to=${to}`;
        break;
      case 'paypal':
        url = `https://paypal.me/${to}/${amount / 100}`;
        break;
      case 'iban':
        Alert.alert(t('ibanDetails'), `IBAN for ${to}: [Placeholder IBAN]`);
        return;
      default:
        return;
    }
    Linking.openURL(url).catch(() => Alert.alert(t('error'), t('cannotOpenApp')));
  };

  if (settlement) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.title, { color: theme.colors.text }]}>{t('settlement')}</Text>
        <FlatList
          data={settlement}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item }) => (
            <View style={[styles.settlementItem, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <Text style={[styles.settlementText, { color: theme.colors.text }]}>
                {t('owes', { from: item.from, to: item.to, amount: (item.amount / 100).toFixed(2) })}
              </Text>
              <View style={styles.paymentButtons}>
                <Button title="Revolut" onPress={() => handlePaymentLink('revolut', item.amount, item.to)} color={theme.colors.primary} />
                <Button title="PayPal" onPress={() => handlePaymentLink('paypal', item.amount, item.to)} color={theme.colors.primary} />
                <Button title="IBAN" onPress={() => handlePaymentLink('iban', item.amount, item.to)} color={theme.colors.primary} />
              </View>
            </View>
          )}
        />
        <Button title={t('done')} onPress={() => navigation.navigate('PartyList')} color={theme.colors.primary} />
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('selectWinner')}</Text>
      <Text style={[styles.pot, { color: theme.colors.text }]}>{t('totalPot', { amount: (pot / 100).toFixed(2) })}</Text>
      <FlatList
        data={players}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={[styles.playerItem, winners.includes(item.id) && styles.winnerItem, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
            onPress={() => toggleWinner(item.id)}
          >
            <Text style={[styles.playerName, { color: theme.colors.text }]}>{item.display_name}</Text>
          </TouchableOpacity>
        )}
      />
      <Button title={t('calculateSettlement')} onPress={handleSettle} disabled={winners.length === 0} color={theme.colors.primary} />
    </View>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Button, FlatList, TouchableOpacity, Alert, Linking } from 'react-native';
import { supabase } from '../api/supabase';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type SettlementScreenRouteProp = RouteProp<RootStackParamList, 'Settlement'>;

type Props = {
  route: SettlementScreenRouteProp;
  navigation: any; // TODO: type this properly
};

type Player = {
  id: string;
  display_name: string;
  balance: number;
  net: number;
};

type Settlement = {
  from: string;
  to: string;
  amount: number;
};

const SettlementScreen = ({ route, navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { partyId } = route.params;
  const [players, setPlayers] = useState<Player[]>([]);
  const [winners, setWinners] = useState<string[]>([]);
  const [pot, setPot] = useState(0);
  const [settlement, setSettlement] = useState<Settlement[] | null>(null);

  const fetchPlayersAndPot = useCallback(async () => {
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
        return { id: member.user_id, display_name: member.display_name, balance, net: 0 };
      })
    );
    setPlayers(playersWithBalances);

    const { data: potData, error: potError } = await supabase
      .from('pots')
      .select('amount_cents')
      .eq('party_id', partyId)
      .single();
    if (potError) throw potError;
    setPot(potData.amount_cents);

  }, [partyId]);

  useEffect(() => {
    fetchPlayersAndPot();
  }, [fetchPlayersAndPot]);

  const toggleWinner = (playerId: string) => {
    setWinners(prev => 
      prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]
    );
  };

  const handleSettle = async () => {
    if (winners.length === 0) {
      Alert.alert(t('error'), t('selectWinner'));
      return;
    }

    const amountPerWinner = pot / winners.length;

    const finalPlayers = players.map(p => {
      const winnings = winners.includes(p.id) ? amountPerWinner : 0;
      const totalInvested = p.balance;
      const net = winnings - totalInvested;
      return { ...p, net };
    });

    const debtors = finalPlayers.filter(p => p.net < 0).sort((a, b) => a.net - b.net);
    const creditors = finalPlayers.filter(p => p.net > 0).sort((a, b) => b.net - a.net);
    
    const settlements: Settlement[] = [];

    let debtorIndex = 0;
    let creditorIndex = 0;

    while(debtorIndex < debtors.length && creditorIndex < creditors.length) {
      const debtor = debtors[debtorIndex];
      const creditor = creditors[creditorIndex];
      const amountToSettle = Math.min(-debtor.net, creditor.net);

      settlements.push({ 
        from: debtor.display_name, 
        to: creditor.display_name, 
        amount: amountToSettle 
      });

      debtor.net += amountToSettle;
      creditor.net -= amountToSettle;

      if (debtor.net === 0) debtorIndex++;
      if (creditor.net === 0) creditorIndex++;
    }

    setSettlement(settlements);
  };

  const handlePaymentLink = (type: string, amount: number, to: string) => {
    let url = '';
    switch (type) {
      case 'revolut':
        url = `revolut://send?amount=${amount / 100}&currency=USD&to=${to}`;
        break;
      case 'paypal':
        url = `https://paypal.me/${to}/${amount / 100}`;
        break;
      case 'iban':
        Alert.alert(t('ibanDetails'), `IBAN for ${to}: [Placeholder IBAN]`);
        return;
      default:
        return;
    }
    Linking.openURL(url).catch(() => Alert.alert(t('error'), t('cannotOpenApp')));
  };

  if (settlement) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.title, { color: theme.colors.text }]}>{t('settlement')}</Text>
        <FlatList
          data={settlement}
          keyExtractor={(item, index) => index.toString()}
          renderItem={({ item }) => (
            <View style={[styles.settlementItem, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <Text style={[styles.settlementText, { color: theme.colors.text }]}>
                {t('owes', { from: item.from, to: item.to, amount: (item.amount / 100).toFixed(2) })}
              </Text>
              <View style={styles.paymentButtons}>
                <Button title="Revolut" onPress={() => handlePaymentLink('revolut', item.amount, item.to)} color={theme.colors.primary} />
                <Button title="PayPal" onPress={() => handlePaymentLink('paypal', item.amount, item.to)} color={theme.colors.primary} />
                <Button title="IBAN" onPress={() => handlePaymentLink('iban', item.amount, item.to)} color={theme.colors.primary} />
              </View>
            </View>
          )}
        />
        <Button title={t('done')} onPress={() => navigation.navigate('PartyList')} color={theme.colors.primary} />
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('selectWinner')}</Text>
      <Text style={[styles.pot, { color: theme.colors.text }]}>{t('totalPot', { amount: (pot / 100).toFixed(2) })}</Text>
      <FlatList
        data={players}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={[styles.playerItem, winners.includes(item.id) && { backgroundColor: theme.colors.primary + '30' }, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
            onPress={() => toggleWinner(item.id)}
          >
            <Text style={[styles.playerName, { color: theme.colors.text }]}>{item.display_name}</Text>
          </TouchableOpacity>
        )}
      />
      <Button title={t('calculateSettlement')} onPress={handleSettle} disabled={winners.length === 0} color={theme.colors.primary} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 28, fontWeight: 'bold', textAlign: 'center', marginBottom: 15 },
  pot: { fontSize: 22, textAlign: 'center', marginBottom: 25 },
  playerItem: { padding: 15, marginVertical: 8, borderRadius: 8, borderWidth: 1 },
  winnerItem: { }, // Handled by inline style
  playerName: { fontSize: 18 },
  settlementItem: {
    padding: 15,
    marginVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  settlementText: { fontSize: 18, paddingVertical: 10 },
  paymentButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
});

export default SettlementScreen;


export default SettlementScreen;
