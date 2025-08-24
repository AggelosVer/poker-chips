import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert } from 'react-native';
import { supabase } from '../api/supabase';
import { useAuth } from '../contexts/AuthContext';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type CreatePartyScreenNavigationProp = StackNavigationProp<RootStackParamList, 'CreateParty'>;

type Props = {
  navigation: CreatePartyScreenNavigationProp;
};

const CreatePartyScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { user } = useAuth();
  const [partyName, setPartyName] = useState('');
  const [buyIn, setBuyIn] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(false);

  const handleCreateParty = async () => {
    if (!partyName || !buyIn || !currency) {
      Alert.alert(t('error'), t('fillAllFields'));
      return;
    }

    setLoading(true);
    try {
      const buyInCents = parseInt(buyIn, 10) * 100;

      const { data: partyData, error: partyError } = await supabase
        .from('parties')
        .insert({
          name: partyName,
          code: Math.random().toString(36).substring(2, 8).toUpperCase(),
          host_id: user!.id,
          buy_in: buyInCents,
          currency: currency,
        })
        .select()
        .single();

      if (partyError) throw partyError;

      const { error: memberError } = await supabase.from('party_members').insert({
        party_id: partyData.id,
        user_id: user!.id,
        display_name: user!.email?.split('@')[0] || 'Host',
      });

      if (memberError) throw memberError;

      const { error: ledgerError } = await supabase.from('ledger').insert({
        party_id: partyData.id,
        actor_id: user!.id,
        type: 'BUY_IN',
        amount_cents: buyInCents,
      });

      if (ledgerError) throw ledgerError;

      Alert.alert(t('success'), t('partyCreated'));
      navigation.replace('PartyLobby', { partyId: partyData.id });

    } catch (error: any) {
      Alert.alert(t('error'), error.message || t('failedToCreateParty'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('createPartyTitle')}</Text>
      <TextInput
        style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text }]}
        placeholder={t('partyNameLabel')}
        placeholderTextColor={theme.colors.text}
        value={partyName}
        onChangeText={setPartyName}
      />
      <TextInput
        style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text }]}
        placeholder={t('buyInAmountLabel')}
        placeholderTextColor={theme.colors.text}
        value={buyIn}
        onChangeText={setBuyIn}
        keyboardType="numeric"
      />
      <TextInput
        style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text }]}
        placeholder={t('currencyLabel')}
        placeholderTextColor={theme.colors.text}
        value={currency}
        onChangeText={setCurrency}
      />
      <Button
        title={loading ? t('creating') : t('createPartyButton')}
        onPress={handleCreateParty}
        disabled={loading}
        color={theme.colors.primary}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  input: {
    width: '100%',
    height: 50,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 20,
  },
});

export default CreatePartyScreen;
