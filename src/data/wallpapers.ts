import { WallpaperOption } from '../types';
import midnightSlateImg from '../assets/images/wallpaper_midnight_slate_1798466680231.jpg';
import alpineDawnImg from '../assets/images/wallpaper_alpine_dawn_1798466680308.jpg';
import duneMinimalImg from '../assets/images/wallpaper_dune_minimal_1798466679208.jpg';

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'midnight-slate',
    nameAr: 'ساحل المساء',
    nameEn: 'Midnight Slate',
    nameFr: 'Côte nocturne',
    src: midnightSlateImg,
    fallbackGradient: 'linear-gradient(160deg, #0f172a 0%, #1e293b 52%, #334155 100%)',
    recommendedTheme: 'dark',
  },
  {
    id: 'alpine-dawn',
    nameAr: 'فجر الجبال',
    nameEn: 'Alpine Dawn',
    nameFr: 'Aube alpine',
    src: alpineDawnImg,
    fallbackGradient: 'linear-gradient(180deg, #dbe4ee 0%, #bac8d8 58%, #64748b 100%)',
    recommendedTheme: 'light',
  },
  {
    id: 'dune-minimal',
    nameAr: 'كثبان هادئة',
    nameEn: 'Quiet Dunes',
    nameFr: 'Dunes calmes',
    src: duneMinimalImg,
    fallbackGradient: 'linear-gradient(180deg, #e5e2dc 0%, #c8c1b6 62%, #8e8579 100%)',
    recommendedTheme: 'light',
  },
];
