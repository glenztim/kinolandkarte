import L from "leaflet";

export function getCinemaIcon(isSelected: boolean) {
  return L.divIcon({
    className: "",
    html: `<span class="cinema-pin${isSelected ? " cinema-pin--selected" : ""}"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}
