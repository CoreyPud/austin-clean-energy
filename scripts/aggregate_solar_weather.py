"""Aggregate the published Austin Camp Mabry TMY3 EPW into monthly model inputs.
Download the sourceUrl with curl to /tmp, then pass that file to this script.
"""
import csv
import hashlib
import json
import sys
from pathlib import Path

SOURCE_URL = 'https://energyplus-weather.s3.amazonaws.com/north_and_central_america_wmo_region_4/USA/TX/USA_TX_Austin-Camp.Mabry.722544_TMY3/USA_TX_Austin-Camp.Mabry.722544_TMY3.epw'
SOURCE_PAGE = 'https://energyplus.net/weather-location/north_and_central_america_wmo_region_4/USA/TX/USA_TX_Austin-Camp.Mabry.722544_TMY3'
EXPECTED_HASH = 'e3ac62dc47b66574f5e415ef299d6c7a8e472fecd73c6c1872356324ee4781af'

def aggregate(path):
    data = Path(path).read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != EXPECTED_HASH:
        raise ValueError('Source file changed: review its provenance before updating the baseline')
    rows = list(csv.reader(data.decode().splitlines()))
    if rows[0][1] != 'Camp Mabry' or rows[0][5] != '722544' or len(rows[8:]) != 8760:
        raise ValueError('Expected Camp Mabry station 722544 with 8,760 hourly records')
    hours, ghi, temp = [], [], []
    for month in range(1, 13):
        group = [r for r in rows[8:] if int(r[1]) == month]
        hours.append(len(group))
        # EPW GHI field 13 is Wh/m2 over the preceding hour; dry bulb field 6 is C.
        g, t = [float(r[13]) for r in group], [float(r[6]) for r in group]
        if any(v < 0 or v >= 9999 for v in g) or any(v >= 99.9 for v in t):
            raise ValueError('Missing weather values: do not substitute estimates')
        ghi.append(round(sum(g) / (len(group) / 24) / 1000, 6))
        temp.append(round(sum(t) / len(group), 6))
    return dict(station='Austin Camp Mabry', stationId='722544', dataset='NREL NSRDB TMY3 (EnergyPlus EPW)',
                latitude=float(rows[0][6]), longitude=float(rows[0][7]), sourceUrl=SOURCE_URL,
                sourcePage=SOURCE_PAGE, sourceSha256=digest, hoursPerMonth=hours,
                ghiMonthly=ghi, tempMonthly=temp,
                method='GHI: sum hourly Wh/m2 / days / 1000; temperature: mean hourly dry-bulb C. Typical-year regional baseline, not live or property-specific weather.')

if __name__ == '__main__':
    Path(sys.argv[2]).write_text(json.dumps(aggregate(sys.argv[1]), indent=2) + '\n')
