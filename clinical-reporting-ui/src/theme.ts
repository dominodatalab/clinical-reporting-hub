import type { ThemeConfig } from 'antd';

/**
 * Domino Design System (DDS) values + the Ant Design theme built from them.
 */

export const ref = {
  neutralLight: {
    50: '#FFFFFF', 100: '#FAFAFA', 200: '#F7F7F7', 300: '#F5F5F5', 400: '#EBEBEB',
    500: '#E0E0E0', 600: '#D6D6D6', 700: '#CCCCCC', 800: '#C2C2C2', 900: '#B8B8B8',
  },
  neutralDark: {
    50: '#BCBCC8', 100: '#A5A5B6', 200: '#8F8FA3', 300: '#787891', 400: '#65657B',
    500: '#535365', 600: '#40404F', 700: '#2E2E38', 800: '#1C1C22', 900: '#000000',
  },
  purple: {
    50: '#F0EEFC', 100: '#D1CBF6', 200: '#B2A8F0', 300: '#9285EA', 400: '#7362E4',
    500: '#543FDE', 600: '#3B23D1', 700: '#311EAE', 800: '#27188C', 900: '#1D1269',
  },
  green: {
    50: '#EFFBF5', 100: '#CEF3E0', 200: '#ADEBCB', 300: '#8CE3B6', 400: '#6BDBA1',
    500: '#4AD38D', 600: '#30C578', 700: '#28A464', 800: '#208350', 900: '#18633C',
  },
  red: {
    50: '#FEECEF', 100: '#FCC5CE', 200: '#FA9EAD', 300: '#F8778D', 400: '#F6516C',
    500: '#F42A4B', 600: '#E90C31', 700: '#C20A29', 800: '#9B0821', 900: '#740618',
  },
  yellow: {
    50: '#FDFBEB', 100: '#FAF6D7', 200: '#F8F2C3', 300: '#F6EDAF', 400: '#F1E486',
    500: '#ECDC5E', 600: '#E7D336', 700: '#CCB718', 800: '#998A12', 900: '#665C0C',
  },
  orange: {
    50: '#FFEEEB', 100: '#FFDCD6', 200: '#FFBAAD', 300: '#FFAA99', 400: '#FF8870',
    500: '#FF6543', 600: '#FF481F', 700: '#F52D00', 800: '#CC2500', 900: '#A31E00',
  },
  blue: {
    50: '#EBF6FF', 100: '#D6EDFF', 200: '#ADDCFF', 300: '#85CAFF', 400: '#47AFFF',
    500: '#1496FF', 600: '#0087F5', 700: '#0070CC', 800: '#005AA3', 900: '#00437A',
  },
  pink: {
    50: '#FDEDF7', 100: '#FBDAEE', 200: '#F7B6DD', 300: '#F391CC', 400: '#ED5AB2',
    500: '#E835A7', 600: '#DC1895', 700: '#B8147C', 800: '#931063', 900: '#6E0C4A',
  },
  aqua: {
    50: '#EEFCFA', 100: '#DCF9F5', 200: '#B9F3EB', 300: '#96EDE2', 400: '#62E4D3',
    500: '#2EDCC4', 600: '#21C0AB', 700: '#1B9D8C', 800: '#157A6D', 900: '#0F574E',
  },
  lime: {
    50: '#FAFCEE', 100: '#F5F9DC', 200: '#EBF3B9', 300: '#E2ED96', 400: '#D3E462',
    500: '#CBDE3E', 600: '#BDD123', 700: '#9EAE1E', 800: '#7E8C18', 900: '#5F6912',
  },
  brown: {
    50: '#F9F4F1', 100: '#F3E9E2', 200: '#E1C9B7', 300: '#CFA98C', 400: '#BD8961',
    500: '#A9734C', 600: '#8D603F', 700: '#714C33', 800: '#543926', 900: '#382619',
  },
} as const;

