"""Build shared, irregular boundaries in camera pixels."""
import json, math, random
from shapely import Polygon, MultiPoint, voronoi_polygons, Point
from PIL import Image, ImageDraw
random.seed(117)
rows=json.load(open('preview/public/war/markets.json'))
coast=Polygon([(21,109),(55,93),(56,42),(102,20),(130,38),(176,4),(226,11),(244,37),(299,23),(334,57),(312,82),(369,108),(381,160),(353,175),(384,212),(365,253),(383,314),(351,342),(347,384),(311,416),(282,431),(304,464),(262,496),(224,479),(172,494),(122,474),(129,439),(68,424),(40,387),(63,362),(14,343),(7,295),(31,261),(6,231),(12,194),(39,178),(9,143)])
cells=voronoi_polygons(MultiPoint([(r['x'],r['y']) for r in rows]),ordered=True)
mask=Image.new('L',(1170,1500))
for i,(r,c) in enumerate(zip(rows,cells.geoms),1):
    p=c.intersection(coast).segmentize(4)
    def warp(x,y):
        return (x+4*math.sin(y*.13)+2*math.sin(x*.41+y*.29)+math.cos(y),y+4*math.sin(x*.14)+2*math.cos(y*.38+x*.31)+math.sin(x))
    shape=Polygon([warp(*v) for v in p.exterior.coords]).buffer(-.9,join_style='round',quad_segs=2).simplify(.65)
    if shape.geom_type!='Polygon': shape=max(shape.geoms,key=lambda g:g.area)
    assert shape.contains(Point(r['x'],r['y']))
    r['edge']=list(shape.exterior.coords)[:-1][::-1]
    ImageDraw.Draw(mask).polygon([(round(x*3),round(y*3)) for x,y in r['edge']],i)
mask.save('.build/mask.png')
json.dump(rows,open('.build/coast.json','w'))
assert {value for count,value in mask.getcolors()} == set(range(21))
for i,r in enumerate(rows,1):
    assert r['id']==f'market-{i:03}' and mask.getpixel((3*r['x'],3*r['y']))==i
