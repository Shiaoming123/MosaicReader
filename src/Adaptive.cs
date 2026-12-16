using System;
using System.Linq;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.IO;
#if PORTABLE
using SkiaSharp;
using Bitmap=SkiaSharp.SKBitmap;
#else
using System.Drawing;
using System.Windows.Forms;
#endif
using System.Threading.Tasks;

[assembly:DefaultDllImportSearchPaths(DllImportSearchPath.AssemblyDirectory|DllImportSearchPath.System32)]
partial class Engine {
#if PORTABLE
 readonly List<SKTypeface> fonts=new List<SKTypeface>();
 void LoadFonts(){
  void Add(SKTypeface face){
   if(face==null)return;
   if(face.GetGlyph('中')==0||fonts.Any(f=>f.FamilyName==face.FamilyName)){face.Dispose();return;}
   fonts.Add(face);
  }
  string path=Environment.GetEnvironmentVariable("MOSAIC_FONT");
  if(!string.IsNullOrWhiteSpace(path)){
   Add(SKTypeface.FromFile(path));
   if(fonts.Count==0)throw new IOException("Invalid Chinese font / 无法载入中文字体: "+path);
   return;
  }
  if(OperatingSystem.IsMacOS()){
   Add(SKTypeface.FromFamilyName("PingFang SC"));
   Add(SKTypeface.FromFamilyName("Songti SC"));
   Add(SKTypeface.FromFamilyName("Heiti SC"));
  }else{
   foreach(string dir in new[]{"/usr/share/fonts/opentype/noto","/usr/share/fonts/noto-cjk","/usr/share/fonts/google-noto-cjk"}){
    foreach(string name in new[]{"NotoSansCJK-Regular.ttc","NotoSerifCJK-Regular.ttc"}){
     string file=Path.Combine(dir,name);
     if(File.Exists(file))Add(SKTypeface.FromFile(file,2)); // Simplified Chinese
    }
   }
   if(fonts.Count==0)Add(SKTypeface.FromFamilyName("Noto Sans CJK SC"));
  }
  if(fonts.Count==0)throw new IOException("Install a Chinese font (fonts-noto-cjk) or set MOSAIC_FONT / 请安装中文字体或设置 MOSAIC_FONT");
 }
 string ModelName(int font,int size){return fonts[font].FamilyName+" "+size+" px Skia";}
#else
 string ModelName(int font,int size){return labels[font%3]+" "+size+" px "+(font>=3?"GDI":"FT");}
 // FreeType 2 Win64 ABI. Read grayscale bitmaps from installed fonts only.
 class Face:IDisposable{
  [DllImport("freetype.dll")]static extern int FT_Init_FreeType(out IntPtr lib);
  [DllImport("freetype.dll")]static extern int FT_New_Face(IntPtr lib,string path,int i,out IntPtr face);
  [DllImport("freetype.dll")]static extern int FT_Set_Pixel_Sizes(IntPtr face,uint x,uint y);
  [DllImport("freetype.dll")]static extern int FT_Load_Char(IntPtr face,uint code,int flags);
  [DllImport("freetype.dll")]static extern int FT_Done_Face(IntPtr face);
  [DllImport("freetype.dll")]static extern int FT_Done_FreeType(IntPtr lib);
  IntPtr lib,face;
  public Face(string path,int size){
   if(IntPtr.Size!=8||FT_Init_FreeType(out lib)!=0||FT_New_Face(lib,path,0,out face)!=0||FT_Set_Pixel_Sizes(face,0,(uint)size)!=0){Dispose();throw new Exception("无法载入本机字体");}
  }
  public void Dispose(){if(face!=IntPtr.Zero)FT_Done_Face(face);if(lib!=IntPtr.Zero)FT_Done_FreeType(lib);}
  public int[] Render(char c,int size){
   var a=new int[33*33];
   if(FT_Load_Char(face,c,4)!=0)return a;
   var slot=Marshal.ReadIntPtr(face,120);
   int h=Marshal.ReadInt32(slot,104),w=Marshal.ReadInt32(slot,108),pitch=Marshal.ReadInt32(slot,112),x=Marshal.ReadInt32(slot,144),y=size-Marshal.ReadInt32(slot,148);
   var ptr=Marshal.ReadIntPtr(slot,120);int mode=Marshal.ReadByte(slot,130);
   if(h<1||w<1||h>40||w>40||ptr==IntPtr.Zero)return a;
   for(int j=0;j<h;j++)for(int i=0;i<w;i++){
    if(i+x<0||i+x>=size||j+y<0||j+y>=32)continue;
    a[(j+y+1)*33+i+x+1]=mode==1?((Marshal.ReadByte(ptr,j*pitch+i/8)>>(7-i%8))&1)*255:Marshal.ReadByte(ptr,j*pitch+i);}
   for(int j=1;j<=32;j++){int sum=0;for(int i=1;i<=32;i++){sum+=a[j*33+i];a[j*33+i]=sum+a[j*33+i-33];}}
   return a;
  }
 }
 // Keep the native rasterizer separate: Windows hinting can shift entire strokes.
 class WindowsFace:IDisposable {
  [DllImport("gdi32.dll")]static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [DllImport("gdi32.dll")]static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")]static extern bool DeleteObject(IntPtr obj);
  [DllImport("gdi32.dll")]static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
  [DllImport("gdi32.dll")]static extern IntPtr CreateDIBSection(IntPtr dc,int[] info,uint usage,out IntPtr data,IntPtr file,uint offset);
  [DllImport("gdi32.dll",CharSet=CharSet.Unicode)]static extern bool ExtTextOut(IntPtr dc,int x,int y,int options,IntPtr rect,string str,int len,int[] advances);
  [DllImport("gdi32.dll")]static extern bool GdiFlush();
  IntPtr dc,font,bmp,bits,oldF,oldB;
  int shift;byte[] buffer=new byte[32*40*4*128];
  public WindowsFace(int f,int n){
   shift=f==0?n/7:0;dc=CreateCompatibleDC(IntPtr.Zero);
   using(var managed=new Font(new[]{"Microsoft YaHei","SimSun","SimHei"}[f],n,FontStyle.Regular,GraphicsUnit.Pixel))font=managed.ToHfont();
   bmp=CreateDIBSection(dc,new[]{40,32*128,-40,2097153,0,0,0,0,0,0},0,out bits,IntPtr.Zero,0);
   if(font==IntPtr.Zero||bmp==IntPtr.Zero||dc==IntPtr.Zero){Dispose();throw new Exception("GDI initialization failed");}
   for(int q=0;q<buffer.Length;q++)buffer[q]=255;Marshal.Copy(buffer,0,bits,buffer.Length);oldB=SelectObject(dc,bmp);oldF=SelectObject(dc,font);
  }
  public void Batch(string chars,int[][] output){
   for(int start=0;start<output.Length;start+=128){
    int n=Math.Min(128,output.Length-start);
    ExtTextOut(dc,2,0,0,IntPtr.Zero,chars.Substring(start,n),n,Enumerable.Repeat(32,n).ToArray());
    GdiFlush();Marshal.Copy(bits,buffer,0,buffer.Length);
    for(int i=0;i<n;i++)output[start+i]=Render(i);
   }
  }
  int[] Render(int tile){
   int[] a=new int[1089];
   // Integral columns beyond the nominal font size must remain valid for wider advances.
   for(int j=0;j<32;j++){int sum=0;for(int i=0;i<32;i++){
    int pos=((j+shift)*4096+32*tile+i+2)*4;
    if(i<30)sum+=255-buffer[pos+1];
    a[(j+1)*33+i+1]=sum+a[j*33+i+1];}}
   return a;}
  public void Dispose(){SelectObject(dc,oldB);SelectObject(dc,oldF);DeleteObject(bmp);DeleteObject(font);DeleteDC(dc);}
 }
 static string[] faces={"msyh.ttc","simsun.ttc","simhei.ttf"};
 static string[] labels={"微软雅黑","宋体","黑体"};
#endif
 class Band{public int x,y,k,h,w,bg;public int[] values;}
 class Model{
  public int font,size,advance,x,y,n;public double cost,ink;
  public Band b;public int[][] shapes;
 }
 static List<Band> Bands(Pixels p,int k){
  int a,b,ox=p.Phase(k,false,out a),oy=p.Phase(k,true,out b);
  int cols=(p.w-ox)/k,rows=(p.h-oy)/k;
  var hist=new int[256];var values=new int[cols*rows];
  for(int i=0;i<cols*rows;i++){
   int x=ox+i%cols*k,y=oy+i/cols*k,c=p.At(x+k/2,y+k/2);
   if(c!=p.At(x,y)||c!=p.At(x+k-1,y+k-1)||c!=p.At(x+k-1,y)||c!=p.At(x,y+k-1)){values[i]=-1;continue;}
   hist[c]++;values[i]=c;}
  int bg=Enumerable.Range(185,71).OrderByDescending(i=>hist[i]).First();
  if(bg>=250){int bubble=Enumerable.Range(185,65).OrderByDescending(i=>hist[i]).First();
   if(hist[bubble]>=Math.Max(16,hist[bg]/30))bg=bubble;}
  var result=new List<Band>();int first=-1,L=cols,R=0;
  var rowBg=new int[rows];
  for(int r=0;r<rows;r++){
   var counts=new int[256];
   for(int i=0;i<cols;i++)if(values[r*cols+i]>=185)counts[values[r*cols+i]]++;
   rowBg[r]=Enumerable.Range(185,71).OrderByDescending(i=>counts[i]).First();
   if(rowBg[r]>=250){int secondary=Enumerable.Range(185,65).OrderByDescending(i=>counts[i]).First();
    if(counts[secondary]>=Math.Max(4,cols/8))rowBg[r]=secondary;else rowBg[r]=bg;}
  }
  for(int r=0;r<=rows;r++){
   int cnt=0,l=cols,u=0;
   if(r<rows)for(int i=0;i<cols;i++){int v=values[r*cols+i];if(v>=0&&rowBg[r]-v>=3&&rowBg[r]-v<225){l=Math.Min(i,l);u=i;cnt++;}}
   if(cnt>=2){if(first<0)first=r;L=Math.Min(L,l);R=Math.Max(R,u);continue;}
   if(first<0)continue;
   int w=R-L+1,h=r-first;
   if(h>=2&&h*k<=40&&w*k>=27&&w*k<=1250){
    int localBg=rowBg.Skip(first).Take(h).GroupBy(v=>v).OrderByDescending(g=>g.Count()).First().Key;
    var band=new Band{x=ox+k*L,y=oy+first*k,w=w,h=h,k=k,bg=localBg,values=new int[w*h]};
    for(int i=0;i<w*h;i++){int v=values[(first+i/w)*cols+L+i%w];band.values[i]=v<0?0:Math.Max(0,localBg-v);}
    result.Add(band);}
   first=-1;L=cols;R=0;
  }
  return result;
 }
 static int Grid(Pixels p){
  var x=new int[13,13];var y=new int[13,13];
  for(int j=0;j<p.h;j++){int last=0;for(int i=1;i<p.w;i++){int z=j*p.w+i;if(p.p[z]==p.p[z-1])continue;
   int k=i-last;if(last>0&&k>=3&&k<=12)x[k,i%k]++;last=i;}}
  for(int i=0;i<p.w;i++){int last=0;for(int j=1;j<p.h;j++){int z=j*p.w+i;if(p.p[z]==p.p[z-p.w])continue;
   int k=j-last;if(last>0&&k>=3&&k<=12)y[k,j%k]++;last=j;}}
  int best=0,score=12;for(int k=3;k<=12;k++)for(int i=0;i<k;i++)for(int j=0;j<k;j++){
   int s=Math.Min(x[k,i],y[k,j]);if(s>score){score=s;best=k;}}
  return best;
 }
 // One glyph may land in two partial columns shared with its neighbours.
 class Slice{
  public int start,end,len;public int[] target,tl,tr,bl,br,weight;
  public Slice(Model m,int pos){
   var b=m.b;int k=b.k,x=m.x+pos*m.advance;
   start=Math.Max(0,(x+k)/k-1);end=Math.Min(b.w-1,(x+m.advance-1)/k);
   len=(end-start+1)*b.h;
   target=new int[len];tl=new int[len];tr=new int[len];bl=new int[len];br=new int[len];weight=new int[len];
   for(int i=0;i<len;i++){
    int col=i/b.h+start,r=i%b.h;
    int left=Math.Max(0,col*k-x),right=Math.Min(m.advance,(col+1)*k-x);
    int top=Math.Max(0,Math.Min(32,r*k-m.y))*33,bot=Math.Max(0,Math.Min(32,(r+1)*k-m.y))*33;
    tl[i]=top+left;tr[i]=top+right;bl[i]=bot+left;br[i]=bot+right;
    int w=(pos==0&&col==start)||(pos==m.n-1&&col==end)?k:right-left;
    weight[i]=w;target[i]=b.values[r*b.w+col]*w/k;
   }
  }
  public int Sum(int[] a,int i){return a[br[i]]-a[tr[i]]-a[bl[i]]+a[tl[i]];}
  public double Score(int[] a,double factor,int k,double cap){
   double total=0;
   for(int i=0;i<len;i++){double e=Sum(a,i)*factor-target[i];total+=e*e*(weight[i]==k?1:.25);if(total>=cap)break;}
   return total;
  }
 }
#if PORTABLE
 int[][] Shapes(int font,int size,int n){
  var result=new int[n][];
  using var bitmap=new SKBitmap(32,32,SKColorType.Bgra8888,SKAlphaType.Premul);
  using var canvas=new SKCanvas(bitmap);
  using var paint=new SKPaint{Typeface=fonts[font],TextSize=size,IsAntialias=true,Color=SKColors.Black};
  for(int i=0;i<n;i++){
   canvas.Clear(SKColors.Transparent);
   canvas.DrawText(letters[i].ToString(),0,size,paint);
   var pixels=bitmap.GetPixelSpan();
   var a=result[i]=new int[33*33];
   for(int y=0;y<32;y++){
    int sum=0;
    for(int x=0;x<32;x++){
     sum+=pixels[(y*32+x)*4+3];
     a[(y+1)*33+x+1]=sum+a[y*33+x+1];
    }
   }
  }
  return result;
 }
#else
 string FontPath(int f){return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Fonts),faces[f]);}
 readonly Dictionary<int,int[][]> shapeCache=new Dictionary<int,int[][]>();
 int[][] Shapes(int font,int size,int n){
  if(n>350)return MakeShapes(font,size,n);
  int key=font*100+size;int[][] cached;
  lock(shapeCache)if(shapeCache.TryGetValue(key,out cached))return cached;
  var result=MakeShapes(font,size,n);
  lock(shapeCache){if(shapeCache.Count>=16)shapeCache.Clear();shapeCache[key]=result;}
  return result;}
 int[][] MakeShapes(int font,int size,int n){
  var g=new int[n][];if(font>=3){using(var win=new WindowsFace(font-3,size))win.Batch(letters,g);return g;}using(var face=new Face(FontPath(font),size)){
   for(int i=0;i<n;i++)g[i]=face.Render(letters[i],size);}
  return g;}
