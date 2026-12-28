import React from "react";
import type { Network, Pattern } from "./lib/network";
import { placeName } from "./lib/network";
import { dayFromKey, dayOf, weekday } from "./lib/time";
import { usePersisted } from "./storage/persisted";

export type Lang = "sq" | "en";

const EN = {
  tabNow: "Now",
  tabPlan: "Trip",
  tabMap: "Map",
  tabLines: "Lines",
  whereTo: "Where to?",
  settings: "Settings",
  back: "Back",
  clear: "Clear",
  nearby: "Near you",
  saved: "Saved",
  centre: "In the centre",
  locationTitle: "See the buses around you",
  locationBody: "Your location stays on this phone.",
  locationAllow: "Use my location",
  locationDenied: "Location is off for this app. You can turn it on in your phone's settings.",
  openSettings: "Open settings",
  locationFar: "You are outside Tirana, so these are stops in the centre.",
  locationFailed: "Your location could not be found. Try again outdoors.",
  tryAgain: "Try again",
  now: "now",
  min: "min",
  hour: "h",
  walk: (m: number) => `${m} min walk`,
  towards: (s: string) => `towards ${s}`,
  tomorrow: "tomorrow",
  noDepartures: "No more buses today",
  noDeparturesHere: "Buses end here. Board at the stop across the street.",
  scheduled: "Times come from the city timetable, not from live tracking.",
  lines: "Lines",
  searchLines: "Line number or place",
  noLines: "No line matches your search",
  every: (m: number) => `every ${m} min`,
  firstBus: "First",
  lastBus: "Last",
  rideTime: "Full ride",
  frequency: "Frequency",
  clockwise: "clockwise",
  anticlockwise: "anticlockwise",
  stops: "Stops",
  notRunning: "Not running today",
  busesNow: (n: number) => (n === 1 ? "1 bus on the road now" : `${n} buses on the road now`),
  noBusesNow: "No buses on the road right now",
  save: "Save",
  unsave: "Remove from saved",
  nextBuses: "Next buses",
  timetable: "Timetable",
  today: "Today",
  sameName: "Also here",
  goHere: "Go here",
  fromHere: "From here",
  walkThere: "Walk there",
  from: "From",
  to: "To",
  swap: "Swap start and destination",
  myLocation: "My location",
  pointOnMap: "Point on the map",
  pickStart: "Choose a start",
  pickEnd: "Choose a destination",
  searchPlaces: "Search for a stop",
  recent: "Recent",
  popular: "Main stops",
  noPlaces: "No stop matches your search",
  noPlacesHint: "Try part of the name, or press and hold a place on the map.",
  leaveNow: "Leave now",
  leaveAt: "Leave at",
  earlier: "Earlier",
  later: "Later",
  planEmpty: "Choose where you are going",
  planEmptyBody: "You will see which bus to take, where to change and when to leave.",
  noTrips: "No bus trip found",
  noTripsBody: "Try another time, or a stop closer to the centre.",
  samePlace: "The start and the destination are the same place.",
  leaveIn: (s: string) => `Leave in ${s}`,
  leaveNowShort: "Leave now",
  leaveAtTime: (s: string) => `Leave at ${s}`,
  changes: (n: number) => (n === 0 ? "direct" : n === 1 ? "1 change" : `${n} changes`),
  walkAll: (m: number) => `Or walk, about ${m} min`,
  changeWalk: (m: number, s: string) => `Walk ${m} min to ${s}`,
  board: "Get on at",
  alight: "Get off at",
  arrive: "Arrive",
  rideStops: (n: number) => (n === 1 ? "1 stop" : `${n} stops`),
  trip: "Your trip",
  allLines: "All lines",
  mapHint: "Press and hold the map to plan a trip to that point",
  mapOffline: "The map background needs internet. Lines and stops still work.",
  recentre: "Show my location",
  showAll: "Show the whole city",
  language: "Language",
  appearance: "Appearance",
  system: "Auto",
  light: "Light",
  dark: "Dark",
  data: "Timetable",
  dataValid: (s: string) => `Valid until ${s}`,
  dataUpdated: (s: string) => `Published ${s}`,
  checkNow: "Check for updates",
  upToDate: "You have the latest timetable",
  updated: "The timetable was updated",
  offline: "No connection. The saved timetable still works.",
  expired: "This timetable has expired. Connect to the internet to update it.",
  about: "About",
  sources: "Data sources",
  sourcePortal: "Public transport portal",
  sourceMunicipality: "Municipality of Tirana, urban lines",
  sourceGtfs: "City timetable data (GTFS)",
  privacy: "Privacy policy",
  adChoices: "Ad choices",
  attribution:
    "Timetable by the Municipality of Tirana, Directorate of Transportation and Road Traffic (CC BY-SA 4.0). Map by OpenFreeMap, © OpenMapTiles, data from OpenStreetMap.",
  disclaimer:
    "This is an independent app. It is not affiliated with or endorsed by the Municipality of Tirana or any government body.",
  version: "Version",
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
};

