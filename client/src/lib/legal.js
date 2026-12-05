// Dane usługodawcy i wersja dokumentów prawnych w jednym miejscu (regulamin, polityka prywatności, rejestracja).
// Firma zgodnie z danymi na brutecode.pl (legalName); przy JDG musi zawierać imię i nazwisko.
// Przy zmianie treści regulaminu podnieś TERMS_VERSION tutaj i w server/lib/terms.js.
import { CONTACT } from '../components/landing/content.js';

export const PROVIDER = {
  name: 'BRUTECODE JAROSŁAW MATUSIAK (Jarosław Matusiak prowadzący jednoosobową działalność gospodarczą)',
  short: 'BruteCode Jarosław Matusiak',
  address: 'Słopnice 124, 34-615 Słopnice',
  nip: '737 215 91 43',
  email: CONTACT.email,
  phone: CONTACT.phone,
};

export const TERMS_VERSION = '2026-12-05-3';
export const LEGAL_UPDATED = '5 grudnia 2026';
