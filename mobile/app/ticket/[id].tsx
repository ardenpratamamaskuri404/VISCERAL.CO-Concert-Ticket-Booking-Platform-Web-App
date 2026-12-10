import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Image, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from '../../src/components/SafeMapView';
import QRCode from 'react-native-qrcode-svg';
import { Colors, getThemeColors } from '../../src/constants/theme';
import api from '../../src/api/axios';
import { connectSocket } from '../../src/api/socket';
import { useApp } from '../../src/context/AppContext';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

export default function TicketDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { darkMode } = useApp();
  const theme = getThemeColors(darkMode);

  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mapModalVisible, setMapModalVisible] = useState(false);

  useEffect(() => {
    fetchTicket();
  }, [id]);

  useEffect(() => {
    const socket = connectSocket();

    const handleTicketScanned = (scannedTicket: any) => {
      if (scannedTicket.id === id) {
        setTicket((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            status: 'CHECKED_IN',
            checkedInAt: scannedTicket.checkedInAt
          };
        });
      }
    };

    const handleEventUpdated = () => {
      fetchTicket();
    };

    socket.on('ticket_scanned', handleTicketScanned);
    socket.on('events_updated', handleEventUpdated);

    return () => {
      socket.off('ticket_scanned', handleTicketScanned);
      socket.off('events_updated', handleEventUpdated);
    };
  }, [id]);

  const fetchTicket = async () => {
    try {
      // In a real scenario we'd fetch specific ticket details. 
      // For this demo, let's assume there's an endpoint or we fetch from orders.
      // We will mock the fetch response based on common structures for now.
      const res = await api.get(`/tickets/${id}`);
      if (res.data?.data) {
        setTicket(res.data.data);
      } else {
        // Fallback mock if endpoint isn't perfectly matched in backend yet
        setTicket({
          id: id,
          ticketCode: `VSC-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
          seatNumber: 'FEST-01',
          categoryName: 'Festival',
          status: 'ACTIVE',
          order: {
            customerName: 'Customer Name',
            eventTitle: 'Visceral Live',
            venueName: 'Jakarta International Stadium',
            eventDate: new Date().toISOString(),
          }
        });
      }
    } catch (e) {
      console.error('Fetch ticket failed:', e);
      // Mock data for demo if backend fails
      setTicket({
        id: id,
        ticketCode: `VSC-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
        seatNumber: 'FEST-01',
        categoryName: 'Festival',
        status: 'ACTIVE',
        order: {
          customerName: 'John Doe',
          eventTitle: 'Visceral Live Concert',
          venueName: 'Jakarta International Stadium',
          eventDate: new Date(Date.now() + 86400000 * 5).toISOString(),
        }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.gold} />
      </View>
    );
  }

  if (!ticket) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: theme.text }}>Tiket tidak ditemukan.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: Colors.gold }}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { order } = ticket;
  const date = dayjs(order.eventDate);

  const venueRegion = {
    latitude: typeof order.latitude === 'number' ? order.latitude : -6.200000,
    longitude: typeof order.longitude === 'number' ? order.longitude : 106.816666,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: Math.max(insets.top + 10, 44),
          paddingBottom: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: theme.card,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <TouchableOpacity
          onPress={handleGoBack}
          style={{ width: 40, height: 40, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </TouchableOpacity>
        <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>E-Tiket</Text>
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)')}
          style={{ width: 40, height: 40, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="home-outline" size={20} color={Colors.gold} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, alignItems: 'center', paddingBottom: Math.max(insets.bottom, 16) + 40 }}>
        
        {/* The Ticket Card */}
        <View style={{ width: '100%', borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card }}>
          
          {/* Top Section - Event Details */}
          <View style={{ padding: 20, backgroundColor: theme.surface }}>
            <Text style={{ color: Colors.gold, fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 6 }}>VISCERAL.CO</Text>
            <Text style={{ color: theme.text, fontSize: 22, fontWeight: '900', marginBottom: 14 }}>{order.eventTitle}</Text>
            
            <View style={{ flexDirection: 'row', gap: 14, marginBottom: 12, alignItems: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(200, 155, 60, 0.12)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="calendar" size={19} color={Colors.gold} />
              </View>
              <View>
                <Text style={{ color: theme.textMuted, fontSize: 11 }}>Tanggal</Text>
                <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>{date.format('DD MMM YYYY')}</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(200, 155, 60, 0.12)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="time" size={19} color={Colors.gold} />
              </View>
              <View>
                <Text style={{ color: theme.textMuted, fontSize: 11 }}>Waktu</Text>
                <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>{date.format('HH:mm')} WIB</Text>
              </View>
            </View>
          </View>

          {/* Divider with Cutouts (Responsive) */}
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.bg, marginLeft: -11 }} />
            <View style={{ flex: 1, height: 1, borderWidth: 1, borderColor: theme.border, borderStyle: 'dashed', marginHorizontal: 4 }} />
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.bg, marginRight: -11 }} />
          </View>

          {/* Bottom Section - QR & User Info */}
          <View style={{ padding: 20, alignItems: 'center' }}>
            <View style={{ backgroundColor: Colors.white, padding: 14, borderRadius: 16, marginBottom: 18 }}>
              <QRCode
                value={ticket.ticketCode}
                size={188}
                color={Colors.obsidian}
                backgroundColor={Colors.white}
              />
            </View>
            <Text style={{ color: Colors.gold, fontSize: 17, fontWeight: '900', letterSpacing: 3, marginBottom: 22 }}>
              {ticket.ticketCode}
            </Text>

            <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: theme.textMuted, fontSize: 11, marginBottom: 2 }}>Nama Pemesan</Text>
                <Text numberOfLines={2} style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>{order.customerName}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                <Text style={{ color: theme.textMuted, fontSize: 11, marginBottom: 2 }}>Kategori</Text>
                <Text numberOfLines={2} style={{ color: theme.text, fontSize: 14, fontWeight: '700', textAlign: 'right' }}>{ticket.categoryName}</Text>
              </View>
            </View>

            <View style={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: theme.textMuted, fontSize: 11, marginBottom: 2 }}>Status</Text>
                <Text style={{ color: ticket.status === 'ACTIVE' ? Colors.success : Colors.oxblood, fontSize: 14, fontWeight: '900' }}>
                  {ticket.status === 'CHECKED_IN' ? 'TERPAKAI' : ticket.status}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                <Text style={{ color: theme.textMuted, fontSize: 11, marginBottom: 2 }}>No. Kursi</Text>
                <Text style={{ color: Colors.gold, fontSize: 14, fontWeight: '900', textAlign: 'right' }}>{ticket.seatNumber || 'FESTIVAL'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Map Button */}
        <TouchableOpacity 
          onPress={() => setMapModalVisible(true)}
          style={{ 
            marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 12, 
            backgroundColor: theme.card, padding: 16, borderRadius: 16, 
            width: '100%', borderWidth: 1, borderColor: theme.border 
          }}
        >
          <Ionicons name="map-outline" size={22} color={Colors.gold} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}>Lihat Peta Venue</Text>
            <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>{order.venueName}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
        </TouchableOpacity>

      </ScrollView>

      {/* Map Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={mapModalVisible}
        onRequestClose={() => setMapModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
          <View
            style={{
              paddingTop: Math.max(insets.top + 10, 44),
              paddingBottom: 14,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: theme.card,
              borderBottomWidth: 1,
              borderBottomColor: theme.border,
              zIndex: 10,
            }}
          >
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Lokasi Venue</Text>
            <TouchableOpacity
              onPress={() => setMapModalVisible(false)}
              style={{ width: 40, height: 40, backgroundColor: theme.iconBg, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>
          <MapView
            key={`ticket-${venueRegion.latitude}-${venueRegion.longitude}`}
            style={{ flex: 1 }}
            provider={PROVIDER_GOOGLE}
            initialRegion={venueRegion}
            showsUserLocation={true}
          >
            <Marker 
              coordinate={{ latitude: venueRegion.latitude, longitude: venueRegion.longitude }} 
              title={order.venueName}
            />
          </MapView>
          <View style={{ position: 'absolute', bottom: Math.max(insets.bottom, 16) + 12, left: 16, right: 16 }}>
            <TouchableOpacity 
              onPress={() => setMapModalVisible(false)} 
              style={{ backgroundColor: Colors.gold, padding: 16, borderRadius: 14, alignItems: 'center' }}
            >
              <Text style={{ color: Colors.obsidian, fontSize: 15, fontWeight: '900' }}>Tutup Peta</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}
