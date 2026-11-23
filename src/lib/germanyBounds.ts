import type { LatLngBoundsExpression, LatLngTuple } from "leaflet";

//export const GERMANY_BOUNDS: LatLngBoundsExpression = [
//  [47.0, 2.5],
//  [55.3, 15.5],
//];

export const GERMANY_BOUNDS: [number, number, number, number] = [
  //2.5, 47.0, 15.5, 55.3
  1.0, 45.0, 17.0, 56.5
];

export const GERMANY_CENTER: LatLngTuple = [51.0, 9.0];
export const GERMANY_MIN_ZOOM = 5;
export const GERMANY_MAX_ZOOM = 15;
