- The Detailed Solar tab (google-roof.ts, tested) reads the shared roof lookup, browser cache and solar filters one-way and scales each roof plane to Google's shaded sun, zeroing the shading loss line — avoids double-counting shade and extra Google calls without changing proposal outputs.

- Monthly weather defaults derive from the checksum-pinned Austin Camp Mabry TMY3 EPW via scripts/aggregate_solar_weather.py; preserve custom saved weather and label it separately. Annual output sums unrounded monthly output; Google annual shade scaling remains separate from the weather baseline.
