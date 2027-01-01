"""Prepare the ecology example. Run manually; never during app startup.
Dependencies: requests, pandas, openpyxl, beautifulsoup4, numpy, rasterio.
Caches original responses outside the repository. See docs/examples-great-salt-lake.md.
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import tarfile
from urllib.parse import urljoin

import numpy as np
import pandas as pd
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

SESSION = requests.Session()
SESSION.mount("https://", HTTPAdapter(max_retries=Retry(total=4, backoff_factor=1, status_forcelist=[429,500,502,503,504])))
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.windows import transform as window_transform
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'apps/local-service/src/example-assets/example-great-salt-lake'
p = argparse.ArgumentParser()
p.add_argument('--cache', type=Path, default=Path('/tmp/gsl-source-cache'))
p.add_argument('--accessed', default='2027-01-01')
a = p.parse_args()
a.cache.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
inputs, assets = [], []


def fetch(url):
    path = a.cache / hashlib.sha256(url.encode()).hexdigest()
    if not path.exists():
        r = SESSION.get(url, timeout=120)
        r.raise_for_status()
        path.write_bytes(r.content)
    raw = path.read_bytes()
    inputs.append({'url': url, 'sha256': hashlib.sha256(raw).hexdigest()})
    return raw


def record(file, url, publisher, meaning, transformations, start=None, end=None, license=None):
    assets.append(dict(file=file, sourceUrl=url, publisher=publisher,
                       outputMeaning=meaning, transformations=transformations,
                       start=start, end=end, license=license,
                       sha256=hashlib.sha256((OUT/file).read_bytes()).hexdigest()))


def table(file, fields, rows):
    with (OUT/file).open('w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(fields)
        w.writerows(rows)


# These public-domain photographs are copied unmodified from official media pages.
photos = [
 ('pelican.jpg', 'https://www.fws.gov/media/american-white-pelican-ready-takeoff', 'pelican', 'Sandra Uecker / USFWS', '2021-06-13'),
 ('shore.jpg', 'https://www.usgs.gov/media/images/gsl3jpg', 'receding', 'Michael Freeman / USGS', None),
 ('landsat-1986.jpg', 'https://www.usgs.gov/media/before-after/great-salt-lake-comparison-1986-and-2022', '1986', 'Michelle Bouchard / USGS Landsat', '1986-07-01'),
 ('landsat-2022.jpg', 'https://www.usgs.gov/media/before-after/great-salt-lake-comparison-1986-and-2022', '2022', 'Michelle Bouchard / USGS Landsat', '2022-07-03'),
]
for file, url, match, credit, date in photos:
    soup = BeautifulSoup(fetch(url), 'html.parser')
    images = [i for i in soup.find_all('img') if match in i.get('alt', '').lower()]
    assert len(images) == 1, (file, len(images))
    src = urljoin(url, images[0]['src'])
    if file == 'pelican.jpg':
        src = src.replace('/styles/scale_width_480/public/', '/').split('?')[0]
    raw = fetch(src)
    transformations = ['Copied the published image without editing']
    if file == 'pelican.jpg':
        with Image.open(io.BytesIO(raw)) as image:
            image.thumbnail((2000, 2000), Image.Resampling.LANCZOS)
            image.convert('RGB').save(OUT/file, 'JPEG', quality=85, optimize=True)
        transformations = ['Resized the original 5184 x 3456 image proportionally to 2000 x 1333 using Lanczos; JPEG quality 85, optimized; no crop or content changes']
    else:
        (OUT/file).write_bytes(raw)
    record(file, url, credit, 'Photograph / satellite image, not a quantitative data layer',
           transformations + ['Media page identifies the image as public domain'], date, date, 'Public Domain')

# Preserve sparse early observations and show the full period within the chart's row limit.
url = ('https://waterservices.usgs.gov/nwis/dv/?format=json&sites=10010000'
       '&startDT=1984-01-01&endDT=2025-12-31&parameterCd=62614&siteStatus=all')
d = json.loads(fetch(url))['value']['timeSeries']
assert len(d) == 1
series = d[0]
assert series['variable']['unit']['unitCode'] == 'ft'
rows = [dict(date=v['dateTime'][:10], elevation_ft=float(v['value']))
        for v in series['values'][0]['value'] if float(v['value']) != float(series['variable']['noDataValue'])]
f = pd.DataFrame(rows)
f['year'] = f.date.str[:4]
annual = f.groupby('year', sort=True).agg(low=('elevation_ft','min'), high=('elevation_ft','max'), days=('date','nunique'))
table('lake-levels.csv', ['year','Observed low','Observed high','observed_days','minimum_elevation_ft','maximum_elevation_ft'],
      [(year,round(r.low-4200,3),round(r.high-4200,3),int(r.days),r.low,r.high) for year,r in annual.iterrows()])
record('lake-levels.csv', url, 'USGS NWIS, station 10010000',
       'Annual observed low and high lake elevation, feet relative to 4200 ft NGVD 1929',
       ['Parameter 62614; selected 1984-2025; kept sparse early observations',
        'Omitted no-data samples only; no interpolation. Annual extrema summarize available observations, not guaranteed true annual extrema',
        'Subtract 4200 ft NGVD 1929 from observed annual minima and maxima for plotting; retain absolute elevations and observed-day counts'],
       min(r['date'] for r in rows),max(r['date'] for r in rows),'Public Domain')

# The daily-model workbook has ambiguous GPP units. Use clearly labeled field data only.
url = 'https://raw.githubusercontent.com/RDRamsey/GSL/main/GSL_MCD43A4_Final.xlsx'
f = pd.read_excel(io.BytesIO(fetch(url)), sheet_name='GSL_MCD43A4')
assert {'Station','date','chla_ugL','Longitude','Latitude'}.issubset(f.columns)
f = f.dropna(subset=['date','chla_ugL','Longitude','Latitude']).copy()
assert f.Station.notna().all(), 'Missing station identifier'
f['Station'] = f.Station.astype(str).str.strip()
assert np.isfinite(f.chla_ugL).all() and (f.chla_ugL >= 0).all()
f = f.sort_values(['Station','date'])
table('chlorophyll-field.csv', ['date','station','chlorophyll_ug_l','longitude','latitude'],
      [(r.date.strftime('%Y-%m-%d'),r.Station,r.chla_ugL,r.Longitude,r.Latitude) for r in f.itertuples()])
# A bar chart summarizes uneven sampling rather than joining unrelated samples in time.
g = f.groupby('Station').agg(chlorophyll_ug_l=('chla_ugL','median'), sample_count=('chla_ugL','count'))
table('chlorophyll-stations.csv', ['station','median_chlorophyll_ug_l','sample_count'],
      [(name,round(r.chlorophyll_ug_l,3),int(r.sample_count)) for name,r in g.iterrows()])
# Transparent geographic windows, not inferred station prefixes or official bay boundaries.
def region(longitude, latitude):
    if -112.23 <= longitude <= -111.98 and 40.88 <= latitude <= 41.10:
        return 'Farmington'
    if -112.42 <= longitude <= -112.05 and 41.25 <= latitude <= 41.45:
        return 'Bear River'
    return 'Other'
f['region'] = [region(r.Longitude,r.Latitude) for r in f.itertuples()]
regional = f.groupby('region').agg(median=('chla_ugL','median'), samples=('chla_ugL','count'))
groups = [dict(region=name, median_chlorophyll_ug_l=round(float(regional.loc[name,'median']),3), sample_count=int(regional.loc[name,'samples'])) for name in ['Farmington','Bear River','Other']]
table('chlorophyll-regions.csv',['region','median_chlorophyll_ug_l','sample_count'],
      [(r['region'],r['median_chlorophyll_ug_l'],r['sample_count']) for r in groups])
record('chlorophyll-regions.csv',url,'Ramsey, Brothers, Cobo and Wurtsbaugh (2025), doi:10.3390/rs17030430',
       'Median measured chlorophyll-a by illustrative geographic window, with observation counts; not area-weighted bay estimates',
       ['Assigned each observation by original coordinates, not station names',
        'Farmington window: longitude [-112.23,-111.98], latitude [40.88,41.10]; Bear River window: longitude [-112.42,-112.05], latitude [41.25,41.45]; all other locations: Other',
        'Windows are illustrative and not official bay boundaries. Sample-weighted medians pool unequal sampling dates; no causal or whole-bay inference'],
       f.date.min().strftime('%Y-%m-%d'),f.date.max().strftime('%Y-%m-%d'))
features=[]
for r in f.itertuples():
    features.append(dict(type='Feature',geometry=dict(type='Point',coordinates=[r.Longitude,r.Latitude]),
                         properties=dict(station=r.Station,region=r.region,chlorophyll_ug_l=float(r.chla_ugL),
                                         date=r.date.strftime('%Y-%m-%d'))))
(OUT/'chlorophyll-stations.geojson').write_text(json.dumps(dict(type='FeatureCollection',features=features),separators=(',',':'),allow_nan=False)+'\n')
for file in ['chlorophyll-field.csv','chlorophyll-stations.csv','chlorophyll-stations.geojson']:
    record(file,url,'Ramsey, Brothers, Cobo and Wurtsbaugh (2025), doi:10.3390/rs17030430',
           'Field-measured chlorophyll-a in micrograms per liter; station medians summarize unequal samples',
           ['Extracted factual measurements from GSL_MCD43A4 worksheet only, not the culled-points worksheet',
            'Trimmed station labels; retained original coordinates, dates and measured concentrations',
            'Station summaries use medians, with sample counts; no interpolation and no model predictions'],
           f.date.min().strftime('%Y-%m-%d'),f.date.max().strftime('%Y-%m-%d'))

url='https://wildlife.utah.gov/gslep/harvest'
soup=BeautifulSoup(fetch(url),'html.parser')
t=next(t for t in soup.find_all('table') if 'sampling run summary for the 2025-26' in t.get_text(' ',strip=True))
rows=[]
for tr in t.find_all('tr'):
    cells=tr.find_all('td',recursive=False)
    if len(cells)<9:continue
    cells=cells[:9]
    # Nested notes can be long; date is in the initial text before Notes.
    text=cells[0].get_text(' ',strip=True).split('Notes:')[0].replace('Sept.','Sep.').replace(' ,',',')
    import re
    m=re.search(r'([A-Z][a-z]+\.?\s+\d{1,2},?\s+20\d{2})',text)
    if not m:raise ValueError(text)
    date=pd.to_datetime(m.group(1)).strftime('%Y-%m-%d')
    if any(not c.get_text(' ',strip=True) for c in cells[1:]):continue
    values=[float(c.get_text(' ',strip=True).replace(',','')) for c in cells[1:]]
    rows.append([date]+values)
assert len(rows)>10
rows.sort()
table('shrimp-sampling.csv',['date','cysts_per_l','nauplii_per_l','juveniles_per_l','males_per_l','total_females_per_l','females_per_l','females_with_eggs_naups_per_l','females_with_cysts_per_l'],rows)
record('shrimp-sampling.csv',url,'Utah Division of Wildlife Resources',
       'Sampling-run concentrations per liter; not harvested pounds or whole-lake population size',
       ['Selected the completed 2025-26 sampling-run table', 'Copied complete numerical sampling rows only; omitted notice-only rows with blank measurements; standardized dates and sorted chronologically; did not use harvest-poundage tables'],rows[0][0],rows[-1][0])

# Query ALL matching wetland IDs, then fetch bounded batches: never truncate at the service limit.
url='https://fwspublicservices.wim.usgs.gov/wetlandsmapservice/rest/services/Wetlands/MapServer/0/query'
params=dict(f='json',where='1=1',geometry='-112.40,41.30,-112.05,41.52',geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects',returnIdsOnly='true')
query=lambda params: requests.Request('GET',url,params=params).prepare().url
ids=sorted(json.loads(fetch(query(params)))['objectIds'])
features=[]
for i in range(0,len(ids),50):
    params=dict(f='geojson',objectIds=','.join(map(str,ids[i:i+50])),outSR=4326,outFields='OBJECTID,ATTRIBUTE,WETLAND_TYPE,ACRES',returnGeometry='true',maxAllowableOffset=0.00015)
    result=json.loads(fetch(query(params)))
    assert not result.get('exceededTransferLimit'), 'Incomplete wetlands response'
    features.extend(result['features'])
assert len(features)==len(ids) and len(ids)>0
(OUT/'wetlands.geojson').write_text(json.dumps(dict(type='FeatureCollection',features=features),separators=(',',':'),allow_nan=False)+'\n')
record('wetlands.geojson','https://www.fws.gov/program/national-wetlands-inventory/wetlands-data','USFWS National Wetlands Inventory',
       'Mapped wetland habitat polygons intersecting a Bear River delta study window; not contemporary inundation',
       [f'Selected all {len(ids)} intersecting polygons in [-112.40,41.30,-112.05,41.52] using ID batches',
        'Returned WGS84 geometry generalized by service at 0.00015 degrees; retained classification and original ACRES attribute',
        'Snapshot of mixed-date inventory; geometry may extend beyond the query window; ACRES is original feature area, not clipped area'],license='Public Domain')

# Two actual SNODAS April 1 SWE snapshots, same extent/grid. Bounds are regional, not a basin mask.
for year in [2022,2023]:
    url=f'https://noaadata.apps.nsidc.org/NOAA/G02158/masked/{year}/04_Apr/SNODAS_{year}0401.tar'
    tf=tarfile.open(fileobj=io.BytesIO(fetch(url)))
    name=next(m for m in tf.getnames() if '11034' in m and m.endswith('.txt.gz'))
    header=gzip.decompress(tf.extractfile(name).read()).decode()
    h=dict(line.split(':',1) for line in header.splitlines() if ':' in line)
    assert 'Meters / 1000' in h['Data units']
    width,height=int(h['Number of columns']),int(h['Number of rows'])
    transform=from_origin(float(h['Minimum x-axis coordinate']),float(h['Maximum y-axis coordinate']),float(h['X-axis resolution']),float(h['Y-axis resolution']))
    arr=np.frombuffer(gzip.decompress(tf.extractfile(name.replace('.txt.gz','.dat.gz')).read()),dtype='>i2').reshape(height,width)
    bounds=(-113.5,39.5,-110.0,43.0)
    w=rasterio.windows.from_bounds(*bounds,transform=transform).round_offsets().round_lengths()
    sub=arr[int(w.row_off):int(w.row_off+w.height),int(w.col_off):int(w.col_off+w.width)].astype('int16')
    assert sub.max()>0 and sub.min()>=-9999
    file=f'snow-{year}.tif'
    with rasterio.open(OUT/file,'w',driver='COG',height=sub.shape[0],width=sub.shape[1],count=1,dtype='int16',crs='EPSG:4326',transform=window_transform(w,transform),nodata=-9999,compress='DEFLATE',overview_resampling='nearest') as dst:dst.write(sub,1)
    record(file,url,'NOAA NOHRSC / NSIDC SNODAS G02158',
           'Modeled snow water equivalent in millimeters; water stored as snow, not snow depth or future lake inflow',
           ['Selected product 11034, decoded big-endian signed 16-bit values; source units meters/1000 = millimeters',
            'Cropped native 30-arcsecond WGS84 grid to [-113.5,39.5,-110,43]; region includes land outside the lake watershed',
            'Wrote lossless COG with nearest-neighbor overviews, retained -9999 no-data'],f'{year}-04-01',f'{year}-04-01','Public Domain')

manifest=dict(accessedAt=a.accessed,assets=assets,inputs=inputs,chlorophyllGroups=groups,
              limitations=['No eBird rasters: access and redistribution terms not cleared.',
                           'No OpenET extracts: account/API access not supplied.',
                           'No gridded chlorophyll: daily station workbook column says GPP (mgO2/Ld), conflicting with repository description; use field measurements instead.',
                           'No local salinity time series or source-attributed dust event data bundled. Refer to published monitoring and evidence.',
                           'No causal attribution is inferred by overlapping layers with different dates.'])
(OUT/'evidence.json').write_text(json.dumps(manifest,indent=2)+'\n')
# Compile-time metadata avoids filesystem reads during schema/catalog imports.
(ROOT/'apps/local-service/src/greatSaltLakeEvidence.ts').write_text('// Generated by scripts/prepare-great-salt-lake.py; do not edit.\nexport const lakeEvidence = '+json.dumps({k:v for k,v in manifest.items() if k!='inputs'},indent=2)+' as const;\n')
print(f'Prepared {len(assets)} assets: '+', '.join(x['file'] for x in assets))
