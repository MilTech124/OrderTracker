// Punkt wejścia. Zadanie lokalizacji w tle MUSI być zdefiniowane na najwyższym poziomie, zanim system obudzi
// aplikację (także w kontekście bez interfejsu, po ubiciu aplikacji przy działającej usłudze pierwszoplanowej).
// Importy plików z wariantem .web.js (storage/index, tokenStore, locationTask, confirm) są BEZ rozszerzenia — Metro
// wybiera wariant platformy tylko wtedy; z jawnym .js zawsze wczytałby wersję natywną.
import './src/tracking/locationTask';
import 'expo-router/entry';
