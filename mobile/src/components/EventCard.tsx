import React, { memo, useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Shadows, getThemeColors } from '../constants/theme';
import { Event } from '../types';
import { Ionicons } from '@expo/vector-icons';
import { getAssetUrl } from '../api/config';
import { useApp } from '../context/AppContext';
import { isEventExpired, isEventSalesClosed } from '../utils/eventStatus';

interface EventCardProps {
  event: Event;
  onPress: () => void;
  variant?: 'featured' | 'grid';
}

const getImageUrl = (url?: string) => getAssetUrl(url, 'events');

function EventCard({ event, onPress, variant = 'featured' }: EventCardProps) {
  const { width } = useWindowDimensions();
  const { darkMode } = useApp();
  const theme = getThemeColors(darkMode);
  const cardWidth = Math.min(width * 0.84, 340);
  const gridCardWidth = (width - 32 - 12) / 2;
  const formattedDate = useMemo(() => {
    return new Date(event.eventDate).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [event.eventDate]);

  const lowestPrice = useMemo(() => {
    return event.categories?.length
      ? Math.min(...event.categories.map((c) => Number(c.price)))
      : 0;
  }, [event.categories]);

  const totalAvailableSeats = useMemo(() => {
    return event.categories?.reduce((sum, c) => sum + (c.availableSeats || 0), 0) || 0;
  }, [event.categories]);

  const isExpired = useMemo(() => isEventExpired(event), [event]);

  const isSalesClosed = useMemo(() => {
    return isEventSalesClosed(event) || event.categories?.every((c) => c.isSalesClosed);
  }, [event]);

  const bannerUri = useMemo(() => getImageUrl(event.bannerUrl), [event.bannerUrl]);

  if (variant === 'grid') {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        style={[
          {
            backgroundColor: theme.card,
            borderRadius: 18,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.border,
            width: gridCardWidth,
          },
          Shadows.card,
        ]}
      >
        <Image
          source={
            bannerUri
              ? { uri: bannerUri }
              : require('../../assets/icon.png')
          }
          fadeDuration={0}
          style={{ width: '100%', height: 108, backgroundColor: theme.surface }}
          resizeMode="cover"
        />
        {isSalesClosed && (
          <View
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              backgroundColor: Colors.oxblood,
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 8, fontWeight: '800' }}>
              {isExpired ? 'SELESAI' : 'SOLD OUT'}
            </Text>
          </View>
        )}
        <View style={{ padding: 12 }}>
          <Text
            numberOfLines={2}
            style={{ color: theme.text, fontWeight: '800', fontSize: 13, lineHeight: 17, marginBottom: 4 }}
          >
            {event.title}
          </Text>
          <Text numberOfLines={1} style={{ color: theme.textMuted, fontSize: 11, marginBottom: 6 }}>
            {formattedDate}
          </Text>
          <Text numberOfLines={1} style={{ color: Colors.gold, fontWeight: '900', fontSize: 13 }}>
            Rp {lowestPrice.toLocaleString('id-ID')}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  // Featured card
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={[
        {
          width: cardWidth,
          borderRadius: 22,
          overflow: 'hidden',
          marginRight: 14,
          backgroundColor: Colors.darkCard,
          borderWidth: 1,
          borderColor: Colors.darkBorder,
        },
        Shadows.dark,
      ]}
    >
      <Image
        source={
          bannerUri
            ? { uri: bannerUri }
            : require('../../assets/icon.png')
        }
        fadeDuration={0}
        style={{ width: '100%', height: 184, backgroundColor: Colors.darkSurface }}
        resizeMode="cover"
      />
      <LinearGradient
        colors={['transparent', 'rgba(20,17,15,0.95)']}
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 142,
          justifyContent: 'flex-end',
          padding: 16,
        }}
      >
        {isSalesClosed && (
          <View
            style={{
              position: 'absolute',
              top: -32,
              right: 16,
              backgroundColor: Colors.oxblood,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 10,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>
              {isExpired ? 'EVENT SELESAI' : 'SOLD OUT'}
            </Text>
          </View>
        )}
        <Text
          numberOfLines={2}
          style={{ color: '#fff', fontWeight: '900', fontSize: 17, marginBottom: 6 }}
        >
          {event.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <Ionicons name="calendar-outline" size={12} color={Colors.gold} />
            <Text style={{ color: '#D4CFC9', fontSize: 11 }}>{formattedDate}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1, minWidth: 0 }}>
            <Ionicons name="location-outline" size={12} color={Colors.gold} />
            <Text numberOfLines={1} style={{ color: '#D4CFC9', fontSize: 11, flex: 1 }}>
              {event.venueName}
            </Text>
          </View>
        </View>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginTop: 8,
          }}
        >
          <Text numberOfLines={1} style={{ color: Colors.gold, fontWeight: '900', fontSize: 15, flex: 1 }}>
            Mulai Rp {lowestPrice.toLocaleString('id-ID')}
          </Text>
          <View
            style={{
              backgroundColor: 'rgba(200,155,60,0.18)',
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 10,
              flexShrink: 0,
            }}
          >
            <Text style={{ color: Colors.gold, fontSize: 10, fontWeight: '800' }}>
              {totalAvailableSeats} kursi
            </Text>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default memo(EventCard);
