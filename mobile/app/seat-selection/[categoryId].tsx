import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { View, Text, ScrollView, FlatList, TouchableOpacity, Dimensions, ActivityIndicator, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors } from '../../src/constants/theme';
import GoldButton from '../../src/components/GoldButton';
import { Ionicons } from '@expo/vector-icons';
import api from '../../src/api/axios';
import { getSocket } from '../../src/api/socket';
import { isEventSalesClosed } from '../../src/utils/eventStatus';

const { width } = Dimensions.get('window');
const NUM_COLUMNS = 4;
const SEAT_SIZE = (width - 48 - (NUM_COLUMNS - 1) * 12) / NUM_COLUMNS;

const SeatCell = memo(function SeatCell({
  seatNumber,
  status,
  isSelected,
  onToggle,
}: {
  seatNumber: string;
  status: string;
  isSelected: boolean;
  onToggle: (seatNumber: string, status: string) => void;
}) {
  const isAvailable = status === 'AVAILABLE';

  let bgColor = Colors.darkSurface;
  let borderColor = Colors.darkBorder;
  let textColor = Colors.white;

  if (isSelected) {
    bgColor = Colors.gold;
    borderColor = Colors.gold;
    textColor = Colors.obsidian;
  } else if (!isAvailable) {
    bgColor = 'rgba(255,0,0,0.1)';
    borderColor = 'rgba(255,0,0,0.3)';
    textColor = 'rgba(255,255,255,0.3)';
  }

  return (
    <TouchableOpacity
      onPress={() => onToggle(seatNumber, status)}
      activeOpacity={isAvailable ? 0.7 : 1}
      style={{
        width: SEAT_SIZE,
        height: SEAT_SIZE,
        backgroundColor: bgColor,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: textColor, fontWeight: '800', fontSize: 14 }}>
        {seatNumber.replace('S-', '')}
      </Text>
    </TouchableOpacity>
  );
});

