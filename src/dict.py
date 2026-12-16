import sys,collections,math,struct
d=collections.Counter()
for row in open("dict.txt",encoding="utf8"):
 s,f,*_=row.split()
 if not all(0x4e00<=ord(c)<=0x9fff for c in s): continue
 for c in s:d[c]+=int(f)
 for a,b in zip(s,s[1:]):d[a+b]+=int(f)
with open(sys.argv[1],'wb') as out:
 for k,v in d.items():
  if len(k)==1 or v>=5: out.write(struct.pack('<HHI',ord(k[0]),ord(k[1]) if len(k)>1 else 0,v))
