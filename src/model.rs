//! Schedule data model (same JSON shape as the original's schedule files) and the
//! scheduling rules written down in MECHANICS.md.

use chrono::{Datelike, Duration, NaiveDate};
use serde::{Deserialize, Deserializer, Serialize};
use std::collections::{BTreeMap, HashMap};

pub fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

// ---------- tolerant number / string fields ----------

fn de_i64<'de, D: Deserializer<'de>>(d: D) -> Result<i64, D::Error> {
    let v = serde_json::Value::deserialize(d)?;
    Ok(match v {
        serde_json::Value::Number(n) => n.as_f64().unwrap_or(0.0) as i64,
        serde_json::Value::String(s) => s.trim().parse::<f64>().unwrap_or(0.0) as i64,
        serde_json::Value::Bool(b) => b as i64,
        _ => 0,
    })
}

fn de_string<'de, D: Deserializer<'de>>(d: D) -> Result<String, D::Error> {
    let v = serde_json::Value::deserialize(d)?;
    Ok(match v {
        serde_json::Value::String(s) => s,
        serde_json::Value::Number(n) => n.to_string(),
        serde_json::Value::Bool(b) => b.to_string(),
        _ => String::new(),
    })
}

fn de_opt_i64<'de, D: Deserializer<'de>>(d: D) -> Result<Option<i64>, D::Error> {
    let v = serde_json::Value::deserialize(d)?;
    Ok(match v {
        serde_json::Value::Number(n) => n.as_i64(),
        serde_json::Value::String(s) => s.parse().ok(),
        _ => None,
    })
}

fn de_bool<'de, D: Deserializer<'de>>(d: D) -> Result<bool, D::Error> {
    let v = serde_json::Value::deserialize(d)?;
    Ok(match v {
        serde_json::Value::Bool(b) => b,
        serde_json::Value::Number(n) => n.as_i64().unwrap_or(0) != 0,
        serde_json::Value::String(s) => s == "true",
        _ => false,
    })
}

fn de_u32<'de, D: Deserializer<'de>>(d: D) -> Result<u32, D::Error> {
    de_i64(d).map(|v| v.max(0) as u32)
}

// ---------- model ----------

pub fn schema_version() -> u32 { 1 }

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ImportReport {
    pub source_id: String,
    pub source_name: String,
    pub summary: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Schedule {
    #[serde(rename = "schemaVersion", default = "schema_version")]
    pub schema_version: u32,
    #[serde(rename = "importReport", skip_serializing_if = "Option::is_none")]
    pub import_report: Option<ImportReport>,
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(rename = "type", deserialize_with = "de_string")]
    pub kind: String,
    #[serde(deserialize_with = "de_string")]
    pub name: String,
    pub contents: Contents,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Contents {
    /// Per-use breakdown, continuity evidence and desktop revision history.
    #[serde(default,skip_serializing_if = "Option::is_none")]
    pub production: Option<serde_json::Value>,
    pub breakdown: BTreeMap<String, Breakdown>,
    pub category: BTreeMap<String, Category>,
    pub element: BTreeMap<String, Element>,
    pub stripboard: BTreeMap<String, Stripboard>,
    pub rules: BTreeMap<String, Rule>,
    pub redflag: BTreeMap<String, RedFlag>,
    /// Production details for the call sheet (HongFilms).
    pub meta: ProductionMeta,
    /// Camera takes exchanged with DaVinci Resolve (DIT CSV).
    pub takes: Vec<Take>,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct ProductionMeta {
    pub company: String,
    pub prod_number: String,
    pub script_draft: String,
    pub breakdown_by: String,
    pub producer: String,
    pub director: String,
    pub dop: String,
    pub first_ad: String,
    pub second_ad: String,
    pub script_supervisor: String,
    pub art_director: String,
    pub sound: String,
    pub hospital: String,
    pub basecamp: String,
    pub weather: String,
    /// "HH:MM"
    pub crew_call: String,
    pub note: String,
    pub production_office: String,
    pub crew_parking: String,
    pub hospital_address: String,
    /// emergency numbers, e.g. "112 · Ambulans 118"
    pub emergency: String,
    /// walkie-talkie channels, e.g. "Ch 1 Produksi · Ch 2 Kamera"
    pub walkie: String,
    pub catering: String,
    pub contacts: Vec<Contact>,
    /// per shoot day ("1", "2", ...): weather and a note for that day's call sheet
    pub days: BTreeMap<String, DayMeta>,
}

/// A person on the call sheet's contact list.
#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Contact {
    pub role: String,
    pub name: String,
    pub phone: String,
    /// department for the call sheet crew list, e.g. "Kamera"
    pub dept: String,
    /// call time: empty = crew call, "HH:MM" = fixed, "-1:00" / "+0:30" = relative to the day's crew call
    pub call: String,
}

impl Contact {
    /// This person's call time on a day with the given crew call (minutes after midnight).
    pub fn call_at(&self, crew_call: i64) -> i64 {
        let t = self.call.trim();
        if let Some(rest) = t.strip_prefix('-') {
            crew_call - parse_hm(rest).unwrap_or(0)
        } else if let Some(rest) = t.strip_prefix('+') {
            crew_call + parse_hm(rest).unwrap_or(0)
        } else {
            parse_hm(t).unwrap_or(crew_call)
        }
    }
}

/// Weather and notes for one shoot day.
#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct DayMeta {
    /// crew call for this day only ("HH:MM"); empty uses the production crew call
    pub crew_call: String,
    /// condition in words, e.g. "Cerah berawan", "Hujan ringan sore"
    pub weather: String,
    pub temp_high: String,
    pub temp_low: String,
    /// chance of rain, e.g. "70%"
    pub rain: String,
    pub wind: String,
    pub sunrise: String,
    pub sunset: String,
    pub note: String,
}

/// Sky condition read from the weather text, for the call sheet icon.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Sky {
    Clear,
    PartlyCloudy,
    Cloudy,
    LightRain,
    Rain,
    Storm,
    Fog,
}

/// Reads the sky condition from Indonesian or English weather words.
pub fn classify_sky(text: &str) -> Sky {
    let t = text.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| t.contains(w));
    if has(&["petir", "badai", "storm", "thunder"]) {
        Sky::Storm
    } else if has(&["hujan lebat", "hujan deras", "heavy rain"]) {
        Sky::Rain
    } else if has(&["hujan", "gerimis", "rain", "drizzle", "shower"]) {
        Sky::LightRain
    } else if has(&["kabut", "fog", "mist", "berasap", "haze"]) {
        Sky::Fog
    } else if has(&["cerah berawan", "berawan sebagian", "partly", "cerah-berawan"]) {
        Sky::PartlyCloudy
    } else if has(&["berawan", "mendung", "cloud", "overcast"]) {
        Sky::Cloudy
    } else {
        Sky::Clear
    }
}