export default function SeatSelectionScreen() {
  const { categoryId, eventId, eventTitle, eventDate, venueName } = useLocalSearchParams();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [seats, setSeats] = useState<any[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [standingQty, setStandingQty] = useState<number>(1);
  const [availableQuota, setAvailableQuota] = useState<number>(0);
  const [isSeatedEvent, setIsSeatedEvent] = useState<boolean>(true);
  const [categoryName, setCategoryName] = useState<string>('');
  const [price, setPrice] = useState<number>(0);
  const [isEventClosed, setIsEventClosed] = useState<boolean>(false);

  const isStandingCat = (name: string) => {
    const n = name.toLowerCase();
    return (
      n.includes('standing') ||
      n.includes('festival') ||
      n.includes('general') ||
      n.includes('presale') ||
      n.includes('pass') ||
      n.includes('ga') ||
      n.includes('bebas')
    );
  };

  const requiresSeat = isSeatedEvent && !isStandingCat(categoryName);

  const fetchSeats = useCallback(async () => {
    try {
      // The API events/:id already includes the category and seats
      const res = await api.get(`/events/${eventId}`);
      if (res.data?.data) {
        const eventData = res.data.data;
        setIsSeatedEvent(Boolean(eventData.isSeated));
        setIsEventClosed(isEventSalesClosed(eventData));
        const cat = eventData.categories.find((c: any) => c.id === categoryId);
        if (cat) {
          setCategoryName(cat.name);
          setPrice(Number(cat.price));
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
        onToggle={handleSeatToggle}
      />
    ),
    [selectedSeatSet, handleSeatToggle]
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
      <View style={{ flex: 1, backgroundColor: Colors.obsidian, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.gold} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.obsidian }}>
      {/* Header */}
      <View style={{ paddingHorizontal: 24, paddingTop: 60, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: Colors.darkSurface }}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12 }}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <View>
          <Text style={{ color: Colors.white, fontSize: 18, fontWeight: '800' }}>
            {requiresSeat ? `Pilih Kursi - ${categoryName}` : `Area Standing - ${categoryName}`}
          </Text>
          <Text style={{ color: Colors.textMuted, fontSize: 12 }}>{eventTitle}</Text>
        </View>
      </View>

      {requiresSeat ? (
        <FlatList
          data={seats}
          numColumns={NUM_COLUMNS}
          keyExtractor={(item) => item.id || item.seatNumber}
          renderItem={renderSeatItem}
          columnWrapperStyle={{ gap: 12, justifyContent: 'center', marginBottom: 12 }}
          contentContainerStyle={{ padding: 24, paddingBottom: 150 }}
          ListHeaderComponent={
            <View>
              {/* Stage Graphic */}
              <View style={{ width: '100%', height: 60, backgroundColor: Colors.darkCard, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 40, borderWidth: 2, borderColor: Colors.gold }}>
                <Text style={{ color: Colors.gold, fontWeight: '900', letterSpacing: 8 }}>PANGGUNG</Text>
              </View>

              {/* Seat Legend */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 32, paddingHorizontal: 16 }}>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: Colors.darkSurface, borderWidth: 1, borderColor: Colors.darkBorder }} />
                  <Text style={{ color: Colors.textMuted, fontSize: 12 }}>Tersedia</Text>
                </View>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: Colors.gold }} />
                  <Text style={{ color: Colors.white, fontSize: 12 }}>Dipilih</Text>
                </View>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: 'rgba(255, 0, 0, 0.2)', borderWidth: 1, borderColor: Colors.oxblood }} />
                  <Text style={{ color: Colors.textMuted, fontSize: 12 }}>Terjual</Text>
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
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 150 }}>
          {/* Stage Graphic */}
          <View style={{ width: '100%', height: 60, backgroundColor: Colors.darkCard, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 40, borderWidth: 2, borderColor: Colors.gold }}>
            <Text style={{ color: Colors.gold, fontWeight: '900', letterSpacing: 8 }}>PANGGUNG</Text>
          </View>

          <View style={{ gap: 24 }}>
            {/* Standing Area Box matching Web */}
            <View style={{
              backgroundColor: Colors.darkSurface,
              borderRadius: 20,
              borderWidth: 1.5,
              borderColor: Colors.darkBorder,
              paddingVertical: 40,
              paddingHorizontal: 24,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Text style={{ color: Colors.white, fontSize: 20, fontWeight: '900', letterSpacing: 2, marginBottom: 8 }}>
                STANDING AREA
              </Text>
              <Text style={{ color: Colors.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 14 }}>
                Bebas memilih tempat berdiri di area ini
              </Text>
              <View style={{ backgroundColor: 'rgba(200, 155, 60, 0.12)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 }}>
                <Text style={{ color: Colors.gold, fontSize: 12, fontWeight: '800' }}>
                  Sisa Kuota: {availableQuota} Tiket
                </Text>
              </View>
            </View>

            {/* Quantity Stepper matching Web */}
            <View style={{ alignItems: 'center', gap: 14 }}>
              <Text style={{ color: Colors.white, fontSize: 15, fontWeight: '800' }}>
                Pilih Jumlah Tiket (Maks 5)
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.darkSurface, borderRadius: 16, padding: 8, borderWidth: 1, borderColor: Colors.darkBorder, gap: 20 }}>
                <TouchableOpacity
                  onPress={() => setStandingQty(q => Math.max(1, q - 1))}
                  style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.darkCard, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="remove" size={20} color={Colors.white} />
                </TouchableOpacity>
                <Text style={{ color: Colors.white, fontSize: 20, fontWeight: '900', minWidth: 28, textAlign: 'center' }}>
                  {standingQty}
                </Text>
                <TouchableOpacity
                  onPress={() => setStandingQty(q => Math.min(5, availableQuota > 0 ? availableQuota : 5, q + 1))}
                  style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.darkCard, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ionicons name="add" size={20} color={Colors.white} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      )}

      {/* Sticky Bottom Bar */}
      <View style={{ 
        position: 'absolute', bottom: 0, left: 0, right: 0, 
        backgroundColor: Colors.darkSurface, 
        borderTopWidth: 1, borderTopColor: Colors.darkBorder,
        padding: 24, paddingBottom: 32,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'
      }}>
        <View>
          <Text style={{ color: Colors.textMuted, fontSize: 12, marginBottom: 4 }}>
            {requiresSeat ? `${selectedSeats.length} Kursi Dipilih` : `${standingQty} Tiket Standing`}
          </Text>
          <Text style={{ color: Colors.white, fontSize: 18, fontWeight: '900' }}>
            Rp {(price * (requiresSeat ? selectedSeats.length : standingQty)).toLocaleString('id-ID')}
          </Text>
        </View>

        <GoldButton 
          title={isEventClosed ? 'Penjualan Ditutup' : 'Lanjut Bayar'} 
          onPress={handleProceed} 
          disabled={isEventClosed || (requiresSeat ? selectedSeats.length === 0 : (standingQty <= 0 || availableQuota <= 0))}
          style={{ width: 150 }}
        />
      </View>
    </View>
  );
}
