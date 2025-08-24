import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
  visible: boolean;
  onClose: () => void;
  onAdd: (amount: number) => void;
};

const PRESET_AMOUNTS = [100, 500, 1000, 2000]; // in cents

const AddToPotModal = ({ visible, onClose, onAdd }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [amount, setAmount] = useState('');

  const handleAdd = () => {
    const amountCents = parseInt(amount, 10);
    if (isNaN(amountCents) || amountCents <= 0) {
      Alert.alert(t('error'), t('invalidAmount'));
      return; 
    }
    onAdd(amountCents);
    setAmount('');
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.centeredView}>
        <View style={[styles.modalView, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.modalText, { color: theme.colors.text }]}>{t('addToPot')}</Text>
          <View style={styles.presetContainer}>
            {PRESET_AMOUNTS.map(preset => (
              <TouchableOpacity 
                key={preset} 
                style={[styles.presetButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]} 
                onPress={() => onAdd(preset)}
              >
                <Text style={{ color: theme.colors.text }}>${preset / 100}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={[styles.input, { borderColor: theme.colors.border, color: theme.colors.text }]}
            placeholder={t('customAmount')}
            placeholderTextColor={theme.colors.text}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
          <View style={styles.buttonContainer}>
            <Button title={t('cancel')} onPress={onClose} color={theme.colors.notification} />
            <Button title={t('add')} onPress={handleAdd} color={theme.colors.primary} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalView: {
    margin: 20,
    borderRadius: 20,
    padding: 35,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    width: '80%',
  },
  modalText: {
    marginBottom: 15,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: 'bold',
  },
  presetContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 20,
  },
  presetButton: {
    padding: 10,
    borderRadius: 5,
    borderWidth: 1,
  },
  input: {
    width: '100%',
    height: 40,
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
});

export default AddToPotModal;
