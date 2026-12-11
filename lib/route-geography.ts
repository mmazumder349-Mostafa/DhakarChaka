/**
 * Geographic route anchors for Dhakar Chaka.
 * Coordinates are [longitude, latitude] in WGS84.
 *
 * This is a small derived dataset based mainly on OpenStreetMap place data
 * and checked map/official references. It is distributed under ODbL 1.0.
 * See OPEN_MAP_DATA.md for attribution and source notes.
 */
export type GeoPoint = [number, number];
export type RouteGeography = {
  start: GeoPoint;
  end: GeoPoint;
  source: string;
  confidence: "medium" | "medium";
};

export const ROUTE_GEOGRAPHY: Record<string, RouteGeography> = {
  "dh-01": { start: [90.41208, 23.7249], end: [90.3926893, 23.8693275], source: "OSM/Mapcarta: Gulistan; DhakaGraph checked OSM anchor: Uttara", confidence: "medium" },
  "dh-02": { start: [90.4212, 23.7273], end: [90.37146, 23.81041], source: "OSM/Mapcarta: Motijheel and Mirpur 10", confidence: "medium" },
  "dh-03": { start: [90.40924, 23.70588], end: [90.344246, 23.783726], source: "OSM/Mapcarta: Sadarghat; independently listed Gabtoli coordinates", confidence: "medium" },
  "dh-04": { start: [90.43381, 23.7094], end: [90.40463, 23.77947], source: "OSM/Mapcarta: Jatrabari and Mohakhali", confidence: "medium" },
  "dh-05": { start: [90.3900, 23.7580], end: [90.50142, 23.85342], source: "OSM-derived GeoLocale/Mapcarta: Farmgate and Purbachal", confidence: "medium" },
  "ct-01": { start: [91.83556, 22.33778], end: [91.7940, 22.2380], source: "OSM/Mapcarta: New Market; OSM-derived GeoLocale: Patenga", confidence: "medium" },
  "ct-02": { start: [91.8210, 22.3580], end: [91.75575, 22.41067], source: "OSM-derived GeoLocale: GEC Circle; OSM/Mapcarta: Faujdarhat", confidence: "medium" },
  "ct-03": { start: [91.84192, 22.37007], end: [91.81136, 22.32478], source: "OSM/Mapcarta: Bahaddarhat and Agrabad", confidence: "medium" },
  "rj-01": { start: [88.6042, 24.3745], end: [88.63283, 24.36442], source: "OSM-derived GeoLocale: Shaheb Bazar; research coordinate for Rajshahi University Kazla Gate", confidence: "medium" },
  "rj-02": { start: [88.60857, 24.3750], end: [88.60765, 24.40372], source: "OSM/Mapcarta: Rajshahi Railway Station and Nawdapara Haat", confidence: "medium" },
  "rg-01": { start: [89.25596, 25.74873], end: [89.23926, 25.72909], source: "OSM/Mapcarta: Jahaj Company and Modern Mor Road", confidence: "medium" },
  "rg-02": { start: [89.3001, 25.66661], end: [89.23211, 25.74365], source: "OSM/Mapcarta: Pairaband and Rangpur Bus Terminal", confidence: "medium" },
  "kh-01": { start: [89.55293, 22.82223], end: [89.585086, 22.777522], source: "OSM/Mapcarta: Shibbari Circle; verified bridge coordinates", confidence: "medium" },
  "kh-02": { start: [89.5111, 22.8874], end: [89.54436, 22.81627], source: "OSM/Mapcarta: KCC Daulatpur and Sonadanga", confidence: "medium" },
  "sy-01": { start: [91.8687, 24.8949], end: [91.87092, 24.96135], source: "OSM-derived GeoLocale: Zindabazar; Mapcarta/CAAB: Osmani Airport", confidence: "medium" },
  "sy-02": { start: [91.87167, 24.90528], end: [91.83334, 24.92004], source: "OSM/Mapcarta: Ambarkhana and SUST", confidence: "medium" },
  "ba-01": { start: [90.34827, 22.71441], end: [90.3459, 22.67845], source: "OSM/Mapcarta: Nathullabad and Rupatoli bus terminals", confidence: "medium" },
  "cu-01": { start: [91.1809, 23.4607], end: [91.1320, 23.4322], source: "OSM-derived GeoLocale: Kandirpar and Kotbari/BARD", confidence: "medium" },
  "my-01": { start: [90.39979, 24.76216], end: [90.4310, 24.7350], source: "OSM/Mapcarta: Town Hall and Maskanda", confidence: "medium" },
  "my-02": { start: [90.4030, 24.7500], end: [90.43, 24.72], source: "OSM-derived GeoLocale: Ganginarpar; FAO GIS: Bangladesh Agricultural University", confidence: "medium" },
  "fn-01": { start: [91.39660, 23.01440], end: [91.3822216, 23.0083611], source: "OSM/Mapcarta: Feni town; Bangladesh RHD chainage for Feni City Bypass/Mohipal", confidence: "medium" },
  "fn-02": { start: [91.39660, 23.01440], end: [91.83556, 22.33778], source: "OSM/Mapcarta: Feni town to New Market, central Chattogram; route distance to be traced on N1", confidence: "medium" },
  "fn-03": { start: [91.39660, 23.01440], end: [91.30357, 22.93656], source: "OSM/Mapcarta: Feni town and Daganbhuiyan", confidence: "medium" }
};

export const CITY_FALLBACK_CENTRES: Record<string, GeoPoint> = {
  Dhaka: [90.412, 23.78],
  Chattogram: [91.81, 22.36],
  Rajshahi: [88.605, 24.374],
  Rangpur: [89.255, 25.74],
  Khulna: [89.55, 22.82],
  Sylhet: [91.87, 24.9],
  Barishal: [90.35, 22.70],
  Cumilla: [91.18, 23.46],
  Mymensingh: [90.40, 24.75],
  Feni: [91.397, 23.014]
};
