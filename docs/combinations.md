# How many combinations of the settings exist

The simulated machine has 62 settings that act on the beam. For each we counted how many values can be told apart at the last screen, YAG7.

A value counts as different when the beam's size changes by 1 percent or its middle moves by 0.1 mm. These two errors are our assumption for a camera at the screen. The change is the largest one seen when that setting alone goes over its range, at 1,000 and 2,000 pC, in our own tracker with 2,000 macroparticles.

| | all 62 settings | the ten that matter most |
|---|---|---|
| cautious (YAG7, the smaller of the two charges) | 10^119 | 10^22 |
| most likely (YAG7, 2,000 pC) | 10^120 | 10^22.4 |
| upper (every screen; also emittance and spread to 5 percent, energy to 0.05 MeV) | 10^129 | 10^25 |
| years to try all with RF-Track, 200 s each | 10^115 | 10^17 |
| with Pocketbeam, 0.14 s each | 10^112 | 10^14 |
| with Pocketbeam, coarse, 0.33 ms each | 10^109 | 10^11 |

What that means: each further setting with 100 values makes the work 100 times longer. The ten settings alone would keep the coarse Pocketbeam busy for about 260 billion years, nearly 20 times the age of the universe. A faster program does not solve this; only leaving out bad regions does.

The count is an estimate. Every setting was turned alone, so settings that work against each other are not seen. The ten are the first ten of the ranking in the study of all settings; steering and switched off accelerating sections are among them.

| rank | setting | from | to | range from | values told apart | step |
|---|---|---|---|---|---|---|
| 1 | laser_length_ps | 2 | 10 | the web demo's own range | 92 | 0.0879 |
| 2 | SolM_current | 280 | 500 | the web demo's own range | 238 | 0.928 |
| 3 | L4_P_actual | 0 | 1.1 | seen in the project's logs or fits | 31 | 0.0367 |
| 4 | L6_P_actual | 0 | 1.1 | seen in the project's logs or fits | 24 | 0.0478 |
| 5 | SolL1_current | 0 | 350 | seen in the project's logs or fits | 292 | 1.2 |
| 6 | DT1_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 855 | 0.000703 |
| 7 | DT1_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 855 | 0.000703 |
| 8 | DQ3_K1 | -3 | 3 | seen in the project's logs or fits | 398 | 0.0151 |
| 9 | DQ2_K1 | -3 | 3 | seen in the project's logs or fits | 350 | 0.0172 |
| 10 | Gun_phid | -30 | 20 | seen in the project's logs or fits | 56 | 0.909 |
| 11 | SolL4_current | 0 | 350 | seen in the project's logs or fits | 183 | 1.92 |
| 12 | SolL2_current | 0 | 350 | seen in the project's logs or fits | 324 | 1.08 |
| 13 | DT2_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 691 | 0.00087 |
| 14 | DT2_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 691 | 0.00087 |
| 15 | L2_phid | -30 | 30 | the web demo's own range | 6 | 12 |
| 16 | DQ1_K1 | -3 | 3 | seen in the project's logs or fits | 299 | 0.0201 |
| 17 | DT3_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 620 | 0.000969 |
| 18 | DT3_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 620 | 0.000969 |
| 19 | Gun_P_actual | 0.8 | 1.3 | seen in the project's logs or fits | 225 | 0.00223 |
| 20 | L1_phid | -30 | 30 | the web demo's own range | 2 | 60 |
| 21 | DQ7_K1 | -3 | 3 | seen in the project's logs or fits | 284 | 0.0212 |
| 22 | DQ6_K1 | -3 | 3 | seen in the project's logs or fits | 235 | 0.0256 |
| 23 | DT4_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 504 | 0.00119 |
| 24 | DT4_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 504 | 0.00119 |
| 25 | DT5_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 462 | 0.0013 |
| 26 | DT5_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 462 | 0.0013 |
| 27 | DQ5_K1 | -3 | 3 | seen in the project's logs or fits | 206 | 0.0293 |
| 28 | DQ4_K1 | -3 | 3 | seen in the project's logs or fits | 185 | 0.0326 |
| 29 | laser_rise_ps | 0.1 | 1.5 | the web demo's own range | 4 | 0.467 |
| 30 | SolBF_current | 450 | 650 | the web demo's own range | 76 | 2.67 |
| 31 | laser_sigma_mm | 1.0 | 2.5 | the web demo's own range | 123 | 0.0123 |
| 32 | DT6_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 319 | 0.00189 |
| 33 | DT6_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 319 | 0.00189 |
| 34 | laser_thin | 0 | 0.2 | seen in the project's logs or fits | 11 | 0.02 |
| 35 | DT7_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 265 | 0.00227 |
| 36 | DT7_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 265 | 0.00227 |
| 37 | DT8_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 231 | 0.00261 |
| 38 | DT8_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 231 | 0.00261 |
| 39 | charge_pC (times the charge) | 0.8 | 1.2 | our guess | 42 | 0.00976 |
| 40 | DT9_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 187 | 0.00323 |
| 41 | DT9_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 187 | 0.00323 |
| 42 | DT10_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 178 | 0.00339 |
| 43 | DT10_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 178 | 0.00339 |
| 44 | L3_P_actual | 0.8 | 1.2 | our guess | 16 | 0.0267 |
| 45 | L5_P_actual | 0.8 | 1.2 | our guess | 10 | 0.0444 |
| 46 | L1_P_actual | 0.8 | 1.2 | our guess | 23 | 0.0182 |
| 47 | L2_P_actual | 0.8 | 1.2 | our guess | 22 | 0.019 |
| 48 | laser_thin_deg | 0 | 360 | the web demo's own range | 6 | 72 |
| 49 | DQ8_K1 | -3 | 3 | seen in the project's logs or fits | 69 | 0.0882 |
| 50 | laser_scale_x | 0.9 | 1.1 | seen in the project's logs or fits | 16 | 0.0133 |
| 51 | laser_scale_y | 0.9 | 1.1 | seen in the project's logs or fits | 16 | 0.0133 |
| 52 | DQ9_K1 | -3 | 3 | seen in the project's logs or fits | 46 | 0.133 |
| 53 | DT12_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 66 | 0.00923 |
| 54 | DT12_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 66 | 0.00923 |
| 55 | laser_x_mm | -1 | 1 | seen in the project's logs or fits | 23 | 0.0909 |
| 56 | laser_y_mm | -1 | 1 | seen in the project's logs or fits | 23 | 0.0909 |
| 57 | DQ10_K1 | -3 | 3 | seen in the project's logs or fits | 27 | 0.231 |
| 58 | ET2_strength_x | -0.3 | 0.3 | seen in the project's logs or fits | 24 | 0.0261 |
| 59 | ET2_strength_y | -0.3 | 0.3 | seen in the project's logs or fits | 24 | 0.0261 |
| 60 | gun_pitch_mrad | -0.5 | 0.5 | our guess | 15 | 0.0714 |
| 61 | gun_yaw_mrad | -0.5 | 0.5 | our guess | 15 | 0.0714 |
| 62 | work_function_eV | 3.3 | 3.7 | our guess | 1 | none seen |
