import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Types
interface Transaction {
  id: string;
  amount: number;
  description: string;
  category_id: string;
  type: 'income' | 'expense';
  payment_method: string;
  date: string;
  category?: Category;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: 'income' | 'expense';
}

interface FinancialSummary {
  total_income: number;
  total_expenses: number;
  balance: number;
  currency: string;
}

const COLORS = {
  dark: '#0A0A0A',
  darkSecondary: '#1A1A1A',
  darkTertiary: '#2A2A2A',
  primary: '#6366F1',
  income: '#10B981',
  expense: '#EF4444',
  text: '#FFFFFF',
  textSecondary: '#9CA3AF',
  border: '#374151',
};

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Dinheiro', icon: 'cash' },
  { value: 'card', label: 'Cartão', icon: 'card' },
  { value: 'pix', label: 'PIX', icon: 'flash' },
  { value: 'bank_slip', label: 'Boleto', icon: 'document-text' },
  { value: 'transfer', label: 'Transferência', icon: 'swap-horizontal' },
];

export default function Index() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [formLoading, setFormLoading] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    amount: '',
    description: '',
    category_id: '',
    type: 'expense' as 'income' | 'expense',
    payment_method: 'cash',
    date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      setLoading(true);
      await Promise.all([
        initializeCategories(),
        loadCategories(),
        loadTransactions(),
        loadSummary(),
      ]);
    } catch (error) {
      console.error('Error initializing app:', error);
      Alert.alert('Erro', 'Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  const initializeCategories = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/init-categories`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to initialize categories');
    } catch (error) {
      console.error('Error initializing categories:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/categories`);
      if (!response.ok) throw new Error('Failed to load categories');
      const data = await response.json();
      setCategories(data);
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const loadTransactions = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/transactions`);
      if (!response.ok) throw new Error('Failed to load transactions');
      const data = await response.json();
      
      // Add category info to transactions
      const transactionsWithCategories = data.map((transaction: Transaction) => ({
        ...transaction,
        category: categories.find(cat => cat.id === transaction.category_id),
      }));
      
      setTransactions(transactionsWithCategories);
    } catch (error) {
      console.error('Error loading transactions:', error);
    }
  };

  const loadSummary = async () => {
    try {
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/summary`);
      if (!response.ok) throw new Error('Failed to load summary');
      const data = await response.json();
      setSummary(data);
    } catch (error) {
      console.error('Error loading summary:', error);
    }
  };

  const handleSubmit = async () => {
    if (!formData.amount || !formData.description || !formData.category_id) {
      Alert.alert('Erro', 'Preencha todos os campos obrigatórios');
      return;
    }

    try {
      setFormLoading(true);
      const response = await fetch(`${EXPO_PUBLIC_BACKEND_URL}/api/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          amount: parseFloat(formData.amount),
          date: new Date(formData.date + 'T00:00:00').toISOString(),
        }),
      });

      if (!response.ok) throw new Error('Failed to create transaction');
      
      // Reset form
      setFormData({
        amount: '',
        description: '',
        category_id: '',
        type: 'expense',
        payment_method: 'cash',
        date: new Date().toISOString().split('T')[0],
      });
      
      setModalVisible(false);
      
      // Reload data
      await Promise.all([loadTransactions(), loadSummary()]);
      
      Alert.alert('Sucesso', 'Lançamento criado com sucesso!');
    } catch (error) {
      console.error('Error creating transaction:', error);
      Alert.alert('Erro', 'Erro ao criar lançamento');
    } finally {
      setFormLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const getIconName = (iconName: string): keyof typeof Ionicons.glyphMap => {
    const iconMap: { [key: string]: keyof typeof Ionicons.glyphMap } = {
      restaurant: 'restaurant',
      car: 'car',
      home: 'home',
      medical: 'medical',
      school: 'school',
      happy: 'happy',
      bag: 'bag',
      receipt: 'receipt',
      cash: 'cash',
      briefcase: 'briefcase',
      'trending-up': 'trending-up',
      'add-circle': 'add-circle',
      flash: 'flash',
      card: 'card',
      'document-text': 'document-text',
      'swap-horizontal': 'swap-horizontal',
    };
    return iconMap[iconName] || 'help-circle';
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={[styles.text, { marginTop: 16 }]}>Carregando...</Text>
      </View>
    );
  }

  const filteredCategories = categories.filter(cat => cat.type === formData.type);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.dark} />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Controle Financeiro</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
          accessibilityLabel="Adicionar lançamento"
          accessibilityRole="button"
        >
          <Ionicons name="add" size={24} color={COLORS.text} />
        </TouchableOpacity>
      </View>

      {/* Summary Cards */}
      {summary && (
        <View style={styles.summaryContainer}>
          <View style={[styles.summaryCard, { backgroundColor: COLORS.income + '20' }]}>
            <Ionicons name="trending-up" size={24} color={COLORS.income} />
            <Text style={styles.summaryLabel}>Receitas</Text>
            <Text style={[styles.summaryValue, { color: COLORS.income }]}>
              {formatCurrency(summary.total_income)}
            </Text>
          </View>
          
          <View style={[styles.summaryCard, { backgroundColor: COLORS.expense + '20' }]}>
            <Ionicons name="trending-down" size={24} color={COLORS.expense} />
            <Text style={styles.summaryLabel}>Despesas</Text>
            <Text style={[styles.summaryValue, { color: COLORS.expense }]}>
              {formatCurrency(summary.total_expenses)}
            </Text>
          </View>
          
          <View style={[styles.summaryCard, { backgroundColor: COLORS.primary + '20' }]}>
            <Ionicons name="wallet" size={24} color={COLORS.primary} />
            <Text style={styles.summaryLabel}>Saldo</Text>
            <Text style={[styles.summaryValue, { color: summary.balance >= 0 ? COLORS.income : COLORS.expense }]}>
              {formatCurrency(summary.balance)}
            </Text>
          </View>
        </View>
      )}

      {/* Transactions List */}
      <View style={styles.transactionsContainer}>
        <Text style={styles.sectionTitle}>Lançamentos Recentes</Text>
        <ScrollView style={styles.transactionsList} showsVerticalScrollIndicator={false}>
          {transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyStateText}>Nenhum lançamento encontrado</Text>
              <Text style={styles.emptyStateSubtext}>
                Adicione seu primeiro lançamento tocando no botão +
              </Text>
            </View>
          ) : (
            transactions.map((transaction) => {
              const category = categories.find(cat => cat.id === transaction.category_id);
              return (
                <View key={transaction.id} style={styles.transactionItem}>
                  <View style={[styles.categoryIcon, { backgroundColor: category?.color + '20' }]}>
                    <Ionicons 
                      name={getIconName(category?.icon || 'help-circle')} 
                      size={20} 
                      color={category?.color || COLORS.textSecondary} 
                    />
                  </View>
                  <View style={styles.transactionInfo}>
                    <Text style={styles.transactionDescription}>{transaction.description}</Text>
                    <Text style={styles.transactionCategory}>{category?.name}</Text>
                    <Text style={styles.transactionDate}>{formatDate(transaction.date)}</Text>
                  </View>
                  <Text style={[
                    styles.transactionAmount,
                    { color: transaction.type === 'income' ? COLORS.income : COLORS.expense }
                  ]}>
                    {transaction.type === 'income' ? '+' : '-'}
                    {formatCurrency(Math.abs(transaction.amount))}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Add Transaction Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo Lançamento</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
              {/* Type Selection */}
              <Text style={styles.formLabel}>Tipo</Text>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    formData.type === 'income' && styles.typeButtonActive,
                  ]}
                  onPress={() => setFormData({ ...formData, type: 'income', category_id: '' })}
                >
                  <Ionicons name="trending-up" size={20} color={formData.type === 'income' ? COLORS.text : COLORS.textSecondary} />
                  <Text style={[
                    styles.typeButtonText,
                    formData.type === 'income' && styles.typeButtonTextActive,
                  ]}>
                    Receita
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    formData.type === 'expense' && styles.typeButtonActive,
                  ]}
                  onPress={() => setFormData({ ...formData, type: 'expense', category_id: '' })}
                >
                  <Ionicons name="trending-down" size={20} color={formData.type === 'expense' ? COLORS.text : COLORS.textSecondary} />
                  <Text style={[
                    styles.typeButtonText,
                    formData.type === 'expense' && styles.typeButtonTextActive,
                  ]}>
                    Despesa
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Amount */}
              <Text style={styles.formLabel}>Valor *</Text>
              <TextInput
                style={styles.formInput}
                value={formData.amount}
                onChangeText={(text) => setFormData({ ...formData, amount: text })}
                placeholder="R$ 0,00"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="numeric"
              />

              {/* Description */}
              <Text style={styles.formLabel}>Descrição *</Text>
              <TextInput
                style={styles.formInput}
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                placeholder="Descreva o lançamento"
                placeholderTextColor={COLORS.textSecondary}
              />

              {/* Category */}
              <Text style={styles.formLabel}>Categoria *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categorySelector}>
                {filteredCategories.map((category) => (
                  <TouchableOpacity
                    key={category.id}
                    style={[
                      styles.categoryOption,
                      formData.category_id === category.id && styles.categoryOptionActive,
                      { borderColor: category.color }
                    ]}
                    onPress={() => setFormData({ ...formData, category_id: category.id })}
                  >
                    <Ionicons 
                      name={getIconName(category.icon)} 
                      size={20} 
                      color={formData.category_id === category.id ? COLORS.text : category.color} 
                    />
                    <Text style={[
                      styles.categoryOptionText,
                      formData.category_id === category.id && styles.categoryOptionTextActive,
                    ]}>
                      {category.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Payment Method */}
              <Text style={styles.formLabel}>Forma de Pagamento</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.paymentSelector}>
                {PAYMENT_METHODS.map((method) => (
                  <TouchableOpacity
                    key={method.value}
                    style={[
                      styles.paymentOption,
                      formData.payment_method === method.value && styles.paymentOptionActive,
                    ]}
                    onPress={() => setFormData({ ...formData, payment_method: method.value })}
                  >
                    <Ionicons 
                      name={getIconName(method.icon)} 
                      size={20} 
                      color={formData.payment_method === method.value ? COLORS.text : COLORS.textSecondary} 
                    />
                    <Text style={[
                      styles.paymentOptionText,
                      formData.payment_method === method.value && styles.paymentOptionTextActive,
                    ]}>
                      {method.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Date */}
              <Text style={styles.formLabel}>Data</Text>
              <TextInput
                style={styles.formInput}
                value={formData.date}
                onChangeText={(text) => setFormData({ ...formData, date: text })}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.textSecondary}
              />

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, formLoading && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={formLoading}
              >
                {formLoading ? (
                  <ActivityIndicator color={COLORS.text} />
                ) : (
                  <Text style={styles.submitButtonText}>Salvar Lançamento</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.dark,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: COLORS.text,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  addButton: {
    width: 40,
    height: 40,
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.darkSecondary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 8,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  transactionsContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
  },
  transactionsList: {
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 18,
    color: COLORS.textSecondary,
    marginTop: 16,
    fontWeight: '600',
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.darkSecondary,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  transactionCategory: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  transactionDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.darkSecondary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  form: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
    marginTop: 16,
  },
  formInput: {
    backgroundColor: COLORS.darkTertiary,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  typeButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  typeButtonText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  typeButtonTextActive: {
    color: COLORS.text,
  },
  categorySelector: {
    flexDirection: 'row',
  },
  categoryOption: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 12,
    minWidth: 80,
    gap: 4,
  },
  categoryOptionActive: {
    backgroundColor: COLORS.primary,
  },
  categoryOptionText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  categoryOptionTextActive: {
    color: COLORS.text,
  },
  paymentSelector: {
    flexDirection: 'row',
  },
  paymentOption: {
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 12,
    minWidth: 80,
    gap: 4,
  },
  paymentOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  paymentOptionText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  paymentOptionTextActive: {
    color: COLORS.text,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
});