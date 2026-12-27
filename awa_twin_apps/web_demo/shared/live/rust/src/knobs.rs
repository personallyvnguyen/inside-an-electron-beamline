//! The twin's knobs, in the order of its `KNOBS` (awa_twin_apps/twin.py), with the values of the state the web demo
//! starts from (lattices/state_2026-11-19.yaml).

macro_rules! knobs {
    ($($c:ident $n:literal $v:literal,)*) => {
        #[allow(non_camel_case_types, clippy::upper_case_acronyms)]
        #[repr(usize)]
        enum Index { $($c,)* COUNT }
        $(pub const $c: usize = Index::$c as usize;)*
        pub const COUNT: usize = Index::COUNT as usize;
        pub const NAMES: [&str; COUNT] = [$($n,)*];
        pub const START: [f64; COUNT] = [$($v,)*];
    };
}

knobs! {
    CHARGE "charge_pC" 2000.0,
    LASER_SIGMA "laser_sigma_mm" 1.875,
    LASER_SCALE_X "laser_scale_x" 1.0,
    LASER_SCALE_Y "laser_scale_y" 1.0,
    LASER_THIN "laser_thin" 0.0,
    LASER_THIN_DEG "laser_thin_deg" 239.5,
    LASER_X "laser_x_mm" 0.0,
    LASER_Y "laser_y_mm" 0.0,
    LASER_LENGTH "laser_length_ps" 6.0,
    LASER_RISE "laser_rise_ps" 0.3,
    WORK_FUNCTION "work_function_eV" 3.5,
    SOLBF "SolBF_current" 551.8227880859375,
    GUN_P "Gun_P_actual" 1.0,
    GUN_PHID "Gun_phid" 1.5,
    GUN_PITCH "gun_pitch_mrad" 0.0,
    GUN_YAW "gun_yaw_mrad" 0.0,
    SOLM "SolM_current" 399.20458984375006,
    L1_P "L1_P_actual" 1.0,
    L1_PHID "L1_phid" 0.0,
    DT1_X "DT1_strength_x" 0.0,
    DT1_Y "DT1_strength_y" 0.0,
    SOLL1 "SolL1_current" 3.614013671875,
    DT2_X "DT2_strength_x" 0.0,
    DT2_Y "DT2_strength_y" 0.0,
    L2_P "L2_P_actual" 1.0,
    L2_PHID "L2_phid" 0.0,
    SOLL2 "SolL2_current" 1.3965657552083337,
    DT3_X "DT3_strength_x" 0.0,
    DT3_Y "DT3_strength_y" 0.0,
    L3_P "L3_P_actual" 1.0,
    SOLL4 "SolL4_current" 0.9914550781250001,
    DT4_X "DT4_strength_x" 0.0,
    DT4_Y "DT4_strength_y" 0.0,
    L4_P "L4_P_actual" 0.0,
    DT5_X "DT5_strength_x" 0.0,
    DT5_Y "DT5_strength_y" 0.0,
    L5_P "L5_P_actual" 1.0,
    DT6_X "DT6_strength_x" 0.0,
    DT6_Y "DT6_strength_y" 0.0,
    L6_P "L6_P_actual" 0.0,
    DT7_X "DT7_strength_x" 0.0,
    DT7_Y "DT7_strength_y" 0.0,
    DT8_X "DT8_strength_x" 0.0,
    DT8_Y "DT8_strength_y" 0.0,
    DQ1_K1 "DQ1_K1" 0.0,
    DQ2_K1 "DQ2_K1" 0.0,
    DQ3_K1 "DQ3_K1" 0.0,
    DT9_X "DT9_strength_x" 0.0,
    DT9_Y "DT9_strength_y" 0.0,
    DT10_X "DT10_strength_x" 0.0,
    DT10_Y "DT10_strength_y" 0.0,
    DQ4_K1 "DQ4_K1" 0.0,
    DQ5_K1 "DQ5_K1" 0.0,
    DQ6_K1 "DQ6_K1" 0.0,
    DQ7_K1 "DQ7_K1" 0.0,
    DT12_X "DT12_strength_x" 0.0,
    DT12_Y "DT12_strength_y" 0.0,
    DQ8_K1 "DQ8_K1" 0.0,
    DQ9_K1 "DQ9_K1" 0.0,
    ET2_X "ET2_strength_x" 0.0,
    ET2_Y "ET2_strength_y" 0.0,
    DQ10_K1 "DQ10_K1" 0.0,
    EEX_D1_P "EEX_D1_P_MeV" 60.0,
}
