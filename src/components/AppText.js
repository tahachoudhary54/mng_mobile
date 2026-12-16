import React from 'react';
import { Text } from 'react-native';
import { theme } from '../theme';

const COLOR_MAP = {
  primary: theme.colors.primaryText,
  secondary: theme.colors.secondaryText,
  muted: theme.colors.mutedText,
  inverse: theme.colors.white,
  brand: theme.colors.primaryBlue,
  navy: theme.colors.deepNavy,
  error: theme.colors.error,
};

export default function AppText({
  children,
  size = 'md',
  weight = 'regular',
  color = 'primary',
  align = 'left',
  style,
  ...props
}) {
  const fontSize = theme.typography.fontSize[size] ?? theme.typography.fontSize.md;
  const lineHeight = theme.typography.lineHeight[size] ?? theme.typography.lineHeight.md;
  const fontWeight = theme.typography.fontWeight[weight] ?? theme.typography.fontWeight.regular;
  const textColor = COLOR_MAP[color] ?? color;

  return (
    <Text
      style={[
        {
          fontSize,
          lineHeight,
          fontWeight,
          color: textColor,
          textAlign: align,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </Text>
  );
}

