import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Button, FlatList, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { supabase } from '../api/supabase';
import { useAuth } from '../contexts/AuthContext';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/RootNavigator';
import { useIsFocused } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type PartyListScreenNavigationProp = StackNavigationProp<RootStackParamList, 'PartyList'>;

type Props = {
  navigation: PartyListScreenNavigationProp;
};

type Party = {
  id: string;
  name: string;
};

const PartyListScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { user } = useAuth();
  const [parties, setParties] = useState<Party[]>([]);
  const [loading, setLoading] = useState(true);
  const isFocused = useIsFocused();

  const fetchParties = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('party_members')
        .select('parties (*)')
        .eq('user_id', user.id);

      if (error) throw error;

      const userParties = data.map((item: any) => item.parties) as Party[];
      setParties(userParties);
    } catch (error: any) {
      Alert.alert(t('error'), error.message);
    } finally {
      setLoading(false);
    }
  }, [user, t]);

  useEffect(() => {
    if (isFocused) {
      fetchParties();
    }
  }, [isFocused, fetchParties]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.buttonContainer}>
        <Button
          title={t('createNewParty')}
          onPress={() => navigation.navigate('CreateParty')}
          color={theme.colors.primary}
        />
        <Button
          title={t('joinParty')}
          onPress={() => navigation.navigate('JoinParty')}
          color={theme.colors.primary}
        />
      </View>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 20 }} color={theme.colors.text} />
      ) : (
        <FlatList
          data={parties}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity 
              onPress={() => navigation.navigate('PartyLobby', { partyId: item.id })}
              style={[styles.partyItem, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]} 
            >
              <Text style={[styles.partyName, { color: theme.colors.text }]}>{item.name}</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={[styles.emptyText, { color: theme.colors.text }]}>{t('noParties')}</Text>}
          onRefresh={fetchParties}
          refreshing={loading}
          style={{ marginTop: 10 }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  partyItem: {
    padding: 20,
    marginVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  partyName: {
    fontSize: 20,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 50,
    fontSize: 18,
  },
});

export default PartyListScreen;
