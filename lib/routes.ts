export type City = "Dhaka" | "Chattogram" | "Rajshahi" | "Rangpur" | "Khulna" | "Sylhet" | "Barishal" | "Cumilla" | "Mymensingh" | "Feni";

export type BusRoute = {
  id: string;
  from: string;
  to: string;
  city: City;
  distance: number;
  fare: number;
  road: string;
};

export const ROUTES: BusRoute[] = [
  { id: "dh-01", from: "Gulistan", to: "Uttara", city: "Dhaka", distance: 18, fare: 45, road: "Airport Road" },
  { id: "dh-02", from: "Motijheel", to: "Mirpur 10", city: "Dhaka", distance: 13, fare: 35, road: "Mirpur Road" },
  { id: "dh-03", from: "Sadarghat", to: "Gabtoli", city: "Dhaka", distance: 16, fare: 40, road: "Buriganga Link" },
  { id: "dh-04", from: "Jatrabari", to: "Mohakhali", city: "Dhaka", distance: 15, fare: 40, road: "Inner Ring Road" },
  { id: "dh-05", from: "Farmgate", to: "Purbachal", city: "Dhaka", distance: 21, fare: 55, road: "300 Feet Road" },
  { id: "ct-01", from: "New Market", to: "Patenga", city: "Chattogram", distance: 17, fare: 45, road: "Airport Road" },
  { id: "ct-02", from: "GEC Circle", to: "Fouzdarhat", city: "Chattogram", distance: 14, fare: 35, road: "Dhaka Trunk Road" },
  { id: "ct-03", from: "Bahaddarhat", to: "Agrabad", city: "Chattogram", distance: 12, fare: 30, road: "Port Connecting Road" },
  { id: "rj-01", from: "Shaheb Bazar", to: "Kazla", city: "Rajshahi", distance: 9, fare: 20, road: "N6 Highway" },
  { id: "rj-02", from: "Railgate", to: "Nawdapara", city: "Rajshahi", distance: 11, fare: 25, road: "City Bypass" },
  { id: "rg-01", from: "Jahaj Company", to: "Modern Mor", city: "Rangpur", distance: 8, fare: 20, road: "Rangpur City Road" },
  { id: "rg-02", from: "Pairaband", to: "Terminal", city: "Rangpur", distance: 19, fare: 45, road: "Rangpur-Dhaka Highway" },
  { id: "kh-01", from: "Shibbari", to: "Rupsha Bridge", city: "Khulna", distance: 10, fare: 25, road: "Khan Jahan Ali Road" },
  { id: "kh-02", from: "Daulatpur", to: "Sonadanga", city: "Khulna", distance: 12, fare: 30, road: "Jessore Road" },
  { id: "sy-01", from: "Zindabazar", to: "Airport", city: "Sylhet", distance: 9, fare: 25, road: "Airport Road" },
  { id: "sy-02", from: "Ambarkhana", to: "Shahjalal University", city: "Sylhet", distance: 7, fare: 20, road: "Sylhet-Tamabil Road" },
  { id: "ba-01", from: "Nathullabad", to: "Rupatali", city: "Barishal", distance: 6, fare: 15, road: "Sadar Road" },
  { id: "cu-01", from: "Kandirpar", to: "Kotbari", city: "Cumilla", distance: 8, fare: 20, road: "Dhaka-Chattogram Highway" },
  { id: "my-01", from: "Town Hall", to: "Maskanda", city: "Mymensingh", distance: 5, fare: 15, road: "Mymensingh Bypass" },
  { id: "my-02", from: "Ganginarpar", to: "Agriculture University", city: "Mymensingh", distance: 7, fare: 20, road: "BAU Road" },
  { id: "fn-01", from: "Feni Town", to: "Mohipal", city: "Feni", distance: 6, fare: 15, road: "Feni Bypass" },
  { id: "fn-02", from: "Feni", to: "Chattogram", city: "Feni", distance: 90, fare: 75, road: "Dhaka-Chattogram Highway (N1)" },
  { id: "fn-03", from: "Feni", to: "Daganbhuiyan", city: "Feni", distance: 14, fare: 30, road: "Feni-Daganbhuiyan Road" },
];