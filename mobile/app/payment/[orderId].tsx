import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as Clipboard from 'expo-clipboard';
import { Colors, getThemeColors } from '../../src/constants/theme';
import GoldButton from '../../src/components/GoldButton';
import api from '../../src/api/axios';
import { getSocket } from '../../src/api/socket';
import { useApp } from '../../src/context/AppContext';
import { Order } from '../../src/types';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

export default function PaymentScreen() {
  const { orderId } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fetchOrders, darkMode } = useApp();
  const theme = getThemeColors(darkMode);

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const isRedirecting = useRef(false);

  const handleSuccess = () => {
    if (isRedirecting.current) return;
    isRedirecting.current = true;
    fetchOrders();
    router.replace(`/order-success/${orderId}`);
  };

  useEffect(() => {
    fetchOrder();

    // Listen to real-time payment status updates (pakai named handler agar tidak menghapus listener global AppContext)
    const socket = getSocket();
    const onOrderPaid = (data: { orderId?: string; id?: string }) => {
      if (data.orderId === orderId || data.id === orderId) {
        handleSuccess();
      }
    };
    const onOrdersUpdated = (data: { orderId?: string }) => {
      if (!data?.orderId || data.orderId === orderId) {
        fetchOrder();
      }
    };

    socket.on('order_paid', onOrderPaid);
    socket.on('orders_updated', onOrdersUpdated);

    // Set up polling as a fallback in case socket disconnects while app is in background
    const pollInterval = setInterval(() => {
      fetchOrder();
    }, 3000);

    return () => {
      socket.off('order_paid', onOrderPaid);
      socket.off('orders_updated', onOrdersUpdated);
      clearInterval(pollInterval);
    };
  }, [orderId]);

  const fetchOrder = async () => {
    if (isRedirecting.current) return;
    try {
      const res = await api.get(`/orders/${orderId}`);
      if (res.data?.data) {
        setOrder(res.data.data);
        if (res.data.data.status === 'PAID') {
          handleSuccess();
        }
      }
    } catch (e) {
      console.warn('Fetch order failed:', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (!order) return;

    if (order.paymentMethod.startsWith('DOKU')) {
      try {
        const returnUrl = Linking.createURL(`/payment/${order.id}`);
        const res = await api.post(`/orders/${order.id}/generate-doku`, { returnUrl });
        if (res.data?.dokuUrl) {
          await WebBrowser.openAuthSessionAsync(res.data.dokuUrl, returnUrl);
          // Segarkan status order & daftar tiket setelah kembali dari halaman DOKU
          await Promise.all([fetchOrder(), fetchOrders()]);
        } else {
          Alert.alert('Info', 'Link pembayaran tidak tersedia.');
        }
      } catch (e: any) {
        Alert.alert('Error', e.response?.data?.error || 'Gagal memuat halaman pembayaran');
      }
    } else {
      // Manual transfer flow (mocked)
      Alert.alert('Info', 'Silakan lakukan transfer manual ke rekening yang tertera, lalu konfirmasi.');
    }
  };

  const copyVirtualAccount = async () => {
    const vaNumber = `8900${order?.orderNumber?.replace(/\D/g, '').substring(0, 8)}`;
    try {
      await Clipboard.setStringAsync(vaNumber);
    } catch (err) {
      // fallback
    }
    Alert.alert('Berhasil', 'Nomor Virtual Account disalin: ' + vaNumber);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.gold} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: theme.text }}>Pesanan tidak ditemukan.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: Colors.gold }}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isDoku = order.paymentMethod.startsWith('DOKU');

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: Math.max(insets.top + 10, 44),
          paddingBottom: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: theme.card,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/tickets')}
          style={{
            width: 40,
            height: 40,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="close" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Pembayaran</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16) + 32, alignItems: 'center' }}>
        <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 12, marginBottom: 6 }}>Total Pembayaran</Text>
        <Text style={{ color: Colors.gold, fontSize: 32, fontWeight: '900', marginBottom: 24, textAlign: 'center' }}>
          Rp {order.totalAmount.toLocaleString('id-ID')}
        </Text>

        <View style={{ width: '100%', backgroundColor: theme.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: theme.border, alignItems: 'center' }}>
          <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800', marginBottom: 18, textAlign: 'center' }}>
            Selesaikan Pembayaran Anda
          </Text>
          
          <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 6, textAlign: 'center' }}>
            Pesanan ini akan kedaluwarsa pada:
          </Text>
          <Text style={{ color: '#f87171', fontSize: 15, fontWeight: '800', marginBottom: 26, textAlign: 'center' }}>
            {dayjs(order.expiresAt).format('DD MMM YYYY, HH:mm')} WIB
          </Text>

          {isDoku ? (
            <GoldButton 
              title="Bayar dengan DOKU" 
              onPress={handlePay} 
              size="lg"
              style={{ width: '100%' }}
              icon={<Ionicons name="card" size={20} color={Colors.obsidian} />}
            />
          ) : (
             <View style={{ width: '100%' }}>
                <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 6 }}>Bank Transfer BCA</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: theme.surface, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.border, marginBottom: 16 }}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: theme.text, fontSize: 17, fontWeight: '800', letterSpacing: 1.5 }}>
                    8900 1234 5678
                  </Text>
                  <TouchableOpacity
                    onPress={copyVirtualAccount}
                    style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10 }}
                  >
                    <Ionicons name="copy-outline" size={20} color={Colors.gold} />
                  </TouchableOpacity>
                </View>
                <GoldButton 
                  title="Saya Sudah Transfer" 
                  onPress={() => Alert.alert('Info', 'Tim kami akan memverifikasi pembayaran Anda.')} 
                  size="lg"
                  style={{ width: '100%' }}
                />
             </View>
          )}

          <TouchableOpacity onPress={() => router.push('/(tabs)/tickets')} style={{ marginTop: 22, paddingVertical: 8 }}>
            <Text style={{ color: theme.textMuted, fontSize: 14, textDecorationLine: 'underline' }}>Bayar Nanti (Cek Tiket Saya)</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

    </View>
  );
}