/// First number followed by a degree sign, e.g. "Hujan 24°C" gives 24.
pub fn first_temp(text: &str) -> Option<i64> {
    let i = text.find('°')?;
    let digits: String = text[..i].chars().rev().take_while(|c| c.is_ascii_digit() || *c == '-').collect::<Vec<_>>().into_iter().rev().collect();
    digits.parse().ok()
}

/// Time after a word such as "Sunset" in free text, e.g. "Sunset 17:51 WIB" gives "17:51".
fn time_after(text: &str, word: &str) -> Option<String> {
    let lower = text.to_lowercase();
    let i = lower.find(&word.to_lowercase())? + word.len();
    let rest: String = text[i..].trim_start().chars().take_while(|c| c.is_ascii_digit() || *c == ':' || *c == '.').collect();
    (rest.len() >= 4).then_some(rest)
}

impl ProductionMeta {
    /// Weather and note for a shoot day, filling blanks from the production-wide weather text.
    pub fn day(&self, shoot_day: i64) -> DayMeta {
        let mut d = self.days.get(&shoot_day.to_string()).cloned().unwrap_or_default();
        if d.weather.is_empty() {
            d.weather = self.weather.split('·').next().unwrap_or("").trim().to_string();
        }
        if d.temp_high.is_empty() {
            if let Some(t) = first_temp(&self.weather) {
                d.temp_high = t.to_string();
            }
        }
        if d.sunrise.is_empty() {
            d.sunrise = time_after(&self.weather, "sunrise").unwrap_or_default();
        }
        if d.sunset.is_empty() {
            d.sunset = time_after(&self.weather, "sunset").unwrap_or_default();
        }
        d
    }
}

/// "HH:MM" or "HH.MM" as minutes after midnight.
pub fn parse_hm(text: &str) -> Option<i64> {
    let mut it = text.trim().split([':', '.']);
    let h = it.next()?.trim().parse::<i64>().ok()?;
    let m = match it.next() { Some(m) => m.trim().parse::<i64>().ok()?, None => 0 };
    if it.next().is_some() || !(0..48).contains(&h) || !(0..60).contains(&m) { return None; }
    Some(h * 60 + m)
}

impl ProductionMeta {
    pub fn crew_call_minutes(&self) -> i64 {
        parse_hm(&self.crew_call).unwrap_or(6 * 60)
    }
}

