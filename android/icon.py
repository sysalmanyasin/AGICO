# Draws the app icon into res/. Needs Pillow.
import os
from PIL import Image,ImageDraw
for p in ('res/mipmap-xxxhdpi','res/mipmap-anydpi-v26','res/values'):os.makedirs(p,exist_ok=True)
def art(bg):
    S=1728;im=Image.new('RGBA',(S,S),bg);d=ImageDraw.Draw(im)
    # a claim slip with a pharmacy cross, stamped with a tick
    d.rounded_rectangle((540,430,1140,1230),70,fill='#FFFFFF')
    d.rounded_rectangle((780,540,900,860),30,fill='#12836A');d.rounded_rectangle((680,640,1000,760),30,fill='#12836A')
    for y,x in((950,1020),(1060,920)):d.rounded_rectangle((660,y,x,y+48),24,fill='#B9D5CC')
    d.ellipse((920,960,1300,1340),fill='#F2B84B',outline='#0F3D3E',width=36)
    d.line((1015,1150,1085,1220,1210,1085),fill='#0F3D3E',width=56,joint='curve')
    return im
art((0,0,0,0)).resize((432,432),Image.LANCZOS).save('res/mipmap-xxxhdpi/fg.png')
art('#0F3D3E').crop((288,288,1440,1440)).resize((192,192),Image.LANCZOS).save('res/mipmap-xxxhdpi/icon.png')
open('res/values/c.xml','w').write('<resources><color name="bg">#0F3D3E</color></resources>')
open('res/mipmap-anydpi-v26/icon.xml','w').write('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/bg"/><foreground android:drawable="@mipmap/fg"/></adaptive-icon>')