type Strings = typeof EN;

const SQ: Strings = {
  tabNow: "Tani",
  tabPlan: "Udhëtimi",
  tabMap: "Harta",
  tabLines: "Linjat",
  whereTo: "Ku do të shkosh?",
  settings: "Cilësimet",
  back: "Kthehu",
  clear: "Pastro",
  nearby: "Pranë teje",
  saved: "Të ruajturat",
  centre: "Në qendër",
  locationTitle: "Shiko autobusët rreth teje",
  locationBody: "Vendndodhja jote mbetet në këtë telefon.",
  locationAllow: "Përdor vendndodhjen",
  locationDenied: "Vendndodhja është e çaktivizuar për këtë aplikacion. Mund ta aktivizosh te cilësimet e telefonit.",
  openSettings: "Hap cilësimet",
  locationFar: "Je jashtë Tiranës, prandaj këto janë stacione në qendër.",
  locationFailed: "Vendndodhja nuk u gjet. Provo sërish jashtë.",
  tryAgain: "Provo sërish",
  now: "tani",
  min: "min",
  hour: "orë",
  walk: (m) => `${m} min në këmbë`,
  towards: (s) => `drejt ${s}`,
  tomorrow: "nesër",
  noDepartures: "S’ka më autobusë sot",
  noDeparturesHere: "Autobusët mbarojnë këtu. Hip te stacioni përballë.",
  scheduled: "Oraret vijnë nga bashkia, jo nga ndjekja e drejtpërdrejtë e autobusëve.",
  lines: "Linjat",
  searchLines: "Numri i linjës ose vendi",
  noLines: "Asnjë linjë nuk përputhet me kërkimin",
  every: (m) => `çdo ${m} min`,
  firstBus: "I pari",
  lastBus: "I fundit",
  rideTime: "Gjithë rruga",
  frequency: "Shpeshtësia",
  clockwise: "orar",
  anticlockwise: "antiorar",
  stops: "Stacionet",
  notRunning: "Nuk qarkullon sot",
  busesNow: (n) => (n === 1 ? "1 autobus në rrugë tani" : `${n} autobusë në rrugë tani`),
  noBusesNow: "Asnjë autobus në rrugë tani",
  save: "Ruaj",
  unsave: "Hiqe nga të ruajturat",
  nextBuses: "Autobusët e radhës",
  timetable: "Orari",
  today: "Sot",
  sameName: "Edhe këtu",
  goHere: "Shko këtu",
  fromHere: "Nis nga këtu",
  walkThere: "Shko në këmbë",
  from: "Nga",
  to: "Për",
  swap: "Ndërro nisjen me mbërritjen",
  myLocation: "Vendndodhja ime",
  pointOnMap: "Pikë në hartë",
  pickStart: "Zgjidh nisjen",
  pickEnd: "Zgjidh ku do të shkosh",
  searchPlaces: "Kërko një stacion",
  recent: "Së fundi",
  popular: "Stacionet kryesore",
  noPlaces: "Asnjë stacion nuk përputhet me kërkimin",
  noPlacesHint: "Provo një pjesë të emrit, ose mbaj shtypur një vend në hartë.",
  leaveNow: "Nisu tani",
  leaveAt: "Nisu në",
  earlier: "Më herët",
  later: "Më vonë",
  planEmpty: "Zgjidh ku do të shkosh",
  planEmptyBody: "Do të shohësh cilin autobus të marrësh, ku të ndërrosh dhe kur të nisesh.",
  noTrips: "Nuk u gjet udhëtim me autobus",
  noTripsBody: "Provo një orë tjetër ose një stacion më afër qendrës.",
  samePlace: "Nisja dhe mbërritja janë i njëjti vend.",
  leaveIn: (s) => `Nisu pas ${s}`,
  leaveNowShort: "Nisu tani",
  leaveAtTime: (s) => `Nisu në ${s}`,
  changes: (n) => (n === 0 ? "direkt" : n === 1 ? "1 ndërrim" : `${n} ndërrime`),
  walkAll: (m) => `Ose në këmbë, rreth ${m} min`,
  changeWalk: (m, s) => `Ec ${m} min deri te ${s}`,
  board: "Hip te",
  alight: "Zbrit te",
  arrive: "Mbërrin",
  rideStops: (n) => (n === 1 ? "1 stacion" : `${n} stacione`),
  trip: "Udhëtimi yt",
  allLines: "Të gjitha",
  mapHint: "Mbaj shtypur hartën për të planifikuar një udhëtim deri atje",
  mapOffline: "Sfondi i hartës kërkon internet. Linjat dhe stacionet punojnë gjithsesi.",
  recentre: "Trego vendndodhjen time",
  showAll: "Trego gjithë qytetin",
  language: "Gjuha",
  appearance: "Pamja",
  system: "Auto",
  light: "E çelët",
  dark: "E errët",
  data: "Orari",
  dataValid: (s) => `I vlefshëm deri më ${s}`,
  dataUpdated: (s) => `Publikuar më ${s}`,
  checkNow: "Kontrollo për përditësime",
  upToDate: "Ke orarin më të fundit",
  updated: "Orari u përditësua",
  offline: "S’ka lidhje. Orari i ruajtur punon gjithsesi.",
  expired: "Ky orar ka skaduar. Lidhu me internetin për ta përditësuar.",
  about: "Rreth aplikacionit",
  sources: "Burimet e të dhënave",
  sourcePortal: "Portali i transportit publik",
  sourceMunicipality: "Bashkia e Tiranës, linjat urbane",
  sourceGtfs: "Të dhënat e orarit (GTFS)",
  privacy: "Politika e privatësisë",
  adChoices: "Zgjedhjet për reklamat",
  attribution:
    "Orari nga Bashkia e Tiranës, Drejtoria e Transportit dhe Trafikut Rrugor (CC BY-SA 4.0). Harta nga OpenFreeMap, © OpenMapTiles, të dhëna nga OpenStreetMap.",
  disclaimer:
    "Ky është një aplikacion i pavarur. Nuk është i lidhur me Bashkinë e Tiranës apo ndonjë institucion shtetëror dhe nuk është miratuar prej tyre.",
  version: "Versioni",
  weekdays: ["Hën", "Mar", "Mër", "Enj", "Pre", "Sht", "Die"]
};

function deviceLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith("sq") ? "sq" : "en";
  } catch {
    return "en";
  }
}

type LangValue = { lang: Lang; t: Strings; setLang: (l: Lang) => void };
const LangContext = React.createContext<LangValue | null>(null);
const isLang = (x: unknown): x is Lang => x === "sq" || x === "en";

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = usePersisted<Lang>("prefs:lang:v1", deviceLang(), isLang);
  const value = React.useMemo(() => ({ lang, t: lang === "sq" ? SQ : EN, setLang }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const value = React.useContext(LangContext);
  if (!value) throw new Error("useLang needs a LangProvider");
  return value;
}

/** Loop lines end where they start, so their headsign says nothing; name the way round instead. */
export function directionLabel(net: Network, p: Pattern, t: Strings) {
  if (!p.loop) return placeName(p.headsign);
  const long = net.lines[p.line].long;
  const base = long.replace(/\s+(Orar|Antiorar)$/i, "");
  return `${base}, ${/antiorar$/i.test(long) ? t.anticlockwise : t.clockwise}`;
}

export function lineTitle(long: string, t: Strings) {
  return long
    .replace(/\s+Antiorar$/i, `, ${t.anticlockwise}`)
    .replace(/\s+Orar$/i, `, ${t.clockwise}`)
    .replace(" - ", " – ");
}

export function duration(seconds: number, t: Strings) {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} ${t.min}`;
  return m % 60 ? `${Math.floor(m / 60)} ${t.hour} ${m % 60} ${t.min}` : `${m / 60} ${t.hour}`;
}

export function dayLabel(day: number, now: number, t: Strings) {
  if (day === dayOf(now)) return t.today;
  return t.weekdays[weekday(day)];
}

export function dateLabel(key: string) {
  const d = new Date(dayFromKey(key) * 86400000);
  return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.${d.getUTCFullYear()}`;
}
