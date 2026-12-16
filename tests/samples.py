from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys
texts=['城市的夜晚很安静','我们下周一起吃饭','昨天看完了一本书','下午三点在车站见','门口有一只小猫','请把窗户关好','明早记得带雨伞','公园里的花开了','今晚回家做饭','天气很好适合散步','早点休息晚安','春天到了去看海']
hold=['山上的风有点大','午饭以后去图书馆','就在路口等我吧','刚到办公室开会','今天买了新鞋子','周日去看电影吗','小朋友在画画','你准备什么时候出发','请先检查一下地址','我正在回家的路上','我们一起去旅行','窗外下着小雨']
tag=sys.argv[1];test=tag=='hold'
with open(tag+'.tsv','w',encoding='utf8') as f:
 for j,s in enumerate(hold if test else texts):
  size,k=[(16,4),(18,5),(20,5),(21,7),(24,6),(18,7),(22,5),(20,4),(24,7),(21,6),(18,4),(24,8)][j]
  face=['msyh.ttc','simsun.ttc','simhei.ttf'][(j+j//3+test)%3]
  bg=[238,250,242][j%3];a=Image.new('L',(k*72,k*15),bg)
  font=ImageFont.truetype('C:/Windows/Fonts/'+face,size)
  ImageDraw.Draw(a).text((k*4+(j*3+test)%k,k*4+(j+test)%k),s,font=font,fill=20+7*(j%4))
  name=tag+str(j)+'.png'
  a.resize((72,15),Image.Resampling.BOX).resize(a.size,Image.Resampling.NEAREST).crop((j%k+1,2,a.width,a.height)).convert('RGB').save(name)
  print(name,s,face,size,k,sep='\t',file=f)
