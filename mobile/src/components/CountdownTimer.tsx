import React, { useState, useEffect, memo } from 'react';
import { View, Text } from 'react-native';

function computeRemaining(targetDate: string) {
  const diff = new Date(targetDate).getTime() - Date.now();
  if (diff <= 0) return { isPast: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  return {
    isPast: false,
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

interface CountdownBoxesProps {
  targetDate: string;
  surfaceColor: string;
  borderColor: string;
  goldColor: string;
  mutedColor: string;
  variant?: 'home' | 'schedule';
}

// Komponen leaf terisolasi agar timer 1 detik tidak memicu re-render seluruh layar daftar event
export const CountdownBoxes = memo(function CountdownBoxes({
  targetDate,
  surfaceColor,
  borderColor,
  goldColor,
  mutedColor,
  variant = 'home',
}: CountdownBoxesProps) {
  const [time, setTime] = useState(() => computeRemaining(targetDate));

  useEffect(() => {
    setTime(computeRemaining(targetDate));
    const timer = setInterval(() => {
      setTime(computeRemaining(targetDate));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  const boxes = [
    { label: 'Hari', val: time.days },
    { label: 'Jam', val: time.hours },
    { label: 'Menit', val: time.minutes },
    { label: 'Detik', val: time.seconds },
  ];

  const isSchedule = variant === 'schedule';

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {boxes.map((box) => (
          <View
            key={box.label}
            style={{
              flex: 1,
              backgroundColor: surfaceColor,
              borderRadius: isSchedule ? 14 : 12,
              paddingVertical: isSchedule ? 10 : 8,
              alignItems: 'center',
              borderWidth: 1,
              borderColor,
            }}
          >
            <Text style={{ color: goldColor, fontSize: isSchedule ? 20 : 16, fontWeight: '900' }}>
              {String(box.val).padStart(2, '0')}
            </Text>
            <Text style={{ color: mutedColor, fontSize: isSchedule ? 10 : 9, fontWeight: '700' }}>
              {box.label}
            </Text>
          </View>
        ))}
      </View>
      {time.isPast && (
        <View
          style={{
            backgroundColor: 'rgba(122, 46, 46, 0.2)',
            borderRadius: 10,
            paddingVertical: 6,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#f87171', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }}>
            JADWAL EVENT TELAH SELESAI
          </Text>
        </View>
      )}
    </View>
  );
});

export const CountdownInline = memo(function CountdownInline({
  targetDate,
  color,
}: {
  targetDate: string;
  color: string;
}) {
  const [time, setTime] = useState(() => computeRemaining(targetDate));

  useEffect(() => {
    setTime(computeRemaining(targetDate));
    const timer = setInterval(() => {
      setTime(computeRemaining(targetDate));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  if (time.isPast) {
    return (
      <Text style={{ color: '#f87171', fontSize: 10, fontWeight: '800' }}>
        Jadwal Lewat
      </Text>
    );
  }

  return (
    <Text style={{ color, fontSize: 10, fontWeight: '800' }}>
      {time.days}h {String(time.hours).padStart(2, '0')}:
      {String(time.minutes).padStart(2, '0')}:
      {String(time.seconds).padStart(2, '0')}
    </Text>
  );
});
