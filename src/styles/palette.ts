import type { Color } from '../lab/plots'

// Ivory glass, two transmitted colors, rim, dispersion, backlight, shadow.
export const finishes = [
  {
    name: '欧泊',
    en: 'Opal',
    hex: ['#f6f3ee', '#c9c5f8', '#ace5fb', '#547fce', '#a36fff', '#425a9b', '#101421'],
  },
  {
    name: '珍珠',
    en: 'Pearl',
    hex: ['#f1f6fb', '#b5d8f3', '#7af5df', '#39949e', '#767dea', '#336774', '#0e1925'],
  },
  {
    name: '蔷薇',
    en: 'Rose',
    hex: ['#fff4ee', '#f6d0d2', '#ffc0b0', '#bb6fa8', '#ec68b2', '#92556c', '#201523'],
  },
  {
    name: '冰川',
    en: 'Glacier',
    hex: ['#eff8f8', '#b8dee7', '#85e9f2', '#5787c5', '#618dff', '#3a6a8a', '#0d1729'],
  },
  {
    name: '琥珀',
    en: 'Amber',
    hex: ['#fdf3e9', '#f5ccbb', '#ffda9a', '#c77a69', '#c767a3', '#8d6047', '#1d1521'],
  },
  {
    name: '紫晶',
    en: 'Quartz',
    hex: ['#f5f1fc', '#d3bafa', '#f0cafa', '#8571c7', '#dc70c4', '#66518e', '#18142a'],
  },
  {
    name: '霞光',
    en: 'Twilight',
    hex: ['#fdf2f7', '#e5bfd6', '#f7cfda', '#b76886', '#eb9897', '#804e66', '#1c1425'],
  },
  {
    name: '月光',
    en: 'Lunar',
    hex: ['#f1f5fa', '#bcd0fa', '#a7d6f6', '#6388ba', '#63e6d9', '#47618b', '#101a2b'],
  },
  {
    name: '日晕',
    en: 'Solar',
    hex: ['#fdf6ea', '#f4dfb4', '#ffbe8b', '#e2785b', '#eb67a0', '#956047', '#1b1420'],
  },
  {
    name: '黑曜',
    en: 'Obsidian',
    hex: ['#f4f4f7', '#c7c3e0', '#9ebed7', '#4e649f', '#81dae3', '#464c71', '#11131e'],
  },
]
export const colorSets: Record<'dark' | 'light', Record<Color | string, string>> = {
  dark: {
    cyan: '#63e2fc',
    orange: '#ffbd79',
    purple: '#ad96ff',
    blue: '#75afff',
    green: '#67edc0',
    pink: '#fa91c8',
    muted: '#abb6ce',
    grid: '#b8d4ff23',
    axis: '#bbcef342',
    tick: '#b2bdd3',
    white: '#f5f8ff',
    bg: '#161f32',
    ink: '#0b1627',
  },
  light: {
    cyan: '#0077a3',
    orange: '#c4610c',
    purple: '#7450d6',
    blue: '#285cd1',
    green: '#00805f',
    pink: '#cf3370',
    muted: '#566580',
    grid: '#39578a24',
    axis: '#25467755',
    tick: '#53647c',
    white: '#0d1c39',
    bg: '#ffffff',
    ink: '#ffffff',
  },
}
export type Theme = keyof typeof colorSets
