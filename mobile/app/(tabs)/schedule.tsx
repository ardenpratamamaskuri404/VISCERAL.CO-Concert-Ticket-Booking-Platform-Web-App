import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Image,
  RefreshControl,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, getThemeColors } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { getAssetUrl } from '../../src/api/config';
import { CountdownBoxes, CountdownInline } from '../../src/components/CountdownTimer';
import { isEventExpired, isEventSalesClosed } from '../../src/utils/eventStatus';
import { Ionicons } from '@expo/vector-icons';

const ScheduleEventRow = memo(function ScheduleEventRow({
  ev,
  artistNames,
  theme,
  onPress,
}: {
  ev: any;
  artistNames: string;
  theme: ReturnType<typeof getThemeColors>;
  onPress: () => void;
}) {
  const { monthShort, dayNum, timeWib } = useMemo(() => {
    const d = new Date(ev.eventDate);
    return {
      monthShort: d.toLocaleDateString('id-ID', { month: 'short' }),
      dayNum: d.getDate(),
      timeWib: d
        .toLocaleTimeString('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
        .replace('.', ':'),
    };
  }, [ev.eventDate]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        backgroundColor: theme.card,
        borderRadius: 20,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: theme.border,
        flexDirection: 'row',
        gap: 14,
        alignItems: 'center',
      }}
    >
      {/* Kotak Tanggal */}
      <View
        style={{
          width: 58,
          height: 64,
          borderRadius: 16,
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: theme.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' }}>
          {monthShort}
        </Text>
        <Text style={{ color: theme.text, fontSize: 22, fontWeight: '900' }}>
          {dayNum}
        </Text>
      </View>

      {/* Info Event */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          {(() => {
            const expired = isEventExpired(ev);
            const closed = isEventSalesClosed(ev);
            return (
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 99,
                  backgroundColor: closed
                    ? 'rgba(122, 46, 46, 0.2)'
                    : 'rgba(46, 204, 113, 0.15)',
                }}
              >
                <Text
                  style={{
                    color: closed ? '#f87171' : Colors.success,
                    fontSize: 9,
                    fontWeight: '900',
                  }}
                >
                  {expired ? 'EVENT SELESAI' : closed ? 'PENJUALAN DITUTUP' : 'TERSEDIA'}
                </Text>
              </View>
            );
          })()}
          <CountdownInline targetDate={ev.eventDate} color={theme.gold} />
        </View>

        <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }} numberOfLines={1}>
          {ev.title}
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
          {timeWib} WIB • {ev.venueName}
        </Text>
        {artistNames ? (
          <Text style={{ color: theme.gold, fontSize: 11, fontWeight: '600', marginTop: 3 }} numberOfLines={1}>
            {artistNames}
          </Text>
        ) : null}
      </View>

      <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
    </TouchableOpacity>
  );
});