#endif
 double Rough(Model m,int count,int samples){
  double sum=0;int k=m.b.k;
  double factor=m.ink/(255*k*k);
  for(int j=0;j<samples;j++){
   int pos=j*(m.n-1)/(samples-1);
   var s=new Slice(m,pos);double min=1e9;
   for(int i=0;i<count;i++){double v=s.Score(m.shapes[i],factor,k,min);if(v<min)min=v;}
   sum+=Math.Sqrt(min/s.len);}
  return sum/samples;
 }
 List<Model> Guess(Band b,int mode){
  var all=new List<Model>();int k=b.k;
  var tasks=new List<int>();
  for(int size=16;size<=24;size++){
   int n=(b.w*k)/size;
   if(size<2*k||size>b.h*k+4||size<(b.h-2)*k-1)continue;
   if(!Enumerable.Range(Math.Max(2,n-1),3).Any(i=>i>=2&&Math.Abs(b.w*k-i*size-k)<=k+4))continue;
#if PORTABLE
   for(int f=0;f<fonts.Count;f++)tasks.Add(f*100+size);
#else
   for(int f=0;f<3;f++)if(File.Exists(FontPath(f)))tasks.Add((f+mode)*100+size);
#endif
  }
  Parallel.ForEach(tasks,new ParallelOptions{MaxDegreeOfParallelism=4},id=>{
   int f=id/100,size=id%100;
   int advance=size;
#if !PORTABLE
   // GDI can round odd pixel sizes to an even full-width advance.
   if(f>=3)using(var font=new Font(new[]{"Microsoft YaHei","SimSun","SimHei"}[f-3],size,FontStyle.Regular,GraphicsUnit.Pixel))
   using(var bitmap=new Bitmap(1,1))using(var graphics=Graphics.FromImage(bitmap))
    advance=TextRenderer.MeasureText(graphics,"国",font,Size.Empty,TextFormatFlags.NoPadding).Width;
#endif
   var shapes=Shapes(f,size,350);var local=new List<Model>();
   for(int n=Math.Max(2,(b.w*k-2*k-3)/advance);n*advance<=b.w*k+4;n++){
    int gap=b.w*k-n*advance;
    for(int x=Math.Max(-2,gap-k-2);x<=Math.Min(k,gap+2);x++)
    for(int y=-size/3;y<=b.h*k-size+1;y++){
     var m=new Model{font=f,size=size,advance=advance,x=x,y=y,n=n,b=b,shapes=shapes,ink=214};
     m.cost=Rough(m,350,Math.Min(5,n));local.Add(m);}
   }
   lock(all)all.AddRange(local.OrderBy(m=>m.cost).Take(5));
  });
  return all.OrderBy(m=>m.cost).ThenBy(m=>m.font).ThenBy(m=>m.size).Take(12).ToList();
 }
 class Pick{public int id;public double cost,total;public Pick prev;public double[] pixels;}
 double Fit(Model m,out Line line){
  var b=m.b;int k=b.k;
  var slices=Enumerable.Range(0,m.n).Select(i=>new Slice(m,i)).ToArray();
  Pick[] path=new Pick[m.n];double[] predicted=new double[b.values.Length];
  line=new Line{x=b.x+m.x,y=b.y,n=m.n,rows=b.h,bg=b.bg,step=m.advance,grid=k,model=ModelName(m.font,m.size)};
  double sse=0;
  for(int pass=0;pass<2;pass++){
   Array.Clear(predicted,0,predicted.Length);line.options.Clear();line.raw="";
   Pick[] last=null;
   for(int j=0;j<m.n;j++){
    var s=slices[j];int N=64;
    int[] ids=new int[N+1];double[] best=new double[N+1];double factor=m.ink/(255*k*k);
    for(int id=0;id<letters.Length;id++){
     int q=Math.Min(N,id);double max=q==N?best[N-1]:1e12;
     double v=s.Score(m.shapes[id],factor,k,max);if(v>=max)continue;
     while(q>0&&v<best[q-1]){ids[q]=ids[q-1];best[q]=best[q-1];q--;}
     best[q]=v;ids[q]=id;
    }
    var cur=new Pick[N];bool overlap=j>0&&s.start==slices[j-1].end;
    for(int i=0;i<N;i++){
     int id=ids[i];var c=cur[i]=new Pick{id=id,pixels=new double[s.len]};
     for(int z=0;z<s.len;z++){
      double val=c.pixels[z]=s.Sum(m.shapes[id],z)*factor;
      double d=val-b.values[z%b.h*b.w+z/b.h+s.start];c.cost+=d*d;}
     c.total=c.cost-1.4*Prior(id);if(j==0)continue;
     double low=double.MaxValue;
     foreach(var a in last){
      double cost=a.total-3*Pair(a.id,id);
      if(overlap)for(int r=0;r<b.h;r++){
       double t=b.values[r*b.w+s.start];cost+=2*a.pixels[a.pixels.Length-b.h+r]*c.pixels[r]-t*t;}
      if(cost<low){low=cost;c.prev=a;}
     }c.total+=low;
    }
    line.options.Add(new string(ids.Take(10).Select(i=>letters[i]).ToArray()));line.raw+=letters[ids[0]];last=cur;
   }
   var win=last.OrderBy(c=>c.total).First();
   for(int j=m.n-1;j>=0;j--){
    path[j]=win;for(int z=0;z<win.pixels.Length;z++)predicted[z%b.h*b.w+z/b.h+slices[j].start]+=win.pixels[z];win=win.prev;}
   double xy=0,xx=0;sse=0;
   for(int i=0;i<predicted.Length;i++){double v=predicted[i];xy+=v*b.values[i];xx+=v*v;sse+=(v-b.values[i])*(v-b.values[i]);}
   if(pass==0)m.ink=Math.Min(255,Math.Max(140,m.ink*xy/Math.Max(1,xx)));
  }
  line.ink=(int)m.ink;line.dy=m.y;line.error=Math.Sqrt(sse/b.values.Length);
  line.text=new string(path.Select(c=>letters[c.id]).ToArray());
  for(int j=0;j<m.n;j++)line.detail+=(j+1).ToString("D2")+"  "+line.text[j]+"    "+line.options[j]+Environment.NewLine;
  return line.error;
 }
 IEnumerable<List<Model>> Candidates(Band b){
  var first=Guess(b,0);
#if PORTABLE
  yield return first;
#else
  // Interleave the most promising FreeType and GDI matches, then the remainder.
  yield return first.Take(1).ToList();
  var second=Guess(b,3);
  yield return second.Take(1).ToList();
  yield return first.Skip(1).Concat(second.Skip(1)).ToList();
#endif
 }
 Line Solve(Band b){
  Line winner=null;
  foreach(var candidates in Candidates(b)){
   foreach(var group in candidates.GroupBy(m=>m.font*100+m.size)){
    var g=Shapes(group.Key/100,group.Key%100,letters.Length);
    foreach(var m in group){
     m.shapes=g;Line line;Fit(m,out line);m.shapes=null;
     if(winner==null||line.error<winner.error)winner=line;
     if(winner.error<.8)return winner;
    }
   }
  }
  return winner;
 }
 public List<Line> Run(Bitmap bitmap,int size=7){
  var p=new Pixels(bitmap);int k=Grid(p);
#if PORTABLE
  if(k<3||k>8)return new List<Line>();
#else
  if(k==0)return new List<Line>();
  if(k<3||k>8)return new List<Line>{new Line{coarse=true,text="色块过大，无法可靠区分文字。"}};
  var legacy=k==7?Legacy(bitmap,7):new List<Line>();
  if(legacy.Count>0&&legacy.All(l=>!l.coarse&&l.error<3.6))return legacy;
#endif
  var bands=Bands(p,k);
  if(bands.Count==0||bands.Count>16)return new List<Line>();
  var found=new List<Line>();
  foreach(var band in bands){
   var l=Solve(band);
   if(l!=null&&l.error<3)found.Add(l);
  }
  if(found.Count==0)return new List<Line>();
  if(found.Count!=bands.Count)foreach(var l in found)l.detail="Partial result / 部分行未识别"+Environment.NewLine+l.detail;
  return found;
 }
}
