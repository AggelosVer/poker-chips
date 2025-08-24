import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useAuth } from '../contexts/AuthContext';

import OnboardingScreen from '../screens/OnboardingScreen';
import PartyListScreen from '../screens/PartyListScreen';
import PartyLobbyScreen from '../screens/PartyLobbyScreen';
import CreatePartyScreen from '../screens/CreatePartyScreen';
import JoinPartyScreen from '../screens/JoinPartyScreen';
import SettlementScreen from '../screens/SettlementScreen';
import HistoryScreen from '../screens/HistoryScreen'; // Import the new screen
import { View, ActivityIndicator } from 'react-native';

export type RootStackParamList = {
  Onboarding: undefined;
  PartyList: undefined;
  PartyLobby: { partyId: string };
  CreateParty: undefined;
  JoinParty: undefined;
  Settlement: { partyId: string };
  History: { partyId: string, hostId: string }; // Add the new screen to the param list
};

const Stack = createStackNavigator<RootStackParamList>();

const RootNavigator = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {user ? (
          <>
            <Stack.Screen name="PartyList" component={PartyListScreen} options={{ title: 'Your Parties' }} />
            <Stack.Screen name="PartyLobby" component={PartyLobbyScreen} options={{ title: 'Party Lobby' }} />
            <Stack.Screen name="CreateParty" component={CreatePartyScreen} options={{ title: 'Create Party' }} />
            <Stack.Screen name="JoinParty" component={JoinPartyScreen} options={{ title: 'Join Party' }} />
            <Stack.Screen name="Settlement" component={SettlementScreen} options={{ title: 'Settle Party' }} />
            <Stack.Screen name="History" component={HistoryScreen} options={{ title: 'Party History' }} />
          </>
        ) : (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default RootNavigator;
