import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_GOOGLE } from '../../src/components/SafeMapView';
import { Colors, getThemeColors } from '../../src/constants/theme';
import GoldButton from '../../src/components/GoldButton';
import api from '../../src/api/axios';
import { getAssetUrl } from '../../src/api/config';
import { getSocket } from '../../src/api/socket';
import { useApp } from '../../src/context/AppContext';
import {
  isEventExpired,
  isEventSalesClosed,
  isEarlyBirdActive,
  getEffectiveCategoryPrice,
  isCategoryStanding,
} from '../../src/utils/eventStatus';
import { Event, TicketCategory } from '../../src/types';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { darkMode } = useApp();
  const theme = getThemeColors(darkMode);

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<TicketCategory | null>(null);
  const [ticketCount, setTicketCount] = useState(1);
  const [stageMapVisible, setStageMapVisible] = useState(false);
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [stickyHeader, setStickyHeader] = useState(false);

  const fetchEventDetails = useCallback(async () => {
    try {
      const res = await api.get(`/events/${id}`);
      if (res.data?.data) {
        const fetched: Event = res.data.data;
        setEvent(fetched);
        setSelectedCategory((prev) => {
          if (!prev) return null;
          const updated = fetched.categories?.find((c) => c.id === prev.id);
          if (!updated || updated.isSalesClosed || updated.availableSeats <= 0) return null;
          return updated;
        });
      }
    } catch (e) {
      console.error('Failed to fetch event:', e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchEventDetails();
    const socket = getSocket();
    const handleLiveUpdate = () => {
      fetchEventDetails();
    };
    socket.on('events_updated', handleLiveUpdate);
    socket.on('artists_updated', handleLiveUpdate);
    return () => {
      socket.off('events_updated', handleLiveUpdate);
      socket.off('artists_updated', handleLiveUpdate);
    };
  }, [fetchEventDetails]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const shouldStick = e.nativeEvent.contentOffset.y > 140;
      if (shouldStick !== stickyHeader) {
        setStickyHeader(shouldStick);
      }
    },
    [stickyHeader]
  );

  const checkCategoryStanding = useCallback(
    (cat: TicketCategory | null) => isCategoryStanding(cat, event),
    [event]
  );

  const getImageUrl = (url?: string) => getAssetUrl(url, 'events');

  const handleSelectCategory = (cat: TicketCategory) => {
    setSelectedCategory(cat);
    setTicketCount((prev) => Math.max(1, Math.min(prev, Math.min(5, cat.availableSeats))));
  };

  const handleCheckout = () => {
    if (!selectedCategory || !event) return;

    if (!checkCategoryStanding(selectedCategory)) {
      router.push({
        pathname: `/seat-selection/${selectedCategory.id}`,
        params: {
          eventId: event.id,
          eventTitle: event.title,
          venueName: event.venueName,
          eventDate: event.eventDate,
        },
      });
    } else {
      router.push({
        pathname: `/checkout/${event.id}`,
        params: {
          categoryId: selectedCategory.id,
          quantity: ticketCount,
        },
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

  if (!event) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <Ionicons name="alert-circle-outline" size={44} color={theme.textMuted} style={{ marginBottom: 12 }} />
        <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700', marginBottom: 12 }}>Event tidak ditemukan.</Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}
        >
          <Text style={{ color: Colors.gold, fontWeight: '700' }}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const date = dayjs(event.eventDate);
  const isExpired = isEventExpired(event);
  const isSalesClosed =
    isEventSalesClosed(event) || Boolean(event.categories?.every((c) => c.isSalesClosed));

  const venueRegion = {
    latitude: typeof event.latitude === 'number' ? event.latitude : -6.2,
    longitude: typeof event.longitude === 'number' ? event.longitude : 106.816666,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  const selectedIsStanding = selectedCategory ? checkCategoryStanding(selectedCategory) : false;
  const maxSelectableQty = selectedCategory ? Math.min(5, Math.max(1, selectedCategory.availableSeats)) : 5;
  const selectedUnitPrice = getEffectiveCategoryPrice(selectedCategory);
  const stickyTopHeight = Math.max(insets.top + 8, 40);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {/* Sticky Header muncul saat discroll agar konten tidak menabrak status bar */}
      {stickyHeader && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 30,
            backgroundColor: theme.card,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
            paddingTop: stickyTopHeight,
            paddingBottom: 12,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <Text
            numberOfLines={1}
            style={{ flex: 1, color: theme.text, fontSize: 16, fontWeight: '800' }}
          >
            {event.title}
          </Text>
          {isSalesClosed && (
            <View
              style={{
                backgroundColor: Colors.oxblood,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 8,
                flexShrink: 0,
              }}
            >
              <Text style={{ color: Colors.white, fontSize: 10, fontWeight: '900' }}>
                {isExpired ? 'SELESAI' : 'DITUTUP'}
              </Text>
            </View>
          )}
        </View>
      )}

      <ScrollView
        onScroll={handleScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 128 }}
      >
        {/* Banner & Hero */}
        <View style={{ height: 320, position: 'relative', backgroundColor: Colors.obsidian }}>
          <Image
            source={
              getImageUrl(event.bannerUrl)
                ? { uri: getImageUrl(event.bannerUrl)! }
                : require('../../assets/icon.png')
            }
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />

          {/* Top Scrim agar ikon status bar & tombol back tetap kontras */}
          <LinearGradient
            colors={['rgba(13,11,10,0.78)', 'rgba(13,11,10,0.28)', 'transparent']}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: stickyTopHeight + 56 }}
          />

          <LinearGradient
            colors={['rgba(20,17,15,0)', 'rgba(20,17,15,0.72)', 'rgba(20,17,15,0.96)']}
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 190 }}
          />

          <TouchableOpacity
            style={{
              position: 'absolute',
              top: stickyTopHeight,
              left: 16,
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: 'rgba(20,17,15,0.65)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.2)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.white} />
          </TouchableOpacity>

          {isSalesClosed && (
            <View
              style={{
                position: 'absolute',
                top: stickyTopHeight + 6,
                right: 16,
                backgroundColor: Colors.oxblood,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: Colors.white, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 }}>
                {isExpired ? 'EVENT SELESAI' : 'SALES CLOSED'}
              </Text>
            </View>
          )}

          <View style={{ position: 'absolute', bottom: 20, left: 16, right: 16 }}>
            <Text
              numberOfLines={2}
              style={{ color: Colors.white, fontSize: 25, fontWeight: '900', lineHeight: 31, marginBottom: 10 }}
            >
              {event.title}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="calendar" size={15} color={Colors.gold} />
                <Text style={{ color: Colors.white, fontSize: 13, fontWeight: '600' }}>
                  {date.format('DD MMM YYYY')}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="time" size={15} color={Colors.gold} />
                <Text style={{ color: Colors.white, fontSize: 13, fontWeight: '600' }}>
                  {date.format('HH:mm')} WIB
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Content */}
        <View style={{ paddingHorizontal: 16, paddingTop: 20, gap: 24 }}>
          {isSalesClosed && (
            <View
              style={{
                backgroundColor: 'rgba(122, 46, 46, 0.16)',
                borderWidth: 1,
                borderColor: Colors.oxblood,
                borderRadius: 14,
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Ionicons name="time-outline" size={20} color="#f87171" />
              <Text style={{ color: darkMode ? '#fecaca' : Colors.oxblood, fontSize: 12, fontWeight: '700', flex: 1, lineHeight: 18 }}>
                {isExpired
                  ? 'Jadwal konser ini telah berakhir. Penjualan tiket otomatis ditutup oleh sistem.'
                  : 'Penyelenggara menutup sementara penjualan tiket untuk acara ini.'}
              </Text>
            </View>
          )}

          {/* Artists */}
          {event.artists && event.artists.length > 0 && (
            <View>
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 14 }}>
                Lineup Artis
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
                {event.artists.map((ea, index) => (
                  <View key={index} style={{ alignItems: 'center', width: 82 }}>
                    <View
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 36,
                        backgroundColor: theme.surface,
                        marginBottom: 8,
                        borderWidth: ea.isHeadliner ? 2 : 1,
                        borderColor: ea.isHeadliner ? Colors.gold : theme.border,
                        overflow: 'hidden',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {ea.artist.photoUrl ? (
                        <Image
                          source={{ uri: getAssetUrl(ea.artist.photoUrl, 'artists') || undefined }}
                          style={{ width: '100%', height: '100%' }}
                        />
                      ) : (
                        <Ionicons name="person" size={28} color={theme.textMuted} />
                      )}
                    </View>
                    <Text numberOfLines={1} style={{ color: theme.text, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
                      {ea.artist.name}
                    </Text>
                    {ea.isHeadliner && (
                      <View
                        style={{
                          marginTop: 4,
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 6,
                          backgroundColor: 'rgba(200, 155, 60, 0.16)',
                        }}
                      >
                        <Text style={{ color: Colors.gold, fontSize: 9, fontWeight: '900' }}>HEADLINER</Text>
                      </View>
                    )}
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Description */}
          <View>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 8 }}>
              Tentang Event
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 14, lineHeight: 22 }}>
              {event.description}
            </Text>
          </View>

          {/* Location & Map Mini */}
          <View>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
              Lokasi
            </Text>
            <View
              style={{
                backgroundColor: theme.card,
                borderRadius: 18,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <View
                style={{
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.border,
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    backgroundColor: 'rgba(200, 155, 60, 0.12)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Ionicons name="location" size={19} color={Colors.gold} />
                </View>
                <Text
                  numberOfLines={2}
                  style={{ color: theme.text, fontSize: 14, fontWeight: '700', flex: 1, lineHeight: 20 }}
                >
                  {event.venueName}
                </Text>
              </View>

              {/* Mini Map View - tombol perbesar di pojok bawah agar pin lokasi tidak tertutup */}
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setMapModalVisible(true)}
                style={{ height: 156, width: '100%', position: 'relative' }}
              >
                <MapView
                  key={`mini-${venueRegion.latitude}-${venueRegion.longitude}`}
                  style={{ flex: 1 }}
                  provider={PROVIDER_GOOGLE}
                  initialRegion={venueRegion}
                  scrollEnabled={false}
                  zoomEnabled={false}
                  pitchEnabled={false}
                  rotateEnabled={false}
                >
                  <Marker coordinate={{ latitude: venueRegion.latitude, longitude: venueRegion.longitude }} />
                </MapView>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    right: 10,
                    backgroundColor: 'rgba(20,17,15,0.88)',
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 99,
                    borderWidth: 1,
                    borderColor: 'rgba(200,155,60,0.4)',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Ionicons name="expand-outline" size={14} color={Colors.gold} />
                  <Text style={{ color: Colors.white, fontSize: 11, fontWeight: '700' }}>
                    Perbesar Peta
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Stage Map & Categories */}
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 20,
              padding: 16,
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 4,
              }}
            >
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', flex: 1 }}>
                Kategori Tiket
              </Text>
              <TouchableOpacity
                onPress={() => setStageMapVisible(true)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: 'rgba(200, 155, 60, 0.12)',
                  borderWidth: 1,
                  borderColor: 'rgba(200, 155, 60, 0.25)',
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  minHeight: 38,
                  borderRadius: 10,
                  flexShrink: 0,
                }}
              >
                <Ionicons name="map-outline" size={15} color={Colors.gold} />
                <Text style={{ color: Colors.gold, fontSize: 12, fontWeight: '800' }}>Lihat Denah</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 14 }}>
              Harga belum termasuk pajak pemerintah 10%.
            </Text>

            {event.categories?.map((cat) => {
              const isSelected = selectedCategory?.id === cat.id;
              const isStanding = checkCategoryStanding(cat);
              const isEarlyBird = isEarlyBirdActive(cat);
              const catClosed = isSalesClosed || cat.isSalesClosed;
              const catSoldOut = cat.availableSeats <= 0;
              const catDisabled = catClosed || catSoldOut;
              const effectivePrice = isEarlyBird ? Number(cat.earlyBirdPrice) : Number(cat.price);

              return (
                <TouchableOpacity
                  key={cat.id}
                  disabled={catDisabled}
                  onPress={() => handleSelectCategory(cat)}
                  activeOpacity={0.8}
                  style={{
                    backgroundColor: isSelected ? 'rgba(200, 155, 60, 0.1)' : theme.surface,
                    borderWidth: 1.5,
                    borderColor: isSelected ? Colors.gold : theme.border,
                    borderRadius: 16,
                    padding: 14,
                    marginBottom: 10,
                    opacity: catDisabled ? 0.55 : 1,
                  }}
                >
                  {/* Top Row: Radio + Category Name (wraps cleanly) & Price (never overflows) */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        minWidth: 0,
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <View
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          marginTop: 2,
                          borderWidth: 2,
                          borderColor: isSelected ? Colors.gold : theme.textMuted,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {isSelected && (
                          <View
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: Colors.gold,
                            }}
                          />
                        )}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={{
                            color: theme.text,
                            fontSize: 15,
                            fontWeight: '800',
                            lineHeight: 20,
                          }}
                        >
                          {cat.name}
                        </Text>
                        {isEarlyBird && (
                          <View
                            style={{
                              alignSelf: 'flex-start',
                              marginTop: 5,
                              backgroundColor: 'rgba(200, 155, 60, 0.16)',
                              borderWidth: 1,
                              borderColor: 'rgba(200, 155, 60, 0.4)',
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: 6,
                            }}
                          >
                            <Text style={{ color: Colors.gold, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 }}>
                              EARLY BIRD
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>

                    <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                      {isEarlyBird && (
                        <Text
                          style={{
                            color: theme.textMuted,
                            fontSize: 11,
                            textDecorationLine: 'line-through',
                          }}
                        >
                          Rp {Number(cat.price).toLocaleString('id-ID')}
                        </Text>
                      )}
                      <Text style={{ color: Colors.gold, fontSize: 15, fontWeight: '900' }}>
                        Rp {effectivePrice.toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </View>

                  {/* Bottom Row: Standing/Seated info & Availability badge */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 10,
                      paddingLeft: 28,
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
                      <Ionicons
                        name={isStanding ? 'people-outline' : 'grid-outline'}
                        size={13}
                        color={theme.textMuted}
                      />
                      <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                        {isStanding ? 'Standing (Area Festival)' : 'Seated (Kursi Bernomor)'}
                      </Text>
                    </View>

                    {catClosed ? (
                      <View
                        style={{
                          backgroundColor: 'rgba(122, 46, 46, 0.18)',
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ color: '#f87171', fontSize: 11, fontWeight: '800' }}>DITUTUP</Text>
                      </View>
                    ) : catSoldOut ? (
                      <View
                        style={{
                          backgroundColor: 'rgba(122, 46, 46, 0.18)',
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ color: '#f87171', fontSize: 11, fontWeight: '800' }}>HABIS</Text>
                      </View>
                    ) : (
                      <View
                        style={{
                          backgroundColor: 'rgba(46, 204, 113, 0.14)',
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ color: Colors.success, fontSize: 11, fontWeight: '700' }}>
                          Tersedia {cat.availableSeats}
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Stage Map Modal */}
      <Modal
        visible={stageMapVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setStageMapVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View
            style={{
              width: '100%',
              backgroundColor: theme.card,
              borderRadius: 24,
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: Colors.gold,
            }}
          >
            <View
              style={{
                padding: 18,
                borderBottomWidth: 1,
                borderBottomColor: theme.border,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Denah Panggung</Text>
              <TouchableOpacity
                onPress={() => setStageMapVisible(false)}
                style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="close-circle" size={26} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={{ padding: 24, alignItems: 'center', backgroundColor: theme.bg }}>
              <View
                style={{
                  width: 200,
                  height: 56,
                  backgroundColor: theme.surface,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 28,
                  borderWidth: 2,
                  borderColor: theme.border,
                }}
              >
                <Text style={{ color: theme.text, fontWeight: '900', letterSpacing: 4 }}>PANGGUNG</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 14, marginBottom: 14 }}>
                <View
                  style={{
                    width: 96,
                    height: 74,
                    backgroundColor: 'rgba(200, 155, 60, 0.2)',
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: Colors.gold,
                  }}
                >
                  <Text style={{ color: Colors.gold, fontWeight: 'bold' }}>VIP A</Text>
                </View>
                <View
                  style={{
                    width: 96,
                    height: 74,
                    backgroundColor: 'rgba(200, 155, 60, 0.2)',
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1,
                    borderColor: Colors.gold,
                  }}
                >
                  <Text style={{ color: Colors.gold, fontWeight: 'bold' }}>VIP B</Text>
                </View>
              </View>
              <View
                style={{
                  width: 206,
                  height: 92,
                  backgroundColor: theme.surface,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text style={{ color: theme.text, fontWeight: 'bold' }}>FESTIVAL (STANDING)</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => setStageMapVisible(false)}
              style={{ backgroundColor: Colors.gold, padding: 15, alignItems: 'center' }}
            >
              <Text style={{ color: Colors.obsidian, fontWeight: '900', fontSize: 15 }}>Tutup Denah</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Sticky Bottom Bar */}
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: theme.card,
          borderTopWidth: 1,
          borderTopColor: theme.border,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 12) + 6,
          gap: 10,
        }}
      >
        {selectedCategory && !isSalesClosed && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600', flex: 1 }}>
              {selectedCategory.name}
            </Text>
            <Text style={{ color: Colors.gold, fontSize: 14, fontWeight: '900', flexShrink: 0 }}>
              Rp {(selectedUnitPrice * (selectedIsStanding ? ticketCount : 1)).toLocaleString('id-ID')}
            </Text>
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {selectedCategory && !isSalesClosed && selectedIsStanding && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                height: 48,
                backgroundColor: theme.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.border,
                paddingHorizontal: 4,
              }}
            >
              <TouchableOpacity
                onPress={() => setTicketCount((prev) => Math.max(1, prev - 1))}
                style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="remove" size={18} color={theme.text} />
              </TouchableOpacity>
              <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800', minWidth: 26, textAlign: 'center' }}>
                {ticketCount}
              </Text>
              <TouchableOpacity
                onPress={() => setTicketCount((prev) => Math.min(maxSelectableQty, prev + 1))}
                style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="add" size={18} color={theme.text} />
              </TouchableOpacity>
            </View>
          )}

          <GoldButton
            title={
              isExpired
                ? 'Event Sudah Selesai'
                : isSalesClosed
                ? 'Penjualan Ditutup'
                : !selectedCategory
                ? 'Pilih Kategori Tiket'
                : !selectedIsStanding
                ? 'Pilih Kursi'
                : 'Pesan Sekarang'
            }
            onPress={handleCheckout}
            disabled={!selectedCategory || isSalesClosed}
            size="md"
            style={{ flex: 1 }}
          />
        </View>
      </View>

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
              paddingBottom: 16,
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
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>Lokasi Venue</Text>
              <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                {event.venueName}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setMapModalVisible(false)}
              style={{
                width: 40,
                height: 40,
                backgroundColor: theme.iconBg,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </TouchableOpacity>
          </View>
          <MapView
            key={`full-${venueRegion.latitude}-${venueRegion.longitude}`}
            style={{ flex: 1 }}
            provider={PROVIDER_GOOGLE}
            initialRegion={venueRegion}
            showsUserLocation={true}
          >
            <Marker
              coordinate={{ latitude: venueRegion.latitude, longitude: venueRegion.longitude }}
              title={event.venueName}
              description={event.title}
            />
          </MapView>
          <View style={{ position: 'absolute', bottom: Math.max(insets.bottom, 16) + 12, left: 16, right: 16 }}>
            <GoldButton title="Tutup Peta" onPress={() => setMapModalVisible(false)} size="lg" />
          </View>
        </View>
      </Modal>
    </View>
  );
}
