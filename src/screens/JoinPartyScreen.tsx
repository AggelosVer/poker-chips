import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Alert } from 'react-native';
import { supabase } from '../api/supabase';
import { useAuth } from '../contexts/AuthContext';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type JoinPartyScreenNavigationProp = StackNavigationProp<RootStackParamList, 'JoinParty'>;

type Props = {
  navigation: JoinPartyScreenNavigationProp;
};

const JoinPartyScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { user } = useAuth();
  const [partyCode, setPartyCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoinParty = async () => {
    if (!partyCode) {
      Alert.alert(t('error'), t('enterPartyCode'));
      return;
    }

    setLoading(true);
    try {
      const { data: party, error: partyError } = await supabase
        .from('parties')
        .select('id, buy_in')
        .eq('code', partyCode.toUpperCase())
        .single();

      if (partyError || !party) {
        throw new Error(t('partyNotFound'));
      }

      const { data: existingMember } = await supabase
        .from('party_members')
        .select('id')
        .eq('party_id', party.id)
        .eq('user_id', user!.id)
        .single();

      if (existingMember) {
        Alert.alert(t('alreadyMember'), t('alreadyInParty'));
        navigation.replace('PartyLobby', { partyId: party.id });
        return;
      }

      const { error: memberError } = await supabase.from('party_members').insert({
        party_id: party.id,
        user_id: user!.id,
        display_name: user!.email?.split('@')[0] || 'New Player',
      });

      if (memberError) throw memberError;

      const { error: ledgerError } = await supabase.from('ledger').insert({
        party_id: party.id,
        actor_id: user!.id,
        type: 'BUY_IN',
        amount_cents: party.buy_in,
      });

      if (ledgerError) throw ledgerError;

      Alert.alert(t('success'), t('joinedParty'));
      navigation.replace('PartyLobby', { partyId: party.id });

    } catch (error: any) {
      Alert.alert(t('error'), error.message || t('failedToJoinParty'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>{t('joinPartyTitle')}</Text>
      <TextInput
        style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text }]}
        placeholder={t('partyCodeLabel')}
        placeholderTextColor={theme.colors.text}
        value={partyCode}
        onChangeText={setPartyCode}
        autoCapitalize="characters"
      />
      <Button
        title={loading ? t('joining') : t('joinPartyButton')}
        onPress={handleJoinParty}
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
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    height: 50,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 20,
    textAlign: 'center',
    fontSize: 18,
  },
});

export default JoinPartyScreen;