/// One camera take, with the columns of a DaVinci Resolve media pool CSV.
#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Take {
    pub camera: String,
    pub lens: String,
    pub reel: String,
    pub file_name: String,
    pub episode: String,
    pub slate: String,
    pub scene: String,
    pub shot: String,
    pub take: String,
    pub shot_type: String,
    /// YES / NG / CHOOSE
    pub good: String,
    pub description: String,
    pub comments: String,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Breakdown {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub name: String,
    pub sheets: Vec<Sheet>,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Sheet {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub scenes: String,
    #[serde(rename = "intExt", deserialize_with = "de_string")]
    pub int_ext: String,
    #[serde(rename = "dayNight", deserialize_with = "de_string")]
    pub day_night: String,
    #[serde(deserialize_with = "de_string")]
    pub set: String,
    #[serde(deserialize_with = "de_string")]
    pub unit: String,
    #[serde(deserialize_with = "de_string")]
    pub location: String,
    #[serde(deserialize_with = "de_string")]
    pub sequence: String,
    #[serde(rename = "scriptDay", deserialize_with = "de_string")]
    pub script_day: String,
    #[serde(deserialize_with = "de_string")]
    pub synopsis: String,
    /// Page length in eighths of a page (the original's field name is spelled "eigths").
    #[serde(rename = "eigths", deserialize_with = "de_i64")]
    pub eighths: i64,
    #[serde(rename = "scriptPages", deserialize_with = "de_string")]
    pub script_pages: String,
    #[serde(rename = "estHours", deserialize_with = "de_i64")]
    pub est_hours: i64,
    #[serde(rename = "estMinutes", deserialize_with = "de_i64")]
    pub est_minutes: i64,
    #[serde(rename = "screenTimeMins", deserialize_with = "de_i64")]
    pub screen_mins: i64,
    #[serde(rename = "screenTimeSecs", deserialize_with = "de_i64")]
    pub screen_secs: i64,
    pub elements: BTreeMap<String, bool>,
    #[serde(deserialize_with = "de_string")]
    pub comments: String,
}

impl Sheet {
    pub fn est_minutes_total(&self) -> i64 {
        self.est_hours * 60 + self.est_minutes
    }
    pub fn screen_secs_total(&self) -> i64 {
        self.screen_mins * 60 + self.screen_secs
    }
}

#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Category {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub name: String,
    #[serde(deserialize_with = "de_string")]
    pub color: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(rename = "sortOrder", deserialize_with = "de_i64")]
    pub sort_order: i64,
    #[serde(deserialize_with = "de_bool")]
    pub hidden: bool,
    #[serde(deserialize_with = "de_bool")]
    pub exclude: bool,
    #[serde(rename = "allowHoldDays", deserialize_with = "de_bool")]
    pub allow_hold_days: bool,
    #[serde(rename = "allowDrop", deserialize_with = "de_bool")]
    pub allow_drop: bool,
    #[serde(rename = "minDropDays", deserialize_with = "de_i64")]
    pub min_drop_days: i64,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Element {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub name: String,
    #[serde(deserialize_with = "de_string")]
    pub category_id: String,
    #[serde(rename = "boardId", deserialize_with = "de_string")]
    pub board_id: String,
    #[serde(rename = "sortOrder", deserialize_with = "de_i64")]
    pub sort_order: i64,
    #[serde(rename = "allowHoldDays", deserialize_with = "de_bool")]
    pub allow_hold_days: bool,
    #[serde(rename = "allowDrop", deserialize_with = "de_bool")]
    pub allow_drop: bool,
    #[serde(rename = "minDropDays", deserialize_with = "de_i64")]
    pub min_drop_days: i64,
    #[serde(deserialize_with = "de_bool")]
    pub exclude: bool,
    pub properties: BTreeMap<String, serde_json::Value>,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Stripboard {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub name: String,
    #[serde(deserialize_with = "de_string")]
    pub description: String,
    pub segments: Vec<Segment>,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Segment {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub name: String,
    #[serde(rename = "type", deserialize_with = "de_string")]
    pub kind: String,
    pub strips: Vec<Strip>,
    pub calendar: Calendar,
    #[serde(rename = "laneId", skip_serializing_if = "Option::is_none")]
    pub lane_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    // The web scheduler owns the per-lane copy of production settings and archives.
    #[serde(rename = "crewState", skip_serializing_if = "Option::is_none")]
    pub crew_state: Option<serde_json::Map<String, serde_json::Value>>,
}

impl Segment {
    pub fn is_boneyard(&self) -> bool {
        self.kind == "boneyard"
    }
}

#[derive(Serialize, Deserialize, Clone, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Strip {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(rename = "type", deserialize_with = "de_string")]
    pub kind: String,
    #[serde(skip_serializing_if = "String::is_empty", deserialize_with = "de_string")]
    pub sheet: String,
    #[serde(skip_serializing_if = "String::is_empty", deserialize_with = "de_string")]
    pub text: String,
    #[serde(rename = "bannerKind", skip_serializing_if = "Option::is_none")]
    pub banner_kind: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration: Option<u16>,
    #[serde(rename = "estHours", skip_serializing_if = "is_zero", deserialize_with = "de_i64")]
    pub est_hours: i64,
    #[serde(rename = "estMinutes", skip_serializing_if = "is_zero", deserialize_with = "de_i64")]
    pub est_minutes: i64,
    #[serde(skip_serializing_if = "Option::is_none", deserialize_with = "de_opt_string")]
    pub date: Option<String>,
    #[serde(rename = "shootDay", skip_serializing_if = "Option::is_none", deserialize_with = "de_opt_i64")]
    pub shoot_day: Option<i64>,
}

fn is_zero(v: &i64) -> bool {
    *v == 0
}

fn de_opt_string<'de, D: Deserializer<'de>>(d: D) -> Result<Option<String>, D::Error> {
    let v = serde_json::Value::deserialize(d)?;
    Ok(match v {
        serde_json::Value::String(s) => Some(s),
        serde_json::Value::Number(n) => Some(n.to_string()),
        _ => None,
    })
}

impl Strip {
    pub fn breakdown(sheet: &str) -> Self {
        Strip { id: new_id(), kind: "breakdown".into(), sheet: sheet.into(), ..Default::default() }
    }
    pub fn day() -> Self {
        Strip { id: new_id(), kind: "day".into(), ..Default::default() }
    }
    pub fn banner(text: &str) -> Self {
        Strip { id: new_id(), kind: "banner".into(), text: text.into(), ..Default::default() }
    }
    pub fn is_day(&self) -> bool {
        self.kind == "day"
    }
    pub fn is_breakdown(&self) -> bool {
        self.kind == "breakdown"
    }
    pub fn is_banner(&self) -> bool {
        self.kind == "banner" || self.kind == "unitBanner"
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Calendar {
    #[serde(rename = "prodStart", deserialize_with = "de_string")]
    pub prod_start: String,
    #[serde(rename = "daysOff", deserialize_with = "de_u32")]
    pub days_off: u32,
    #[serde(rename = "specialDays")]
    pub special_days: BTreeMap<String, String>,
    pub events: Vec<Event>,
}

impl Default for Calendar {
    fn default() -> Self {
        Calendar {
            prod_start: fmt_ymd(chrono::Local::now().date_naive()),
            days_off: DEFAULT_DAYS_OFF,
            special_days: BTreeMap::new(),
            events: Vec::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Event {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(rename = "startDate", deserialize_with = "de_string")]
    pub start_date: String,
    #[serde(rename = "endDate", deserialize_with = "de_string")]
    pub end_date: String,
    #[serde(deserialize_with = "de_string")]
    pub note: String,
    #[serde(rename = "type", deserialize_with = "de_string")]
    pub kind: String,
    #[serde(rename = "eventName", deserialize_with = "de_string")]
    pub event_name: String,
    #[serde(deserialize_with = "de_string")]
    pub color: String,
    pub elements: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub divisions: Option<Vec<String>>,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Rule {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(rename = "intExt", deserialize_with = "de_string")]
    pub int_ext: String,
    #[serde(rename = "dayNight", deserialize_with = "de_string")]
    pub day_night: String,
    #[serde(deserialize_with = "de_string")]
    pub color: String,
    #[serde(rename = "backgroundColor", deserialize_with = "de_string")]
    pub background_color: String,
}

#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct RedFlag {
    #[serde(deserialize_with = "de_string")]
    pub id: String,
    #[serde(deserialize_with = "de_string")]
    pub note: String,
    #[serde(rename = "startDate", deserialize_with = "de_string")]
    pub start_date: String,
    #[serde(rename = "endDate", deserialize_with = "de_string")]
    pub end_date: String,
    #[serde(rename = "elementId", deserialize_with = "de_string")]
    pub element_id: String,
    #[serde(rename = "flagType", deserialize_with = "de_string")]
    pub flag_type: String,
    #[serde(deserialize_with = "de_string")]
    pub color: String,
}

// ---------- constants from the original ----------

/// Days-off weekday bitmask default (Sat + Sun).
pub const DEFAULT_DAYS_OFF: u32 = 96;
/// Text / background colour keys used when no strip rule matches (ko / Eo, line 20150).
pub const DEFAULT_TEXT_KEY: &str = "color13";
pub const DEFAULT_BG_KEY: &str = "color16";

/// Strip palette color0..color78 (HongFilms colours; keys stay stable for saved files).
pub const PALETTE: [&str; 79] = [
    "#000000", "#F6D3D6", "#F3C27E", "#3557C8", "#007CC1", "#F7EE9A", "#EBB66D", "#6A7FD8", "#E7A3A8",
    "#EDB8BC", "#FFF6C4", "#EEC48A", "#5A8A3A", "#1A1B22", "#FFFFFF", "#F5A54A", "#D7D7D7", "#0033F0",
    "#555555", "#8E8E8E", "#AAAAAA", "#EBEBEB", "#FA003F", "#FA9900", "#FFFF66", "#70CB00", "#61FAFE",
    "#0000FF", "#5C33AD", "#EA3EF9", "#F6CDC8", "#F9E2C9", "#FAEDAD", "#D8E6CF", "#B4E4F6", "#CCDDF0",
    "#D2CDE4", "#FF66C2", "#FA8181", "#F1C696", "#FBE195", "#B4CFA1", "#9EBBC2", "#9CBDE3", "#A89FCE",
    "#C89FB4", "#E55C4C", "#FF6600", "#FAD467", "#92B976", "#2AA9E4", "#8074B8", "#B17495", "#B62714",
    "#D78A3C", "#E9BB40", "#69A600", "#008B7D", "#437ABB", "#3747AC", "#924B6D", "#990000", "#A2591B",
    "#B18622", "#006600", "#204450", "#1D4A86", "#2B1F67", "#61213E", "#541209", "#6E4B3F", "#705616",
    "#2A4318", "#162D35", "#143157", "#1B1542", "#3E172A", "#3C3C3C", "#663301",
];

/// HongFilms colours offered for new categories.
pub const CATEGORY_COLORS: [&str; 23] = [
    "#D32F2F", "#3F7DD8", "#2E9E6B", "#E3A008", "#E8742A", "#8A63D2", "#2D9CDB", "#1E9C8A", "#C2185B", "#5C6BC0", "#B5473A", "#5FA052", "#7E8CE0", "#A0522D", "#B05FC6", "#D9629B", "#3B82C4", "#9C7A3C", "#5D8AA8", "#7A8290", "#9AA1AC", "#A6895A", "#B8A04A",
];

pub fn palette_hex(key: &str) -> &str {
    if key.starts_with('#') {
        return key;
    }
    key.strip_prefix("color")
        .and_then(|n| n.parse::<usize>().ok())
        .and_then(|i| PALETTE.get(i).copied())
        .unwrap_or("#D7D7D7")
}

pub fn parse_hex(hex: &str) -> [u8; 3] {
    let h = hex.trim_start_matches('#');
    if !h.is_ascii() { return [200, 200, 200]; }
    if h.len() >= 6 {
        let p = |i: usize| u8::from_str_radix(&h[i..i + 2], 16).unwrap_or(0);
        [p(0), p(2), p(4)]
    } else if h.len() == 3 {
        let p = |i: usize| u8::from_str_radix(&h[i..i + 1], 16).unwrap_or(0) * 17;
        [p(0), p(1), p(2)]
    } else {
        [200, 200, 200]
    }
}

// ---------- dates ----------

pub fn parse_ymd(s: &str) -> Option<NaiveDate> {
    let s = s.trim();
    if s.as_bytes().get(..8).is_some_and(|prefix| prefix.iter().all(u8::is_ascii_digit)) {
        NaiveDate::from_ymd_opt(s[0..4].parse().ok()?, s[4..6].parse().ok()?, s[6..8].parse().ok()?)
    } else {
        NaiveDate::parse_from_str(s, "%Y-%m-%d").ok()
    }
}

pub fn fmt_ymd(d: NaiveDate) -> String {
    d.format("%Y%m%d").to_string()
}

/// Weekday bit as the original's LA(): Mon=1, Tue=2, ... Sun=64.
pub fn weekday_bit(d: NaiveDate) -> u32 {
    1 << d.weekday().num_days_from_monday()
}

/// "offday", "holiday", "travel" or None (a work day). A special day of "workday" forces work.
pub fn day_status(cal: &Calendar, d: NaiveDate) -> Option<String> {
    let special = cal.special_days.get(&fmt_ymd(d));
    if special.map(|s| s.as_str()) == Some("workday") {
        return None;
    }
    if let Some(s) = special {
        return Some(s.clone());
    }
    if cal.days_off & weekday_bit(d) != 0 {
        Some("offday".into())
    } else {
        None
    }
}

/// Eighths as "W n/8" the way the original prints page counts.
pub fn fmt_eighths(e: i64) -> String {
    if e <= 0 {
        return "0".into();
    }
    let w = e / 8;
    let r = e % 8;
    match (w, r) {
        (0, r) => format!("{r}/8"),
        (w, 0) => format!("{w}"),
        (w, r) => format!("{w} {r}/8"),
    }
}

/// Day-break page total text:
/// whole pages left blank when 0, the eighths always shown ("2 0/8", " 3/8"), "0" when empty.
pub fn fmt_total_pages(e: i64) -> String {
    if e <= 0 {
        return "0".into();
    }
    let (w, r) = (e / 8, e % 8);
    match (w, r) {
        (_, 0) => w.to_string(),
        (0, _) => format!("{r}/8"),
        _ => format!("{w} {r}/8"),
    }
}

pub fn fmt_hm(mins: i64) -> String {
    format!("{:02}:{:02}", mins / 60, mins % 60)
}

// ---------- computed strip info ----------

#[derive(Clone, Debug, Default)]
pub struct StripInfo {
    pub date: Option<NaiveDate>,
    pub shoot_day: Option<i64>,
    /// For day breaks: totals of the day that ends here.
    pub day_eighths: i64,
    pub day_minutes: i64,
}

impl Schedule {
    pub fn breakdown(&self) -> Option<&Breakdown> {
        self.contents.breakdown.values().next()
    }
    pub fn breakdown_mut(&mut self) -> &mut Breakdown {
        if self.contents.breakdown.is_empty() {
            let id = new_id();
            self.contents.breakdown.insert(id.clone(), Breakdown { id, name: "Default".into(), sheets: vec![] });
        }
        self.contents.breakdown.values_mut().next().unwrap()
    }
    pub fn sheet_map(&self) -> HashMap<&str, &Sheet> {
        let mut m = HashMap::new();
        if let Some(b) = self.breakdown() {
            for s in &b.sheets {
                m.insert(s.id.as_str(), s);
            }
        }
        m
    }
    pub fn sheet(&self, id: &str) -> Option<&Sheet> {
        self.breakdown()?.sheets.iter().find(|s| s.id == id)
    }
    pub fn sheet_mut(&mut self, id: &str) -> Option<&mut Sheet> {
        self.breakdown_mut().sheets.iter_mut().find(|s| s.id == id)
    }
    pub fn elem_name(&self, id: &str) -> String {
        self.contents.element.get(id).map(|e| e.name.clone()).unwrap_or_default()
    }
    pub fn category_by_code(&self, code: &str) -> Option<&Category> {
        self.contents.category.values().find(|c| c.code.as_deref() == Some(code))
    }
    pub fn sorted_categories(&self) -> Vec<&Category> {
        let mut v: Vec<&Category> = self.contents.category.values().collect();
        v.sort_by(|a, b| a.sort_order.cmp(&b.sort_order).then(a.name.cmp(&b.name)));
        v
    }
    pub fn elements_of(&self, cat_id: &str) -> Vec<&Element> {
        let mut v: Vec<&Element> = self.contents.element.values().filter(|e| e.category_id == cat_id).collect();
        v.sort_by(|a, b| natural_key(&a.board_id).cmp(&natural_key(&b.board_id)).then(a.name.to_lowercase().cmp(&b.name.to_lowercase())));
        v
    }
    pub fn elements_of_code(&self, code: &str) -> Vec<&Element> {
        match self.category_by_code(code) {
            Some(c) => {
                let id = c.id.clone();
                let mut v = self.elements_of(&id);
                v.sort_by_key(|e| e.sort_order);
                v
            }
            None => vec![],
        }
    }

    /// Text colour and background (hex) for a sheet's strip, from the I/E + D/N rules.
    pub fn strip_colors(&self, sheet: &Sheet) -> (String, String) {
        for r in self.contents.rules.values() {
            if r.int_ext == sheet.int_ext && r.day_night == sheet.day_night {
                return (palette_hex(&r.color).to_string(), palette_hex(&r.background_color).to_string());
            }
        }
        (palette_hex(DEFAULT_TEXT_KEY).into(), palette_hex(DEFAULT_BG_KEY).into())
    }

    /// Cast IDs on a sheet, ordered by number.
    pub fn cast_ids(&self, sheet: &Sheet) -> String {
        let cast = self.category_by_code("castMember").map(|c| c.id.clone()).unwrap_or_default();
        let mut ids: Vec<String> = sheet
            .elements
            .keys()
            .filter_map(|id| self.contents.element.get(id))
            .filter(|e| e.category_id == cast)
            .map(|e| if e.board_id.is_empty() { e.name.chars().take(3).collect() } else { e.board_id.clone() })
            .collect();
        ids.sort_by_key(|s| natural_key(s));
        ids.join(", ")
    }

    /// Element ids a sheet uses: its linked elements plus set/location/etc. header fields.
    pub fn sheet_element_ids(sheet: &Sheet) -> Vec<String> {
        let mut v: Vec<String> = sheet.elements.iter().filter(|(_, on)| **on).map(|(k, _)| k.clone()).collect();
        for f in [&sheet.int_ext, &sheet.day_night, &sheet.set, &sheet.unit, &sheet.script_day, &sheet.sequence, &sheet.location] {
            if !f.is_empty() {
                v.push(f.clone());
            }
        }
        v
    }

    pub fn max_board_id(&self, cat_id: &str) -> i64 {
        self.contents
            .element
            .values()
            .filter(|e| e.category_id == cat_id)
            .filter_map(|e| e.board_id.parse::<i64>().ok())
            .max()
            .unwrap_or(0)
    }

    /// Finds an element by name in a category or creates it. Returns its id.
    pub fn ensure_element(&mut self, cat_id: &str, name: &str) -> String {
        let name = name.trim();
        if let Some(e) = self.contents.element.values().find(|e| e.category_id == cat_id && e.name.eq_ignore_ascii_case(name)) {
            return e.id.clone();
        }
        let is_cast = self.contents.category.get(cat_id).and_then(|c| c.code.as_deref()) == Some("castMember");
        let board_id = if is_cast { (self.max_board_id(cat_id) + 1).to_string() } else { String::new() };
        let sort = self.contents.element.values().filter(|e| e.category_id == cat_id).count() as i64 + 1;
        let id = new_id();
        self.contents.element.insert(
            id.clone(),
            Element {
                id: id.clone(),
                name: name.to_string(),
                category_id: cat_id.to_string(),
                board_id,
                sort_order: sort,
                min_drop_days: 1,
                ..Default::default()
            },
        );
        id
    }

    /// Adds a new sheet and puts its strip at the end of every board's first normal segment.
    pub fn add_sheet(&mut self, sheet: Sheet) -> String {
        let id = sheet.id.clone();
        self.breakdown_mut().sheets.push(sheet);
        for b in self.contents.stripboard.values_mut() {
            if let Some(seg) = b.segments.iter_mut().find(|s| !s.is_boneyard()) {
                seg.strips.push(Strip::breakdown(&id));
            }
        }
        id
    }

    pub fn delete_sheet(&mut self, id: &str) {
        self.breakdown_mut().sheets.retain(|s| s.id != id);
        for b in self.contents.stripboard.values_mut() {
            for seg in &mut b.segments {
                seg.strips.retain(|s| s.sheet != id);
            }
        }
    }

    pub fn delete_element(&mut self, id: &str) {
        self.contents.element.remove(id);
        for s in &mut self.breakdown_mut().sheets {
            s.elements.remove(id);
            for f in [&mut s.int_ext, &mut s.day_night, &mut s.set, &mut s.unit, &mut s.script_day, &mut s.sequence, &mut s.location] {
                if f == id {
                    f.clear();
                }
            }
        }
        for b in self.contents.stripboard.values_mut() {
            for seg in &mut b.segments {
                for ev in &mut seg.calendar.events {
                    ev.elements.retain(|e| e != id);
                }
            }
        }
        self.contents.redflag.retain(|_, f| f.element_id != id);
    }

    /// Makes sure each board has a normal segment and a boneyard, every sheet sits on each board,
    /// and every element's category exists.
    pub fn normalize(&mut self) {
        if self.kind.is_empty() {
            self.kind = "schedule".into();
        }
        if self.id.is_empty() {
            self.id = new_id();
        }
        for breakdown in self.contents.breakdown.values_mut() {
            for sheet in &mut breakdown.sheets {
                sheet.elements.retain(|_, enabled| *enabled);
            }
        }
        let sheet_ids: Vec<String> = self.breakdown().map(|b| b.sheets.iter().map(|s| s.id.clone()).collect()).unwrap_or_default();
        if self.contents.stripboard.is_empty() {
            let id = new_id();
            self.contents.stripboard.insert(id.clone(), Stripboard { id, name: "Default Stripboard".into(), ..Default::default() });
        }
        for b in self.contents.stripboard.values_mut() {
            if !b.segments.iter().any(|s| !s.is_boneyard()) {
                b.segments.insert(0, Segment { id: new_id(), name: "Utama".into(), kind: "normal".into(), ..Default::default() });
            }
            if !b.segments.iter().any(|s| s.is_boneyard()) {
                let cal = b.segments[0].calendar.clone();
                b.segments.push(Segment { id: new_id(), name: "Cadangan".into(), kind: "boneyard".into(), calendar: cal, ..Default::default() });
            }
            for seg in &mut b.segments {
                for s in &mut seg.strips {
                    if s.id.is_empty() {
                        s.id = new_id();
                    }
                }
            }
            let on_board: std::collections::HashSet<String> =
                b.segments.iter().flat_map(|s| s.strips.iter().filter(|x| x.is_breakdown()).map(|x| x.sheet.clone())).collect();
            let missing: Vec<String> = sheet_ids.iter().filter(|id| !on_board.contains(*id)).cloned().collect();
            if let Some(seg) = b.segments.iter_mut().find(|s| s.is_boneyard()) {
                for id in missing {
                    seg.strips.push(Strip::breakdown(&id));
                }
            }
        }
    }
}

/// Sort key that orders "2" before "10" and "12A" after "12".
pub fn natural_key(s: &str) -> (i64, String) {
    let digits: String = s.trim().chars().take_while(|c| c.is_ascii_digit()).collect();
    let n = digits.parse::<i64>().unwrap_or(i64::MAX);
    (n, s.trim().to_lowercase())
}

/// Assigns dates and shoot-day numbers to a segment's strips (the original's RA()).
pub fn compute_segment(seg: &Segment, sheets: &HashMap<&str, &Sheet>) -> Vec<StripInfo> {
    let mut out = vec![StripInfo::default(); seg.strips.len()];
    let boneyard = seg.is_boneyard();
    let last_day = seg.strips.iter().rposition(|s| s.is_day());
    let mut unscheduled = last_day.is_none();
    let mut date = parse_ymd(&seg.calendar.prod_start);
    if let Some(d) = date.as_mut() {
        let mut guard = 0;
        while day_status(&seg.calendar, *d).is_some() && guard < 3660 {
            *d += Duration::days(1);
            guard += 1;
        }
    }
    let mut day_no: i64 = 1;
    let mut minutes = 0;
    let mut eighths = 0;
    for (i, strip) in seg.strips.iter().enumerate() {
        if !unscheduled {
            out[i].date = if boneyard { None } else { date };
            out[i].shoot_day = Some(day_no);
        }
        if strip.is_day() {
            unscheduled = Some(i) == last_day;
            out[i].day_minutes = minutes;
            out[i].day_eighths = eighths;
            minutes = 0;
            eighths = 0;
            if !boneyard {
                if let Some(d) = date.as_mut() {
                    *d += Duration::days(1);
                    let mut guard = 0;
                    while day_status(&seg.calendar, *d).is_some() && guard < 3660 {
                        *d += Duration::days(1);
                        guard += 1;
                    }
                }
            }
            out[i].shoot_day = Some(day_no);
            day_no += 1;
        } else if strip.is_breakdown() {
            if let Some(s) = sheets.get(strip.sheet.as_str()) {
                minutes += s.est_minutes_total();
                eighths += s.eighths;
            }
        } else if strip.is_banner() {
            minutes += strip.est_hours * 60 + strip.est_minutes;
        }
    }
    out
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum AutoBreak {
    Pages,
    ShootTime,
    ScreenTime,
}

/// Removes every day break and inserts new ones.
/// Pages and screen time only look at scene strips; a strip that brings the running total to the
/// limit or past it gets a day break right after it. Shoot time also counts banners: a banner that
/// reaches the limit, once the day already holds a strip, gets its day break placed before it.
/// A day break always follows the last strip.
pub fn auto_day_breaks(seg: &mut Segment, sheets: &HashMap<&str, &Sheet>, mode: AutoBreak, limit: i64) {
    let mut strips: Vec<Strip> = seg.strips.iter().filter(|s| !s.is_day()).cloned().collect();
    let n = strips.len();
    if n == 0 {
        seg.strips = strips;
        return;
    }
    let mut acc = 0;
    let mut counted = 0; // strips that added time to the current day (C in Ll)
    let mut offset = 0;
    for i in 0..n {
        let t = i + offset;
        if i == n - 1 {
            strips.insert(t + 1, Strip::day());
            break;
        }
        let strip = &strips[t];
        let (value, banner) = match mode {
            AutoBreak::Pages => {
                if !strip.is_breakdown() {
                    continue;
                }
                (sheets.get(strip.sheet.as_str()).map(|s| s.eighths).unwrap_or(0), false)
            }
            AutoBreak::ScreenTime => {
                if !strip.is_breakdown() {
                    continue;
                }
                (sheets.get(strip.sheet.as_str()).map(|s| s.screen_secs_total()).unwrap_or(0), false)
            }
            AutoBreak::ShootTime => {
                if strip.is_breakdown() {
                    (sheets.get(strip.sheet.as_str()).map(|s| s.est_minutes_total()).unwrap_or(0), false)
                } else if strip.is_banner() {
                    (strip.est_hours * 60 + strip.est_minutes, true)
                } else {
                    continue;
                }
            }
        };
        let total = acc + value;
        if banner {
            if total >= limit && counted != 0 {
                strips.insert(t, Strip::day());
                offset += 1;
                counted = 0;
                acc = 0;
            } else {
                if total > acc {
                    counted += 1;
                }
                acc += value;
            }
        } else if total >= limit {
            strips.insert(t + 1, Strip::day());
            offset += 1;
            counted = 0;
            acc = 0;
        } else {
            if total > acc {
                counted += 1;
            }
            acc += value;
        }
    }
    seg.strips = strips;
}

// ---------- Day Out of Days ----------

pub const F_START: u32 = 1;
pub const F_WORK: u32 = 2;
pub const F_FINISH: u32 = 4;
pub const F_DROP: u32 = 8;
pub const F_PICKUP: u32 = 16;
pub const F_HOLD: u32 = 32;
pub const F_OFF: u32 = 64;
pub const F_HOLIDAY: u32 = 128;
pub const F_COTRAVEL: u32 = 512;
pub const F_FITTING: u32 = 1024;
pub const F_REHEARSAL: u32 = 2048;
pub const F_TRAVEL: u32 = 4096;
pub const F_COUNTED: u32 = 8192;

fn event_flag(kind: &str) -> u32 {
    match kind {
        "travel" => F_TRAVEL,
        "fitting" => F_FITTING,
        "rehearsal" => F_REHEARSAL,
        _ => 0,
    }
}

fn special_flag(kind: &str) -> u32 {
    match kind {
        "travel" => F_COTRAVEL,
        "holiday" => F_HOLIDAY,
        "offday" => F_OFF,
        _ => 0,
    }
}

/// DOOD code text for a day's flags (the original's ac(), default abbreviations).
pub fn dood_code(f: u32) -> String {
    let mut s = String::new();
    if f & F_FITTING != 0 {
        s += "FT";
    }
    if f & F_REHEARSAL != 0 {
        s += "R";
    }
    if f & F_TRAVEL != 0 {
        s += "TR";
    }
    if f & F_COTRAVEL != 0 {
        s += "M";
    }
    if f & F_HOLIDAY != 0 {
        s += "/";
    }
    if f & F_HOLD != 0 {
        s += "H";
    }
    if f & F_START != 0 {
        s += "S";
    }
    if f & F_PICKUP != 0 {
        s += "P";
    }
    if f & F_WORK != 0 {
        s += "W";
    }
    if f & F_DROP != 0 {
        s += "D";
    }
    if f & F_FINISH != 0 {
        s += "F";
    }
    s
}

#[derive(Clone, Debug)]
pub struct DoodRow {
    pub element_id: String,
    pub flags: Vec<u32>,
    pub start_index: Option<usize>,
    pub end_index: Option<usize>,
    pub work_days: i64,
    pub held_days: i64,
    pub holiday_days: i64,
}

#[derive(Clone, Debug, Default)]
pub struct Dood {
    pub start: Option<NaiveDate>,
    pub days: usize,
    pub day_labels: Vec<String>,
    pub rows: Vec<DoodRow>,
}

/// Day Out of Days for the given elements over one segment (the original's dc()).
pub fn compute_dood(schedule: &Schedule, seg: &Segment, element_ids: &[String]) -> Dood {
    let sheets = schedule.sheet_map();
    let info = compute_segment(seg, &sheets);
    let cal = &seg.calendar;
    let Some(prod_start) = parse_ymd(&cal.prod_start) else { return Dood::default() };

    // element -> set of work dates
    let mut work: HashMap<String, Vec<NaiveDate>> = HashMap::new();
    let mut first = prod_start;
    let mut last = prod_start;
    let mut day_of_date: HashMap<NaiveDate, i64> = HashMap::new();
    for (strip, inf) in seg.strips.iter().zip(&info) {
        let Some(d) = inf.date else { continue };
        if strip.is_day() {
            if let Some(n) = inf.shoot_day {
                day_of_date.insert(d, n);
            }
            last = last.max(d);
        }
        if strip.is_breakdown() {
            if let Some(s) = sheets.get(strip.sheet.as_str()) {
                for id in Schedule::sheet_element_ids(s) {
                    work.entry(id).or_default().push(d);
                }
            }
            last = last.max(d);
        }
    }
    // events
    let wanted: std::collections::HashSet<&String> = element_ids.iter().collect();
    let mut extra: HashMap<String, HashMap<NaiveDate, u32>> = HashMap::new();
    let mut add_extra = |el: &str, a: NaiveDate, b: NaiveDate, flag: u32, first: &mut NaiveDate, last: &mut NaiveDate| {
        let mut d = a;
        let mut guard = 0;
        while d <= b && guard < 400 {
            *first = (*first).min(d);
            *last = (*last).max(d);
            *extra.entry(el.to_string()).or_default().entry(d).or_insert(0) |= flag;
            d += Duration::days(1);
            guard += 1;
        }
    };
    for ev in &cal.events {
        let flag = event_flag(&ev.kind);
        if flag == 0 {
            continue;
        }
        let (Some(a), Some(b)) = (parse_ymd(&ev.start_date), parse_ymd(&ev.end_date)) else { continue };
        for el in &ev.elements {
            if wanted.contains(el) {
                add_extra(el, a, b, flag, &mut first, &mut last);
            }
        }
    }
    for rf in schedule.contents.redflag.values() {
        let flag = event_flag(&rf.flag_type);
        if flag == 0 || !wanted.contains(&rf.element_id) {
            continue;
        }
        let (Some(a), Some(b)) = (parse_ymd(&rf.start_date), parse_ymd(&rf.end_date)) else { continue };
        add_extra(&rf.element_id.clone(), a, b, flag, &mut first, &mut last);
    }

    // week-aligned range, weeks starting on Sunday
    let start = first - Duration::days(first.weekday().num_days_from_sunday() as i64);
    let end = last + Duration::days(6 - last.weekday().num_days_from_sunday() as i64);
    let days = ((end - start).num_days() + 1).max(1) as usize;

    let mut rows = Vec::new();
    for id in element_ids {
        let el = schedule.contents.element.get(id);
        let cat = el.and_then(|e| schedule.contents.category.get(&e.category_id));
        let allow_hold = el.map(|e| e.allow_hold_days).unwrap_or(false) || cat.map(|c| c.allow_hold_days).unwrap_or(false);
        let allow_drop = el.map(|e| e.allow_drop).unwrap_or(false) || cat.map(|c| c.allow_drop).unwrap_or(false);
        let min_drop = el.map(|e| e.min_drop_days).filter(|v| *v > 0).or(cat.map(|c| c.min_drop_days)).unwrap_or(1).max(1);

        let mut f = vec![0u32; days];
        let ex = extra.get(id);
        let wd = work.get(id);
        for (n, slot) in f.iter_mut().enumerate() {
            let d = start + Duration::days(n as i64);
            if let Some(m) = ex {
                *slot |= m.get(&d).copied().unwrap_or(0);
            }
            if let Some(w) = wd {
                if w.contains(&d) {
                    *slot |= F_WORK;
                }
            }
        }
        // start / finish (sc)
        let mut si = None;
        for (n, v) in f.iter_mut().enumerate() {
            if *v & F_WORK != 0 {
                *v |= F_START;
                si = Some(n);
                break;
            }
            *v &= !(F_COTRAVEL | 256);
        }
        let mut ei = None;
        for n in (0..days).rev() {
            if f[n] & F_WORK != 0 {
                f[n] |= F_FINISH;
                ei = Some(n);
                break;
            }
            f[n] &= !(F_COTRAVEL | 256);
        }
        // calendar off days / holidays
        for n in 0..days {
            let inside = matches!((si, ei), (Some(a), Some(b)) if n >= a && n <= b);
            let d = start + Duration::days(n as i64);
            let flag = day_status(cal, d).map(|k| special_flag(&k)).unwrap_or(0);
            if flag == F_HOLIDAY || inside {
                f[n] |= flag;
            }
        }
        if allow_hold {
            // holds (lc)
            if let (Some(a), Some(b)) = (si, ei) {
                for v in f.iter_mut().take(b + 1).skip(a) {
                    if *v & (F_OFF | F_HOLIDAY | F_COTRAVEL | 256 | F_WORK) == 0 {
                        *v |= F_HOLD;
                    }
                }
                // drop / pickup (cc)
                if allow_drop {
                    let (mut gs, mut ge, mut best, mut best_off) = (0usize, 0usize, 0i64, 0i64);
                    let (mut prev, mut len, mut offs) = (a, 0i64, 0i64);
                    for t in a..=b {
                        if f[t] & (F_WORK | F_FITTING | F_REHEARSAL | F_TRAVEL) != 0 {
                            if len > best || (len == best && offs > best_off) {
                                gs = prev;
                                ge = t;
                                best = len;
                                best_off = offs;
                            }
                            prev = t;
                            len = 0;
                            offs = 0;
                        }
                        len += 1;
                        if f[t] & (F_HOLIDAY | F_COTRAVEL) != 0 {
                            offs += 1;
                        }
                    }
                    if best > min_drop {
                        f[gs] |= F_DROP;
                        f[ge] |= F_PICKUP;
                        for v in f.iter_mut().take(ge).skip(gs + 1) {
                            if *v & (F_HOLD | F_COTRAVEL) != 0 {
                                *v = 0;
                            }
                            *v &= !F_COUNTED;
                        }
                    }
                }
            }
        } else if let (Some(a), Some(b)) = (si, ei) {
            for v in f.iter_mut().take(b + 1).skip(a) {
                *v &= !F_COTRAVEL;
            }
        }
        // totals
        let (mut on, mut any_work) = (false, false);
        let (mut w, mut h, mut hol) = (0, 0, 0);
        for v in f.iter_mut() {
            let o = *v;
            if o & F_START != 0 || o & F_PICKUP != 0 {
                on = true;
            }
            if o & F_WORK != 0 {
                any_work = true;
            }
            if o & (F_WORK | F_FITTING | F_TRAVEL | F_REHEARSAL) != 0 {
                *v |= F_COUNTED;
                w += 1;
            } else if o & F_HOLD != 0 {
                h += 1;
            } else if allow_hold && on && o & (F_HOLIDAY | F_COTRAVEL) != 0 {
                w += 1;
            }
            if on && o & F_HOLIDAY != 0 {
                hol += 1;
            }
            if on {
                *v |= F_COUNTED;
            }
            if o & F_DROP != 0 || o & F_FINISH != 0 {
                on = false;
            }
        }
        if !any_work {
            w = 0;
        }
        rows.push(DoodRow { element_id: id.clone(), flags: f, start_index: si, end_index: ei, work_days: w, held_days: h, holiday_days: hol });
    }
    let day_labels = (0..days)
        .map(|n| {
            let d = start + Duration::days(n as i64);
            if day_status(cal, d).as_deref() == Some("offday") {
                "OFF".to_string()
            } else {
                day_of_date.get(&d).map(|v| v.to_string()).unwrap_or_default()
            }
        })
        .collect();
    Dood { start: Some(start), days, day_labels, rows }
}

/// Totals per element over a segment: scenes, eighths, distinct shoot days.
#[derive(Clone, Debug, Default)]
pub struct ElementTotals {
    pub occurrences: i64,
    pub eighths: i64,
    pub days: i64,
}

pub fn element_totals(schedule: &Schedule, seg: &Segment) -> HashMap<String, ElementTotals> {
    let sheets = schedule.sheet_map();
    let info = compute_segment(seg, &sheets);
    let mut m: HashMap<String, (ElementTotals, Option<i64>)> = HashMap::new();
    for (strip, inf) in seg.strips.iter().zip(&info) {
        if !strip.is_breakdown() {
            continue;
        }
        let Some(s) = sheets.get(strip.sheet.as_str()) else { continue };
        for id in Schedule::sheet_element_ids(s) {
            let e = m.entry(id).or_default();
            e.0.occurrences += 1;
            e.0.eighths += s.eighths;
            if inf.shoot_day.is_some() && e.1 != inf.shoot_day {
                e.1 = inf.shoot_day;
                e.0.days += 1;
            }
        }
    }
    m.into_iter().map(|(k, v)| (k, v.0)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sheet(id: &str, eighths: i64, mins: i64) -> Sheet {
        Sheet { id: id.into(), eighths, est_minutes: mins, ..Default::default() }
    }

    fn kinds(seg: &Segment) -> String {
        seg.strips.iter().map(|s| if s.is_day() { 'D' } else if s.is_banner() { 'B' } else { 'S' }).collect()
    }

    #[test]
    fn total_pages_text() {
        assert_eq!(fmt_total_pages(0), "0");
        assert_eq!(fmt_total_pages(3), "3/8");
        assert_eq!(fmt_total_pages(16), "2");
        assert_eq!(fmt_total_pages(13), "1 5/8");
    }

    #[test]
    fn auto_breaks_by_pages() {
        let a = sheet("a", 5, 0);
        let b = sheet("b", 4, 0);
        let c = sheet("c", 2, 0);
        let map: HashMap<&str, &Sheet> = [("a", &a), ("b", &b), ("c", &c)].into_iter().collect();
        let mut seg = Segment::default();
        seg.strips = vec![Strip::breakdown("a"), Strip::breakdown("b"), Strip::breakdown("c")];
        auto_day_breaks(&mut seg, &map, AutoBreak::Pages, 8);
        assert_eq!(kinds(&seg), "SSDSD");
    }

    #[test]
    fn auto_breaks_banner_goes_before() {
        let a = sheet("a", 0, 300);
        let b = sheet("b", 0, 60);
        let map: HashMap<&str, &Sheet> = [("a", &a), ("b", &b)].into_iter().collect();
        let mut banner = Strip::banner("MOVE");
        banner.est_hours = 2;
        let mut seg = Segment::default();
        seg.strips = vec![Strip::breakdown("a"), banner, Strip::breakdown("b")];
        auto_day_breaks(&mut seg, &map, AutoBreak::ShootTime, 360);
        assert_eq!(kinds(&seg), "SDBSD");
    }

    #[test]
    fn weekday_bits_match_original() {
        // 2024-01-01 was a Monday: bit 1; Sunday 2024-01-07: bit 64.
        assert_eq!(weekday_bit(NaiveDate::from_ymd_opt(2024, 1, 1).unwrap()), 1);
        assert_eq!(weekday_bit(NaiveDate::from_ymd_opt(2024, 1, 7).unwrap()), 64);
    }
}

/// Indonesian date text. `Tgl::Pendek` = "Sen 2 Nov", `Tgl::Sedang` = "Sen, 2 Nov 2026",
/// `Tgl::Panjang` = "Senin, 2 November 2026", `Tgl::Bulan` = "November 2026", `Tgl::Hari` = "Sen".
#[derive(Clone, Copy)]
pub enum Tgl {
    Pendek,
    Sedang,
    Panjang,
    Bulan,
    Hari,
}

pub fn tgl(d: chrono::NaiveDate, style: Tgl) -> String {
    use chrono::Datelike;
    const HARI: [&str; 7] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
    const HARI3: [&str; 7] = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const BULAN: [&str; 12] = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const BULAN3: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    let w = d.weekday().num_days_from_monday() as usize;
    let m = d.month0() as usize;
    match style {
        Tgl::Pendek => format!("{} {} {}", HARI3[w], d.day(), BULAN3[m]),
        Tgl::Sedang => format!("{}, {} {} {}", HARI3[w], d.day(), BULAN3[m], d.year()),
        Tgl::Panjang => format!("{}, {} {} {}", HARI[w], d.day(), BULAN[m], d.year()),
        Tgl::Bulan => format!("{} {}", BULAN[m], d.year()),
        Tgl::Hari => HARI3[w].to_string(),
    }
}

/// "19 Nov 2026 22:24" for print footers.
pub fn now_stamp() -> String {
    let n = chrono::Local::now();
    let d = n.date_naive();
    use chrono::Datelike;
    const BULAN3: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    format!("{} {} {} {}", d.day(), BULAN3[d.month0() as usize], d.year(), n.format("%H:%M"))
}

#[cfg(test)]
mod tgl_tests {
    use super::*;
    #[test]
    fn indonesian_dates() {
        let d = chrono::NaiveDate::from_ymd_opt(2026, 11, 2).unwrap();
        assert_eq!(tgl(d, Tgl::Panjang), "Senin, 2 November 2026");
        assert_eq!(tgl(d, Tgl::Pendek), "Sen 2 Nov");
        assert_eq!(tgl(d, Tgl::Hari), "Sen");
    }
}

#[cfg(test)]
mod sky_tests {
    use super::*;

    #[test]
    fn weather_words() {
        assert_eq!(classify_sky("Cerah"), Sky::Clear);
        assert_eq!(classify_sky("Cerah berawan"), Sky::PartlyCloudy);
        assert_eq!(classify_sky("Mendung"), Sky::Cloudy);
        assert_eq!(classify_sky("Hujan ringan sore 24°C"), Sky::LightRain);
        assert_eq!(classify_sky("Hujan lebat"), Sky::Rain);
        assert_eq!(classify_sky("Hujan disertai petir"), Sky::Storm);
        assert_eq!(classify_sky("Berkabut pagi"), Sky::Fog);
        assert_eq!(first_temp("Hujan ringan sore 24°C · Sunset 17:51"), Some(24));
        let m = ProductionMeta { weather: "Hujan ringan sore 24°C · Sunset 17:51 WIB".into(), ..Default::default() };
        let d = m.day(1);
        assert_eq!(d.weather, "Hujan ringan sore 24°C");
        assert_eq!(d.temp_high, "24");
        assert_eq!(d.sunset, "17:51");
    }
}

#[test]
fn malformed_project_fields_do_not_split_unicode() {
    assert_eq!(parse_ymd("2026-01🥲"), None);
    assert_eq!(parse_hex("a🟠b"), [200, 200, 200]);
}

#[test]
fn input_times_do_not_roll_into_the_next_hour() {
    assert_eq!(parse_hm("06.30"), Some(390));
    for invalid in ["06:75", "07:aa", "06:00:30", "9223372036854775807"] {
        assert_eq!(parse_hm(invalid), None);
    }
}
