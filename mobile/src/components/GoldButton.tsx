import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, ViewStyle, TextStyle, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GoldGradient, Colors, Shadows, getThemeColors } from '../constants/theme';
import { useApp } from '../context/AppContext';

interface GoldButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  variant?: 'solid' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export default function GoldButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  icon,
  style,
  textStyle,
  variant = 'solid',
  size = 'md',
}: GoldButtonProps) {
  const { darkMode } = useApp();
  const theme = getThemeColors(darkMode);
  const paddingMap = { sm: 10, md: 13, lg: 16 };
  const minHeightMap = { sm: 40, md: 48, lg: 54 };
  const fontMap = { sm: 12, md: 14, lg: 16 };
  const isDisabled = disabled || loading;

  if (variant === 'outline') {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.7}
        style={[
          {
            borderWidth: 1.5,
            borderColor: disabled ? theme.border : Colors.gold,
            borderRadius: 14,
            minHeight: minHeightMap[size],
            paddingVertical: paddingMap[size],
            paddingHorizontal: 18,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            opacity: disabled ? 0.6 : 1,
          },
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={Colors.gold} />
        ) : (
          <>
            {icon}
            <Text
              numberOfLines={1}
              style={[
                {
                  color: disabled ? theme.textMuted : Colors.gold,
                  fontWeight: '800',
                  fontSize: fontMap[size],
                  letterSpacing: 0.3,
                },
                textStyle,
              ]}
            >
              {title}
            </Text>
          </>
        )}
      </TouchableOpacity>
    );
  }

  if (disabled) {
    return (
      <View
        style={[
          {
            borderRadius: 14,
            minHeight: minHeightMap[size],
            paddingVertical: paddingMap[size],
            paddingHorizontal: 18,
            backgroundColor: darkMode ? '#2A2520' : '#E6E1DB',
            borderWidth: 1,
            borderColor: darkMode ? '#3D352E' : '#D5CEC5',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          },
          style,
        ]}
      >
        {icon}
        <Text
          numberOfLines={1}
          style={[
            {
              color: theme.textMuted,
              fontWeight: '800',
              fontSize: fontMap[size],
              letterSpacing: 0.3,
            },
            textStyle,
          ]}
        >
          {title}
        </Text>
      </View>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      style={[{ borderRadius: 14, ...Shadows.gold }, style]}
    >
      <LinearGradient
        colors={GoldGradient as any}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 14,
          minHeight: minHeightMap[size],
          paddingVertical: paddingMap[size],
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        {loading ? (
          <ActivityIndicator size="small" color={Colors.obsidian} />
        ) : (
          <>
            {icon}
            <Text
              numberOfLines={1}
              style={[
                {
                  color: Colors.obsidian,
                  fontWeight: '900',
                  fontSize: fontMap[size],
                  letterSpacing: 0.3,
                },
                textStyle,
              ]}
            >
              {title}
            </Text>
          </>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}
