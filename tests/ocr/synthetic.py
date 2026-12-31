from PIL import Image, ImageFont, ImageDraw
f='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
for k in ['G18','A18','G01','M17','H16','I02','Z01','T05','S18','G19','C04','N15','F13','E21','Y04']:
 for stack in range(3):
  img=Image.new('L',(240,240) if stack else (260,130),255)
  d=ImageDraw.Draw(img)
  if stack==2: d.ellipse((0,0,239,239),outline=120,width=21)
  if stack:
   d.text((120,74),k[0],font=ImageFont.truetype(f,85),fill=0,anchor='mm')
   d.text((120,154),k[1:],font=ImageFont.truetype(f,85),fill=0,anchor='mm')
  else: d.text((130,60),k,font=ImageFont.truetype(f,91),fill=0,anchor='mm')
  img.save(f'{k}_{stack}.pgm')
  img.save(f'{k}_{stack}.png')