export default function ScheduleTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { events, artists, fetchEvents, darkMode } = useApp();
  const theme = getThemeColors(darkMode);

  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchEvents();
    setRefreshing(false);
  }, [fetchEvents]);

  const artistNameMap = useMemo(() => {
    const map = new Map<string, string>();
    artists.forEach((a) => map.set(a.id, a.name));
    return map;
  }, [artists]);

  const sortedEvents = useMemo(() => {
    return events
      .filter((ev) => ev.status === 'PUBLISHED')
      .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  }, [events]);

  const monthOptions = useMemo(() => {
    const map = new Map<string, string>();
    sortedEvents.forEach((ev) => {
      const d = new Date(ev.eventDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
      if (!map.has(key)) map.set(key, label);
    });
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [sortedEvents]);

  const filteredEvents = useMemo(() => {
    return sortedEvents.filter((ev) => {
      if (onlyAvailable && isEventSalesClosed(ev)) return false;
      if (selectedMonth === 'ALL') return true;
      const d = new Date(ev.eventDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return key === selectedMonth;
    });
  }, [sortedEvents, selectedMonth, onlyAvailable]);

  const nextUpcomingEvent = useMemo(() => {
    return sortedEvents.find((ev) => !isEventSalesClosed(ev)) || null;
  }, [sortedEvents]);

  const getEventArtistNames = useCallback(
    (ev: any) => {
      if (!ev?.artists) return '';
      return ev.artists
        .map((ea: any) => artistNameMap.get(ea.artistId))
        .filter(Boolean)
        .join(', ');
    },
    [artistNameMap]
  );

  const renderRow = useCallback(
    ({ item }: { item: any }) => (
      <ScheduleEventRow
        ev={item}
        artistNames={getEventArtistNames(item)}
        theme={theme}
        onPress={() => router.push(`/event/${item.id}`)}
      />
    ),
    [getEventArtistNames, theme, router]
  );

  const listHeader = (
    <View>
      {/* Spotlight Konser Terdekat + Real-Time Countdown */}
      {nextUpcomingEvent && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.push(`/event/${nextUpcomingEvent.id}`)}
          style={{
            backgroundColor: theme.card,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: Colors.gold,
            overflow: 'hidden',
            marginBottom: 22,
          }}
        >
          {nextUpcomingEvent.bannerUrl ? (
            <Image
              source={{ uri: getAssetUrl(nextUpcomingEvent.bannerUrl, 'events') || undefined }}
              fadeDuration={0}
              style={{ width: '100%', height: 150 }}
              resizeMode="cover"
            />
          ) : null}

          <View style={{ padding: 18 }}>
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: Colors.gold,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 99,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: Colors.obsidian, fontSize: 10, fontWeight: '900' }}>
                KONSER TERDEKAT
              </Text>
            </View>

            <Text style={{ color: theme.text, fontSize: 19, fontWeight: '900', marginBottom: 6 }}>
              {nextUpcomingEvent.title}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 14 }}>
              {new Date(nextUpcomingEvent.eventDate).toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}{' '}
              • {nextUpcomingEvent.venueName}
            </Text>

            <CountdownBoxes
              targetDate={nextUpcomingEvent.eventDate}
              surfaceColor={theme.surface}
              borderColor={theme.border}
              goldColor={theme.gold}
              mutedColor={theme.textMuted}
              variant="schedule"
            />
          </View>
        </TouchableOpacity>
      )}

      {/* Filter Bulan & Tersedia */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, marginBottom: 20 }}
      >
        <TouchableOpacity
          onPress={() => setSelectedMonth('ALL')}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 99,
            backgroundColor: selectedMonth === 'ALL' ? Colors.gold : theme.card,
            borderWidth: 1,
            borderColor: selectedMonth === 'ALL' ? Colors.gold : theme.border,
          }}
        >
          <Text
            style={{
              color: selectedMonth === 'ALL' ? Colors.obsidian : theme.text,
              fontSize: 12,
              fontWeight: '800',
            }}
          >
            Semua Bulan
          </Text>
        </TouchableOpacity>

        {monthOptions.map((m) => {
          const active = selectedMonth === m.key;
          return (
            <TouchableOpacity
              key={m.key}
              onPress={() => setSelectedMonth(m.key)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 99,
                backgroundColor: active ? Colors.gold : theme.card,
                borderWidth: 1,
                borderColor: active ? Colors.gold : theme.border,
              }}
            >
              <Text
                style={{
                  color: active ? Colors.obsidian : theme.text,
                  fontSize: 12,
                  fontWeight: '700',
                }}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          onPress={() => setOnlyAvailable((prev) => !prev)}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 99,
            backgroundColor: onlyAvailable ? Colors.oxblood : theme.card,
            borderWidth: 1,
            borderColor: onlyAvailable ? Colors.oxblood : theme.border,
          }}
        >
          <Text
            style={{
              color: onlyAvailable ? Colors.white : theme.text,
              fontSize: 12,
              fontWeight: '700',
            }}
          >
            Tersedia Saja
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: Math.max(insets.top + 12, 48),
          paddingBottom: 16,
          backgroundColor: theme.card,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <Text style={{ color: theme.gold, fontSize: 24, fontWeight: '900' }}>
          Jadwal Konser
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
          Hitung mundur & agenda pertunjukan VISCERAL.CO secara real-time
        </Text>
      </View>

      <FlatList
        data={filteredEvents}
        keyExtractor={(item) => item.id}
        renderItem={renderRow}
        contentContainerStyle={{ padding: 16, paddingBottom: Math.max(insets.bottom, 16) + 100 }}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Ionicons name="calendar-outline" size={48} color={theme.border} style={{ marginBottom: 12 }} />
            <Text style={{ color: theme.textMuted, fontSize: 14 }}>
              Tidak ada jadwal konser pada filter ini.
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.gold} />
        }
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
      />
    </View>
  );
}
