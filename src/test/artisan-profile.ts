import type { OwnArtisanProfileDetails } from '../lib/api'

// Every value is distinct (the departure differs from the company address, the country from the
// default one) so a test notices when one of them is lost or replaced by a default.
export const storedProfile = (
  overrides: Partial<OwnArtisanProfileDetails> = {},
): OwnArtisanProfileDetails => ({
  id: 'artisan-1',
  companyName: 'Dupont SARL',
  siret: '12345678901234',
  phone: '0612345678',
  description: 'Plomberie et chauffage',
  address: '12 rue de la République',
  postalCode: '69001',
  city: 'Lyon',
  country: 'Belgique',
  departureAddress: '8 chemin des Vignes',
  departurePostalCode: '69300',
  departureCity: 'Caluire-et-Cuire',
  departureLatitude: 45.7946,
  departureLongitude: 4.8463,
  serviceRadiusKm: 35,
  validationStatus: 'rejected',
  validationReason: 'SIRET introuvable',
  ...overrides,
})
