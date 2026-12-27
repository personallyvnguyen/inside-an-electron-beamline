# Files too large for the repository

They belong to the release `data-2026-12-27` of this repository, under *Releases*. The tables of the twelve studies of 27 December are all small enough to be here. Check a file with `shasum -a 256 FILE`.

| File | MB | What | sha256 |
|---|---|---|---|
| `stored-grid-10000.npz` | 34.5 | the same with 10,000 macroparticles: **take this one** | `24a4e9ea6f2c334e4314fc97949a5976abc9658c08e4b9a8be01f65d8ebd2aa1` |
| `stored-grid-6000.npz` | 34.5 | 105 beams of the first part (SolM, charge, gun phase) and 25 variants (DQ4, DT8) of the second on each, 6,000 macroparticles, 1,800 kept | `079448ddd036d6b8516d24542e30701d816520f59a2cc1cd32fb48e5bc3fb530` |
| `stored-grid-2000.npz` | 9.5 | the grid behind the website: 35 beams, 25 variants each, 2,000 macroparticles, all kept, positions only | `c3bb10730ea14b24bbdfa894b0df4118a5e562f5bcccb8a2504bc39cccbb3ff8` |

RF-Track through the twin. The numbers at the screens are in `stored_grid.csv.gz`; these files add the beam along the line and its particles.

## How to read them

```python
import numpy as np
f = np.load("stored-grid-10000.npz")
i = np.flatnonzero((f["zone1_settings"] == [430, 2000, 1.5]).all(1))[0]   # SolM, charge, gun phase
j = np.flatnonzero((f["zone2_settings"] == [0.5, 0]).all(1))[0]           # DQ4, DT8
unit = dict(zip(f["unit_names"], f["units"]))
s = list(f["screens_z2"]).index("YAG7")
x = np.where(f["x_mm_z2"][i, j, s] == f["lost"], np.nan, f["x_mm_z2"][i, j, s] * unit["x_mm"])
print(np.nanstd(x), "mm rms at YAG7")
size = f["envelope_z2"][i, j, 0] * f["envelope_units"][0]                 # rms x in mm at f["z_m_z2"]
```

| Array | Shape | What |
|---|---|---|
| `zone1_settings`, `zone2_settings` | runs, knobs | the settings; `zone1_knobs`, `zone2_knobs` name them |
| `envelope_z1` | beams, columns, 160 | the beam along the first part, at `z_m_z1` metres; `envelope_columns` names the columns |
| `envelope_z2` | beams, variants, columns, 90 | along the second part |
| `x_mm_z1` ... `k_kev_z1` | beams, screens, particles | position, angle [mrad], time [ps] and energy [keV], both as differences to the mean, at YAG1 to YAG4 |
| `x_mm_z2` ... | beams, variants, screens, particles | at YAG5 and YAG7 |

In the files with 6,000 and 10,000 macroparticles all numbers are whole numbers (int16): multiply by `units` or `envelope_units`; `lost` marks a particle that did not arrive. Positions are kept for
1,800 particles, angles, time and energy for the first 600 of them. In the file with 2,000 the envelopes are plain numbers, and `xy_z1`, `xy_z2` hold x and y in units of `unit_mm`.
The particles come from a quasi-random sequence, so the first ones stand for all; the rms size of the kept ones is within 0.1 percent of that of all in the middle, 4 percent at worst.