export const color = {
  textPrimary: ref.neutralDark[700],
  textSecondary: ref.neutralDark[400],
  textTertiary: ref.neutralDark[200],
  textDisabled: ref.neutralDark[50],
  textInverse: ref.neutralLight[50],
  textBrand: ref.purple[500],
  textBrandHover: ref.purple[600],
  textBrandActive: ref.purple[700],
  textDanger: ref.red[700],
  textDangerActive: ref.red[800],
  textSuccess: ref.green[900],
  textWarning: ref.yellow[900],

  borderDivider: ref.neutralLight[300],
  borderControl: ref.neutralLight[600],
  borderBrand: ref.purple[100],
  borderDanger: ref.red[100],
  borderSuccess: ref.green[100],
  borderWarning: ref.yellow[100],
  borderDisabled: ref.neutralLight[400],

  bgPage: ref.neutralLight[100],
  bgSurface: ref.neutralLight[50],
  bgSurfaceHover: ref.neutralLight[100],
  bgSurfaceActive: ref.neutralLight[200],
  bgInset: ref.neutralLight[200],
  bgInverse: ref.neutralDark[700],
  bgBrand: ref.purple[50],
  bgSuccess: ref.green[50],
  bgDanger: ref.red[50],
  bgWarning: ref.yellow[50],
  bgDisabled: ref.neutralLight[400],

  fillPrimary: ref.purple[500],
  fillPrimaryHover: ref.purple[600],
  fillPrimaryActive: ref.purple[700],
  fillSecondary: ref.purple[50],
  fillSecondaryHover: ref.purple[100],
  fillSecondaryActive: ref.purple[200],
  fillSuccess: ref.green[600],
  fillSuccessHover: ref.green[700],
  fillSuccessActive: ref.green[800],
  fillDanger: ref.red[600],
  fillDangerHover: ref.red[700],
  fillDangerActive: ref.red[800],
  fillWarning: ref.yellow[600],
  fillWarningHover: ref.yellow[700],
  fillWarningActive: ref.yellow[800],

  highlight: ref.yellow[200],

  accentPurple: ref.purple[400],
  accentOrange: ref.orange[400],
  accentBlue: ref.blue[400],
  accentPink: ref.pink[400],
  accentAqua: ref.aqua[400],
  accentGray: ref.neutralDark[300],
  accentLime: ref.lime[500],
  accentBrown: ref.brown[400],
  accentPurpleTint: ref.purple[50],
  accentPurpleText: ref.purple[700],
  accentBlueTint: ref.blue[50],
  accentBlueText: ref.blue[700],
} as const;

export const font = {
  family: "Inter, Lato, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  mono: "'Roboto Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace",
  size: {
    h1: 24,
    h2: 20,
    h3: 16,
    bodyLarge: 16,
    body: 14,
    small: 12,
  },
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: 1.571,
} as const;

// Ant Design theme mapped to Domino Design System semantic tokens.
export const dominoTheme: ThemeConfig = {
  token: {
    colorPrimary: color.fillPrimary,
    colorPrimaryHover: color.fillPrimaryHover,
    colorPrimaryActive: color.fillPrimaryActive,
    colorText: color.textPrimary,
    colorTextSecondary: color.textSecondary,
    colorTextTertiary: color.textTertiary,
    colorSuccess: color.fillSuccess,
    colorWarning: color.fillWarning,
    colorError: color.fillDanger,
    colorInfo: color.accentBlueText,
    colorBgContainer: color.bgSurface,
    colorBgLayout: color.bgPage,
    colorBorder: color.borderControl,
    colorBorderSecondary: color.borderDivider,
    fontFamily: font.family,
    fontFamilyCode: font.mono,
    fontSize: font.size.body,
    borderRadius: 4,
    borderRadiusLG: 8,
  },
  components: {
    Button: { primaryShadow: 'none', defaultShadow: 'none' },
    Table: { headerBg: color.bgPage, rowHoverBg: ref.neutralLight[300] },
  },
};
