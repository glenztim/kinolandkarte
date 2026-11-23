export interface PopularCity {
  name: string;
  latitude: number;
  longitude: number;
}

/** Curated shortlist shown as quick pills, each with known exact coordinates. */
export const POPULAR_CITIES: PopularCity[] = [
  { name: "Berlin", latitude: 52.52, longitude: 13.405 },
  { name: "Hamburg", latitude: 53.5511, longitude: 9.9937 },
  { name: "München", latitude: 48.1351, longitude: 11.582 },
  { name: "Köln", latitude: 50.9375, longitude: 6.9603 },
  { name: "Frankfurt am Main", latitude: 50.1109, longitude: 8.6821 },
  { name: "Stuttgart", latitude: 48.7758, longitude: 9.1829 },
];
