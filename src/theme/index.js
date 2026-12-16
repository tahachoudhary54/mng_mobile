export const colors = {
  deepNavy: '#071A42',
  darkNavy: '#061331',
  primaryBlue: '#1557E8',
  secondaryBlue: '#2868F5',
  lightBlue: '#EEF3FF',
  white: '#FFFFFF',
  primaryText: '#171C28',
  secondaryText: '#747B89',
  mutedText: '#9CA3AF',
  border: '#E7EAF0',
  background: '#F8F9FC',
  error: '#DC2626',
  errorLight: '#FEF2F2',
};

export const typography = {
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 34,
  },
  fontWeight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  lineHeight: {
    xs: 16,
    sm: 20,
    md: 24,
    lg: 26,
    xl: 30,
    xxl: 36,
    display: 42,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 6,
  md: 10,
  lg: 12,
  xl: 16,
  full: 9999,
};

export const shadows = {
  subtle: {
    shadowColor: '#071A42',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  card: {
    shadowColor: '#071A42',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
};

export const layout = {
  screenPadding: 20,
  inputHeight: 48,
  buttonHeight: 48,
  cardPadding: 16,
  borderWidth: 1,
};

export const theme = {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
  layout,
};

export default theme;
