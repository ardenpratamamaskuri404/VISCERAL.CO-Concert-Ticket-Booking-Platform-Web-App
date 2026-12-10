import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  RefreshControl,
  TouchableOpacity,
  FlatList,
  TextInput,
  Image,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, getThemeColors } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { useAuth } from '../../src/context/AuthContext';
import { getAssetUrl } from '../../src/api/config';
import EventCard from '../../src/components/EventCard';
import VisceralLogo from '../../src/components/VisceralLogo';
import { CountdownBoxes } from '../../src/components/CountdownTimer';
import { isEventSalesClosed } from '../../src/utils/eventStatus';
import { Ionicons } from '@expo/vector-icons';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { events, artists, fetchEvents, fetchArtists, darkMode } = useApp();
  const { currentUser } = useAuth();
  const theme = getThemeColors(darkMode);

  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArtistId, setSelectedArtistId] = useState<string | null>(null);

  const nextUpcomingEvent = useMemo(() => {
    const published = events
      .filter((e) => e.status === 'PUBLISHED')
      .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
    return published.find((e) => !isEventSalesClosed(e)) || null;
  }, [events]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchEvents(), fetchArtists()]);
    setRefreshing(false);
  }, [fetchEvents, fetchArtists]);

  const featuredEvents = useMemo(
    () => events.filter((e) => e.status === 'PUBLISHED').slice(0, 3),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((e) => {
      if (e.status !== 'PUBLISHED') return false;
      const matchesSearch =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.venueName.toLowerCase().includes(q);
      const matchesArtist =
        !selectedArtistId || e.artists?.some((ea) => ea.artistId === selectedArtistId);
      return matchesSearch && matchesArtist;
    });
  }, [events, searchQuery, selectedArtistId]);

  const renderGridItem = useCallback(
    ({ item }: { item: any }) => (
      <EventCard
        event={item}
        variant="grid"
        onPress={() => router.push(`/event/${item.id}`)}
      />
    ),
    [router]
  );

  const renderFeaturedItem = useCallback(
    ({ item }: { item: any }) => (
      <EventCard
        event={item}
        variant="featured"
        onPress={() => router.push(`/event/${item.id}`)}
      />
    ),
    [router]
  );

  const renderArtistItem = useCallback(
    ({ item: artist }: { item: any }) => {
      const isSelected = selectedArtistId === artist.id;
      const photoUri = getAssetUrl(artist.photoUrl, 'artists');
      return (
        <TouchableOpacity
          onPress={() => setSelectedArtistId(isSelected ? null : artist.id)}
          style={{ alignItems: 'center', width: 72 }}
        >
          <View
            style={{
              width: 62,
              height: 62,
              borderRadius: 31,
              backgroundColor: theme.card,
              borderWidth: 2,
              borderColor: isSelected ? Colors.gold : theme.border,
              overflow: 'hidden',
              marginBottom: 6,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {photoUri ? (
              <Image source={{ uri: photoUri }} fadeDuration={0} style={{ width: '100%', height: '100%' }} />
            ) : (
              <Ionicons name="person" size={24} color={theme.textMuted} />
            )}
          </View>
          <Text
            numberOfLines={1}
            style={{
              color: isSelected ? theme.gold : theme.textMuted,
              fontSize: 11,
              fontWeight: isSelected ? '800' : '600',
              textAlign: 'center',
            }}
          >
            {artist.name}
          </Text>
        </TouchableOpacity>
      );
    },
    [selectedArtistId, theme]
  );

  const listHeader = (
    <View>
      {/* Search Bar */}
      <View style={{ paddingHorizontal: 16, marginTop: 14, marginBottom: 24 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: theme.card,
            borderRadius: 16,
            paddingHorizontal: 14,
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          <Ionicons name="search" size={19} color={theme.textMuted} />
          <TextInput
            style={{ flex: 1, color: theme.text, paddingVertical: 13, paddingHorizontal: 10, fontSize: 14 }}
            placeholder="Cari konser impianmu..."
            placeholderTextColor={theme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {/* Live Countdown Card + Link ke Jadwal Lengkap */}
      {!searchQuery && !selectedArtistId && nextUpcomingEvent && (
        <View style={{ paddingHorizontal: 16, marginBottom: 24 }}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => router.push('/(tabs)/schedule')}
            style={{
              backgroundColor: theme.card,
              borderRadius: 20,
              padding: 16,
              borderWidth: 1,
              borderColor: Colors.gold,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Text numberOfLines={1} style={{ color: theme.gold, fontSize: 10, fontWeight: '900', letterSpacing: 0.8, flex: 1 }}>
                KONSER TERDEKAT • LIVE COUNTDOWN
              </Text>
              <Text style={{ color: theme.gold, fontSize: 11, fontWeight: '700', flexShrink: 0 }}>
                Lihat Jadwal →
              </Text>
            </View>
            <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800', marginBottom: 12 }} numberOfLines={1}>
              {nextUpcomingEvent.title}
            </Text>
            <CountdownBoxes
              targetDate={nextUpcomingEvent.eventDate}
              surfaceColor={theme.surface}
              borderColor={theme.border}
              goldColor={theme.gold}
              mutedColor={theme.textMuted}
              variant="home"
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Live Artists Lineup Filter */}
      {artists.length > 0 && (
        <View style={{ marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 }}>
            <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>Lineup Artis</Text>
            {selectedArtistId && (
              <TouchableOpacity onPress={() => setSelectedArtistId(null)}>
                <Text style={{ color: theme.gold, fontSize: 12, fontWeight: '700' }}>Reset Filter</Text>
              </TouchableOpacity>
            )}
          </View>
          <FlatList
            data={artists}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}
            keyExtractor={(item) => item.id}
            renderItem={renderArtistItem}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={3}
          />
        </View>
      )}

      {/* Featured Events */}
      {!searchQuery && !selectedArtistId && featuredEvents.length > 0 && (
        <View style={{ marginBottom: 26 }}>
          <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800', marginLeft: 16, marginBottom: 14 }}>
            Highlight Event
          </Text>
          <FlatList
            data={featuredEvents}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16 }}
            keyExtractor={(item) => item.id}
            renderItem={renderFeaturedItem}
            initialNumToRender={3}
          />
        </View>
      )}

      {/* All Events Section Title */}
      <View style={{ paddingHorizontal: 16 }}>
        <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800', marginBottom: 14 }}>
          {searchQuery ? 'Hasil Pencarian' : 'Semua Konser'}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: Math.max(insets.top + 10, 48),
          paddingBottom: 14,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: theme.card,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <VisceralLogo size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>Selamat datang,</Text>
            <Text numberOfLines={1} style={{ color: theme.gold, fontSize: 16, fontWeight: '800' }}>
              {currentUser?.fullName?.split(' ')[0] || 'Pengunjung'}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/schedule')}
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="calendar-outline" size={20} color={theme.gold} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/chat')}
            style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="chatbubble-ellipses" size={20} color={theme.gold} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={filteredEvents}
        numColumns={2}
        keyExtractor={(item) => item.id}
        renderItem={renderGridItem}
        columnWrapperStyle={{ paddingHorizontal: 16, gap: 12, marginBottom: 12 }}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 100 }}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={{ width: '100%', alignItems: 'center', paddingVertical: 40 }}>
            <Text style={{ color: Colors.textMuted, fontSize: 14 }}>Tidak ada event yang ditemukan.</Text>
          </View>
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.gold} />}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
      />
    </View>
  );
}
