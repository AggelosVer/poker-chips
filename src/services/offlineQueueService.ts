import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../api/supabase';

const OFFLINE_QUEUE_KEY = 'offline_action_queue';

interface QueuedAction {
  type: string;
  payload: any;
}

export async function saveActionToQueue(action: QueuedAction) {
  try {
    const existingQueueString = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    const existingQueue: QueuedAction[] = existingQueueString ? JSON.parse(existingQueueString) : [];
    existingQueue.push(action);
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existingQueue));
    console.log('Action saved to offline queue:', action);
  } catch (error) {
    console.error('Error saving action to queue:', error);
  }
}

export async function processOfflineQueue() {
  try {
    const existingQueueString = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    const existingQueue: QueuedAction[] = existingQueueString ? JSON.parse(existingQueueString) : [];

    if (existingQueue.length === 0) {
      console.log('Offline queue is empty.');
      return;
    }

    console.log(`Processing ${existingQueue.length} offline actions...`);

    for (const action of existingQueue) {
      try {
        switch (action.type) {
          case 'REBUY':
            await supabase.from('ledger').insert(action.payload);
            break;
          case 'ADD_TO_POT':
            await supabase.rpc('add_to_pot', action.payload);
            break;
          // Add other action types here
          default:
            console.warn('Unknown action type in queue:', action.type);
        }
        console.log('Successfully processed offline action:', action);
      } catch (actionError) {
        console.error('Error processing offline action:', action, actionError);
        // Depending on your strategy, you might re-queue failed actions
      }
    }

    await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
    console.log('Offline queue processed and cleared.');
  } catch (error) {
    console.error('Error processing offline queue:', error);
  }
}
