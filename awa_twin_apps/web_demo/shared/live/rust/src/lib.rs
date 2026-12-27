//! A small particle tracker of the AWA drive beamline, for a quick answer in a browser or a search over many settings.
//! It is written from the physics, not from RF-Track, whose results (awa_twin_apps/twin.py) stay the reference.

pub mod bunch;
pub mod capi;
pub mod dual;
pub mod envelope;
pub mod find;
mod four;
pub mod knobs;
pub mod line;
pub mod many;
pub mod sheet;
pub mod space;
pub mod track;

/// The speed of light [mm/ps] and [mm/ns]
pub const C_MM_PS: f64 = 0.299792458;
pub const C_MM_NS: f64 = 299.792458;
/// The electron's mass [MeV/c^2] (RF-Track's)
pub const MASS_MEV: f64 = 0.51099895069;
/// What 1 MV/m gives a charge e a mm, over m c^2 [1/mm]
pub const FIELD: f64 = 1e-3 / MASS_MEV;
