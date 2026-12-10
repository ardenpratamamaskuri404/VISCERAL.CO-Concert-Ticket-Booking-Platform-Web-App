import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { View, Text, ScrollView, FlatList, TouchableOpacity, useWindowDimensions, ActivityIndicator, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, getThemeColors, AppThemeColors } from '../../src/constants/theme';
import GoldButton from '../../src/components/GoldButton';
import { Ionicons } from '@expo/vector-icons';
import api from '../../src/api/axios';
import { getSocket } from '../../src/api/socket';
import { useApp } from '../../src/context/AppContext';
import {
  isEventSalesClosed,
  getEffectiveCategoryPrice,
  isCategoryStanding,
} from '../../src/utils/eventStatus';

const NUM_COLUMNS = 4;

const SeatCell = memo(function SeatCell({
  seatNumber,
  status,
  isSelected,
  seatSize,
  theme,
  onToggle,
}: {
  seatNumber: string;
  status: string;
  isSelected: boolean;
  seatSize: number;
  theme: AppThemeColors;
  onToggle: (seatNumber: string, status: string) => void;
}) {
  const isAvailable = status === 'AVAILABLE';

  let bgColor = theme.surface;
  let borderColor = theme.border;
  let textColor = theme.text;

  if (isSelected) {
    bgColor = Colors.gold;
    borderColor = Colors.gold;
    textColor = Colors.obsidian;
  } else if (!isAvailable) {
    bgColor = 'rgba(255,0,0,0.12)';
    borderColor = 'rgba(255,0,0,0.3)';
    textColor = theme.textMuted;
  }

  return (
    <TouchableOpacity
      onPress={() => onToggle(seatNumber, status)}
      activeOpacity={isAvailable ? 0.7 : 1}
      style={{
        width: seatSize,
        height: seatSize,
        backgroundColor: bgColor,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: textColor, fontWeight: '800', fontSize: 13 }}>
        {seatNumber.replace('S-', '')}
      </Text>
    </TouchableOpacity>
  );
});

export default function SeatSelectionScreen() {
  const { categoryId, eventId, eventTitle } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { darkMode } = useApp();
  const theme = getThemeColors(darkMode);
  const seatSize = (width - 32 - (NUM_COLUMNS - 1) * 10) / NUM_COLUMNS;

  const [loading, setLoading] = useState(true);
  const [seats, setSeats] = useState<any[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [standingQty, setStandingQty] = useState<number>(1);
  const [availableQuota, setAvailableQuota] = useState<number>(0);
  const [categoryName, setCategoryName] = useState<string>('');
  const [price, setPrice] = useState<number>(0);
  const [isEventClosed, setIsEventClosed] = useState<boolean>(false);
  const [requiresSeat, setRequiresSeat] = useState<boolean>(true);

  const fetchSeats = useCallback(async () => {
    try {
      // The API events/:id already includes the category and seats
      const res = await api.get(`/events/${eventId}`);
      if (res.data?.data) {
        const eventData = res.data.data;
        setIsEventClosed(isEventSalesClosed(eventData));
        const cat = eventData.categories.find((c: any) => c.id === categoryId);
        if (cat) {
          setCategoryName(cat.name);
          setRequiresSeat(!isCategoryStanding(cat, eventData));
          setPrice(getEffectiveCategoryPrice(cat));
          const latestSeats = cat.seats || [];
          setSeats(latestSeats);
          const quota = cat.availableSeats ?? cat.availableQuota ?? (cat.totalSeats - (cat.soldSeats || 0));
          setAvailableQuota(Math.max(0, Number(quota || 0)));
          // Lepas pilihan lokal jika kursi baru saja dikunci/dibeli user lain
          setSelectedSeats((prev) =>
            prev.filter((seatNum) =>
              latestSeats.some((s: any) => s.seatNumber === seatNum && s.status === 'AVAILABLE')
            )
          );
        }
      }
    } catch (e) {
      console.warn('Fetch seats failed:', e);
    } finally {
      setLoading(false);
    }
  }, [eventId, categoryId]);

  useEffect(() => {
    fetchSeats();

    const socket = getSocket();
    const onEventsUpdated = () => {
      fetchSeats();
    };
    socket.on('events_updated', onEventsUpdated);

    return () => {
      socket.off('events_updated', onEventsUpdated);
    };
  }, [fetchSeats]);

  const handleSeatToggle = useCallback((seatNumber: string, status: string) => {
    if (status !== 'AVAILABLE') return;

    setSelectedSeats((prev) => {
      if (prev.includes(seatNumber)) {
        return prev.filter((s) => s !== seatNumber);
      }
      if (prev.length >= 5) {
        return prev;
      }
      return [...prev, seatNumber];
    });
  }, []);

  const selectedSeatSet = useMemo(() => new Set(selectedSeats), [selectedSeats]);

  const renderSeatItem = useCallback(
    ({ item }: { item: any }) => (
      <SeatCell
        seatNumber={item.seatNumber}
        status={item.status}
        isSelected={selectedSeatSet.has(item.seatNumber)}
        seatSize={seatSize}
        theme={theme}
        onToggle={handleSeatToggle}
      />
    ),
    [selectedSeatSet, seatSize, theme, handleSeatToggle]
  );

  const handleProceed = () => {
    if (requiresSeat) {
      if (selectedSeats.length === 0) return;
      router.push({
        pathname: `/checkout/[eventId]`,
        params: {
          eventId,
          categoryId,
          quantity: selectedSeats.length.toString(),
          selectedSeats: selectedSeats.join(',')
        }
      });
    } else {
      if (standingQty <= 0 || availableQuota <= 0) return;
      router.push({
        pathname: `/checkout/[eventId]`,
        params: {
          eventId,
          categoryId,
          quantity: standingQty.toString(),
        }
      });
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.gold} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {/* Header */}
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
          onPress={() => router.back()}
          style={{
            width: 40,
            height: 40,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
            {requiresSeat ? `Pilih Kursi - ${categoryName}` : `Area Standing - ${categoryName}`}
          </Text>
          <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
            {eventTitle}
          </Text>
        </View>
      </View>

      {requiresSeat ? (
        <FlatList
          data={seats}
          numColumns={NUM_COLUMNS}
          keyExtractor={(item) => item.id || item.seatNumber}
          renderItem={renderSeatItem}
          columnWrapperStyle={{ gap: 10, justifyContent: 'center', marginBottom: 10 }}
          contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16) + 120 }}
          ListHeaderComponent={
            <View>
              {/* Stage Graphic */}
              <View style={{ width: '100%', height: 56, backgroundColor: theme.card, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 28, borderWidth: 2, borderColor: Colors.gold }}>
                <Text style={{ color: Colors.gold, fontWeight: '900', letterSpacing: 6 }}>PANGGUNG</Text>
              </View>

              {/* Seat Legend */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 24, paddingHorizontal: 8 }}>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }} />
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>Tersedia</Text>
                </View>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: Colors.gold }} />
                  <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>Dipilih</Text>
                </View>
                <View style={{ alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: 'rgba(255, 0, 0, 0.2)', borderWidth: 1, borderColor: Colors.oxblood }} />
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>Terjual</Text>
                </View>
              </View>
            </View>
          }
          initialNumToRender={36}
          maxToRenderPerBatch={36}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
        />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16) + 120 }}>
          {/* Stage Graphic */}
          <View style={{ width: '100%', height: 56, backgroundColor: theme.card, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 28, borderWidth: 2, borderColor: Colors.gold }}>
            <Text style={{ color: Colors.gold, fontWeight: '900', letterSpacing: 6 }}>PANGGUNG</Text>
          </View>

          <View style={{ gap: 22 }}>
            {/* Standing Area Box matching Web */}
            <View style={{
              backgroundColor: theme.card,
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: theme.border,
              paddingVertical: 32,
              paddingHorizontal: 20,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Text style={{ color: theme.text, fontSize: 19, fontWeight: '900', letterSpacing: 1.5, marginBottom: 8 }}>
                STANDING AREA
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 14 }}>
                Bebas memilih tempat berdiri di area ini
              </Text>
              <View style={{ backgroundColor: 'rgba(200, 155, 60, 0.14)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 }}>
                <Text style={{ color: Colors.gold, fontSize: 12, fontWeight: '800' }}>
                  Sisa Kuota: {availableQuota} Tiket
                </Text>
              </View>
            </View>

            {/* Quantity Stepper matching Web */}
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }}>
                Pilih Jumlah Tiket (Maks 5)
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 16, padding: 6, borderWidth: 1, borderColor: theme.border, gap: 18 }}>
                <TouchableOpacity
                  onPress={() => setStandingQty(q => Math.max(1, q - 1))}
                  style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="remove" size={20} color={theme.text} />
                </TouchableOpacity>
                <Text style={{ color: theme.text, fontSize: 20, fontWeight: '900', minWidth: 28, textAlign: 'center' }}>
                  {standingQty}
                </Text>
                <TouchableOpacity
                  onPress={() => setStandingQty(q => Math.min(5, availableQuota > 0 ? availableQuota : 5, q + 1))}
                  style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="add" size={20} color={theme.text} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      )}

      {/* Sticky Bottom Bar */}
      <View style={{ 
        position: 'absolute', bottom: 0, left: 0, right: 0, 
        backgroundColor: theme.card, 
        borderTopWidth: 1, borderTopColor: theme.border,
        paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12) + 6,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12
      }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 12, marginBottom: 2 }}>
            {requiresSeat ? `${selectedSeats.length} Kursi Dipilih` : `${standingQty} Tiket Standing`}
          </Text>
          <Text numberOfLines={1} style={{ color: Colors.gold, fontSize: 18, fontWeight: '900' }}>
            Rp {(price * (requiresSeat ? selectedSeats.length : standingQty)).toLocaleString('id-ID')}
          </Text>
        </View>

        <GoldButton 
          title={isEventClosed ? 'Penjualan Ditutup' : 'Lanjut Bayar'} 
          onPress={handleProceed} 
          disabled={isEventClosed || (requiresSeat ? selectedSeats.length === 0 : (standingQty <= 0 || availableQuota <= 0))}
          size="md"
          style={{ minWidth: 148, flexShrink: 0 }}
        />
      </View>
    </View>
  );
}
