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
 internal void PrepareScript(){
  if(configuredScript==RecognitionScript&&fonts.Count>0)return;
  ConfigureScript();
  foreach(var old in fonts)old.Dispose();
  fonts.Clear();
  var (probe,region,index)=RecognitionScript switch{
   "tw"=>('圖',"TC",3),"ja"=>('あ',"JP",0),"ko"=>('한',"KR",1),
   "latin"=>('M',"",0),_=>('中',"SC",2)
  };
  void Add(SKTypeface face){
   if(face==null)return;
   if(face.GetGlyph(probe)==0||fonts.Any(f=>f.FamilyName==face.FamilyName)){face.Dispose();return;}
   fonts.Add(face);
  }
  string path=Environment.GetEnvironmentVariable("MOSAIC_FONT");
  if(!string.IsNullOrWhiteSpace(path)){
   Add(SKTypeface.FromFile(path));
   if(fonts.Count==0)throw new IOException("Invalid font for "+RecognitionScript+" / 无法载入指定字体: "+path);
   return;
  }
  if(RecognitionScript=="latin"){
   Add(SKTypeface.FromFamilyName(OperatingSystem.IsMacOS()?"Menlo":"DejaVu Sans Mono"));
   if(fonts.Count==0)Add(SKTypeface.FromFamilyName("monospace"));
  }else if(OperatingSystem.IsMacOS()){
   if(RecognitionScript=="ja")Add(SKTypeface.FromFamilyName("Hiragino Sans"));
   else if(RecognitionScript=="ko")Add(SKTypeface.FromFamilyName("Apple SD Gothic Neo"));
   else {
    Add(SKTypeface.FromFamilyName("PingFang "+region));
    Add(SKTypeface.FromFamilyName("Songti "+region));
    Add(SKTypeface.FromFamilyName("Heiti "+region));
   }
  }else{
   foreach(string dir in new[]{"/usr/share/fonts/opentype/noto","/usr/share/fonts/noto-cjk","/usr/share/fonts/google-noto-cjk"}){
    foreach(string name in new[]{"NotoSansCJK-Regular.ttc","NotoSerifCJK-Regular.ttc"}){
     string file=Path.Combine(dir,name);
     if(File.Exists(file))Add(SKTypeface.FromFile(file,index));
    }
   }
   if(fonts.Count==0)Add(SKTypeface.FromFamilyName("Noto Sans CJK "+region));
  }
  if(fonts.Count==0)throw new IOException("Install fonts for "+RecognitionScript+" or set MOSAIC_FONT / 请安装对应字体或设置 MOSAIC_FONT");
 }
 string ModelName(int font,int size){return fonts[font].FamilyName+" "+size+" px Skia";}
#else
 string ModelName(int font,int size){return labels[font%faces.Length]+" "+size+" px "+(font>=faces.Length?"GDI":"FT");}
 // FreeType 2 Win64 ABI. Read grayscale bitmaps from installed fonts only.
 class Face:IDisposable{
  [DllImport("freetype.dll")]static extern int FT_Init_FreeType(out IntPtr lib);
  [DllImport("freetype.dll")]static extern int FT_New_Face(IntPtr lib,string path,int i,out IntPtr face);
  [DllImport("freetype.dll")]static extern int FT_Set_Pixel_Sizes(IntPtr face,uint x,uint y);
  [DllImport("freetype.dll")]static extern uint FT_Get_Char_Index(IntPtr face,uint code);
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
   if(FT_Get_Char_Index(face,c)==0||FT_Load_Char(face,c,4)!=0)return a;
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
  [DllImport("gdi32.dll",CharSet=CharSet.Unicode,EntryPoint="GetGlyphIndicesW")]static extern uint GetGlyphIndices(IntPtr dc,string chars,int count,ushort[] glyphs,uint flags);
  IntPtr dc,font,bmp,bits,oldF,oldB;
  int shift;byte[] buffer=new byte[32*40*4*128];
  public WindowsFace(int f,int n,string family=null){
   shift=f==0&&family==null?n/7:0;dc=CreateCompatibleDC(IntPtr.Zero);
   using(var managed=new Font(family??new[]{"Microsoft YaHei","SimSun","SimHei"}[f],n,FontStyle.Regular,GraphicsUnit.Pixel)){
    if(family!=null&&!string.Equals(managed.FontFamily.GetName(1033),family,StringComparison.OrdinalIgnoreCase)){Dispose();throw new MissingRecognitionFontException(family);}
    font=managed.ToHfont();
   }
   bmp=CreateDIBSection(dc,new[]{40,32*128,-40,2097153,0,0,0,0,0,0},0,out bits,IntPtr.Zero,0);
   if(font==IntPtr.Zero||bmp==IntPtr.Zero||dc==IntPtr.Zero){Dispose();throw new Exception("GDI initialization failed");}
   for(int q=0;q<buffer.Length;q++)buffer[q]=255;Marshal.Copy(buffer,0,bits,buffer.Length);oldB=SelectObject(dc,bmp);oldF=SelectObject(dc,font);
  }
  public void Batch(string chars,int[][] output){
   for(int start=0;start<output.Length;start+=128){
    int n=Math.Min(128,output.Length-start);
    ExtTextOut(dc,2,0,0,IntPtr.Zero,chars.Substring(start,n),n,Enumerable.Repeat(32,n).ToArray());
    GdiFlush();Marshal.Copy(bits,buffer,0,buffer.Length);
    var glyphs=new ushort[n];
    uint status=GetGlyphIndices(dc,chars.Substring(start,n),n,glyphs,1);
    for(int i=0;i<n;i++)output[start+i]=status==uint.MaxValue||glyphs[i]==ushort.MaxValue?new int[1089]:Render(i);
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
 string[] faces={"msyh.ttc","simsun.ttc","simhei.ttf"};
 string[] labels={"微软雅黑","宋体","黑体"};
#endif

 string configuredScript="zh",originalLetters;
 void ConfigureScript(){
  if(originalLetters==null)originalLetters=letters;
  if(RecognitionScript==configuredScript)return;
  var sb=new System.Text.StringBuilder("，。！？、：；「」『』（）…");
  if(RecognitionScript=="zh"){
   letters=originalLetters;
#if !PORTABLE
   faces=new[]{"msyh.ttc","simsun.ttc","simhei.ttf"};labels=new[]{"微软雅黑","宋体","黑体"};
#endif
  }
  else {
   if(RecognitionScript=="latin"){
    sb.Clear();for(int c=32;c<127;c++)sb.Append((char)c);
#if !PORTABLE
    faces=new[]{"consola.ttf","cour.ttf"};labels=new[]{"Consolas","Courier New"};
#endif
   }else if(RecognitionScript=="ko"){
    sb.Append("이그저것나우리는다한글사람대한국어안녕하세요일시고가에지로도있을수의서들합니다좋오내음날랑해정시다자모이야기오늘날씨도서관편문열않없");
    for(int c=0xac00;c<=0xd7a3;c++)sb.Append((char)c);
#if !PORTABLE
    faces=new[]{"malgun.ttf"};labels=new[]{"Malgun Gothic"};
#endif
   }else{
    bool ja=RecognitionScript=="ja";
    if(!ja&&RecognitionScript!="tw")throw new ArgumentException("Unsupported recognition script");
    if(ja)sb.Append("日本人大小中年月日時学校公園花手紙私明行桜開扉前後間駅空気雨山川水木金火土言見聞読書犬猫待来出入今毎電車本");
    if(ja)for(int c=0x3041;c<=0x30fe;c++)sb.Append((char)c);
    var enc=System.Text.Encoding.GetEncoding(ja?932:950);
    for(int hi=ja?0x81:0xa4;hi<=(ja?0xea:0xf9);hi++)for(int lo=0x40;lo<=0xfe;lo++){
     string c=enc.GetString(new byte[]{(byte)hi,(byte)lo});
     if(c.Length==1&&c[0]>=0x4e00&&c[0]<=0x9fff)sb.Append(c);
    }
#if !PORTABLE
    faces=ja?new[]{"YuGothM.ttc","msgothic.ttc"}:new[]{"msjh.ttc"};
    labels=ja?new[]{"Yu Gothic","MS Gothic"}:new[]{"Microsoft JhengHei"};
#endif
   }
   letters=new string(sb.ToString().Distinct().ToArray());
  }
#if !PORTABLE
  shapeCache.Clear();
#endif
  configuredScript=RecognitionScript;
 }
 class Band{public int x,y,k,h,w,bg;public int[] values;}
 class Model{
  public int font,size,advance,x,y,n;public double cost,ink;
#if PORTABLE
  public float pitch;
#endif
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
   var b=m.b;int k=b.k,x=m.x+pos*m.advance,width=m.advance;
#if PORTABLE
   // Round accumulated positions, since Skia can advance by fractional pixels.
   if(m.pitch>0){
    int startX=(int)Math.Floor(pos*m.pitch+.5);
    x=m.x+startX;width=(int)Math.Floor((pos+1)*m.pitch+.5)-startX;
   }
#endif
   start=Math.Max(0,(x+k)/k-1);end=Math.Min(b.w-1,(x+width-1)/k);
   len=(end-start+1)*b.h;
   target=new int[len];tl=new int[len];tr=new int[len];bl=new int[len];br=new int[len];weight=new int[len];
   for(int i=0;i<len;i++){
    int col=i/b.h+start,r=i%b.h;
    int left=Math.Max(0,col*k-x),right=Math.Min(width,(col+1)*k-x);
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
 bool FontAvailable(int index){
  if(!File.Exists(FontPath(index)))return false;
  if(RecognitionScript=="zh")return true;
  try{using(var font=new Font(labels[index],20,FontStyle.Regular,GraphicsUnit.Pixel))return string.Equals(font.FontFamily.GetName(1033),labels[index],StringComparison.OrdinalIgnoreCase);}catch(ArgumentException){return false;}
 }
 void RequireRecognitionFonts(){
  if(!Enumerable.Range(0,faces.Length).Any(FontAvailable))throw new MissingRecognitionFontException(string.Join(" / ",labels));
 }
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
  var g=new int[n][];if(font>=faces.Length){using(var win=new WindowsFace(font-faces.Length,size,RecognitionScript=="zh"?null:labels[font-faces.Length]))win.Batch(letters,g);return g;}using(var face=new Face(FontPath(font),size)){
   for(int i=0;i<n;i++)g[i]=face.Render(letters[i],size);}
  return g;}
#endif
 double Rough(Model m,int count,int samples){
  double sum=0;int k=m.b.k;
  double factor=m.ink/(255*k*k);
  for(int j=0;j<samples;j++){
   int pos=j*(m.n-1)/(samples-1);
   var s=new Slice(m,pos);double min=1e9;
   for(int i=0;i<count;i++){if(letters[i]!=' '&&m.shapes[i][1088]==0)continue;double v=s.Score(m.shapes[i],factor,k,min);if(v<min)min=v;}
   sum+=Math.Sqrt(min/s.len);}
  return sum/samples;
 }
 List<Model> Guess(Band b,int mode){
  var all=new List<Model>();int k=b.k;
  var tasks=new List<int>();
  for(int size=16;size<=24;size++){
   int nominal=RecognitionScript=="latin"?(int)Math.Round(size*.6):size;
   int n=(b.w*k)/nominal;
   // Latin without descenders can occupy just 15 rows at 20 px.
   int heightSlack=4;
#if PORTABLE
   if(RecognitionScript=="latin")heightSlack=size/3;
#endif
   if(size<2*k||size>b.h*k+heightSlack||size<(b.h-2)*k-1)continue;
   if(!Enumerable.Range(Math.Max(2,n-1),3).Any(i=>i>=2&&Math.Abs(b.w*k-i*nominal-k)<=k+(RecognitionScript=="zh"?4:6)))continue;
#if PORTABLE
   for(int f=0;f<fonts.Count;f++)tasks.Add(f*100+size);
#else
   for(int f=0;f<faces.Length;f++)if(FontAvailable(f))tasks.Add((f+mode)*100+size);
#endif
  }
  Parallel.ForEach(tasks,new ParallelOptions{MaxDegreeOfParallelism=4},id=>{
   int f=id/100,size=id%100;
   int advance=size;
#if PORTABLE
   float pitch;
   using(var paint=new SKPaint{Typeface=fonts[f],TextSize=size,IsAntialias=true})
    pitch=Math.Clamp(paint.MeasureText(RecognitionScript=="latin"?"M":RecognitionScript=="ko"?"한":"国"),1,32);
   advance=(int)Math.Round(pitch);
#else
   if(RecognitionScript=="latin")using(var font=new Font(labels[f%faces.Length],size,FontStyle.Regular,GraphicsUnit.Pixel))using(var bmp=new Bitmap(1,1))using(var g=Graphics.FromImage(bmp))advance=TextRenderer.MeasureText(g,"M",font,Size.Empty,TextFormatFlags.NoPadding).Width;
#endif
#if !PORTABLE
   // GDI can round odd pixel sizes to an even full-width advance.
   if(f>=faces.Length)using(var font=new Font(labels[f-faces.Length],size,FontStyle.Regular,GraphicsUnit.Pixel))
   using(var bitmap=new Bitmap(1,1))using(var graphics=Graphics.FromImage(bitmap))
    advance=TextRenderer.MeasureText(graphics,RecognitionScript=="latin"?"M":RecognitionScript=="ko"?"한":"国",font,Size.Empty,TextFormatFlags.NoPadding).Width;
#endif
#if !PORTABLE
   float pitch=advance;
#endif
   int probeCount=Math.Min(350,letters.Length);
   var shapes=Shapes(f,size,probeCount);var local=new List<Model>();
   for(int n=Math.Max(2,(int)((b.w*k-2*k-3)/pitch));n*pitch<=b.w*k+(RecognitionScript=="zh"?4:2*k+4);n++){
    int gap=b.w*k-(int)Math.Floor(n*pitch+.5);
    for(int x=Math.Max(RecognitionScript=="zh"?-2:-k-2,gap-k-2);x<=Math.Min(k,gap+(RecognitionScript=="ja"?k+3:2));x++)
    for(int y=-size/3;y<=b.h*k-size+(RecognitionScript=="zh"?1:7);y++){
     var m=new Model{font=f,size=size,advance=advance,x=x,y=y,n=n,b=b,shapes=shapes,ink=214};
#if PORTABLE
     m.pitch=pitch;
#endif
     m.cost=Rough(m,probeCount,Math.Min(5,n));local.Add(m);}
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
  line=new Line{x=b.x+m.x,y=b.y,n=m.n,rows=b.h,bg=b.bg,step=m.advance,grid=k,fontIndex=m.font,fontSize=m.size,model=ModelName(m.font,m.size)};
  double sse=0;
  for(int pass=0;pass<2;pass++){
   Array.Clear(predicted,0,predicted.Length);line.options.Clear();line.raw="";
   Pick[] last=null;
   for(int j=0;j<m.n;j++){
    var s=slices[j];int N=64;
    int[] ids=new int[N+1];double[] best=new double[N+1];int used=0;double factor=m.ink/(255*k*k);
    for(int id=0;id<letters.Length;id++){
     if(letters[id]!=' '&&m.shapes[id][1088]==0)continue;
     int q=used;double max=q==N?best[N-1]:1e12;
     double v=s.Score(m.shapes[id],factor,k,max);if(v>=max)continue;
     while(q>0&&v<best[q-1]){ids[q]=ids[q-1];best[q]=best[q-1];q--;}
     best[q]=v;ids[q]=id;if(used<N)used++;
    }
    if(used==0){line.error=double.PositiveInfinity;return line.error;}
    var cur=new Pick[used];bool overlap=j>0&&s.start==slices[j-1].end;
    for(int i=0;i<used;i++){
     int id=ids[i];var c=cur[i]=new Pick{id=id,pixels=new double[s.len]};
     for(int z=0;z<s.len;z++){
      double val=c.pixels[z]=s.Sum(m.shapes[id],z)*factor;
      double d=val-b.values[z%b.h*b.w+z/b.h+s.start];c.cost+=d*d;}
     c.total=c.cost-(RecognitionScript=="zh"?1.4*Prior(id):0);if(j==0)continue;
     double low=double.MaxValue;
     foreach(var a in last){
      double cost=a.total-(RecognitionScript=="zh"?3*Pair(a.id,id):0);
      if(overlap)for(int r=0;r<b.h;r++){
       double t=b.values[r*b.w+s.start];cost+=2*a.pixels[a.pixels.Length-b.h+r]*c.pixels[r]-t*t;}
      if(cost<low){low=cost;c.prev=a;}
     }c.total+=low;
    }
    line.options.Add(new string(ids.Take(Math.Min(10,used)).Select(i=>letters[i]).ToArray()));line.raw+=letters[ids[0]];last=cur;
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
  var second=Guess(b,faces.Length);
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
 // A conservative fallback for Hangul words separated by visible blank blocks.
 // Each word still has to pass the ordinary pixel matcher.
 Line SpacedHangul(Band b){
  var existing=ExistingSpacedHangul(b);if(existing!=null)return existing;
  if(RecognitionScript!="ko"||b.k>6)return null;
  var ranges=new List<int[]>();int begin=0;
  for(int col=0;col<b.w;){
   bool empty=true;for(int r=0;r<b.h;r++)if(b.values[r*b.w+col]>2)empty=false;
   if(!empty){col++;continue;}
   int first=col++;while(col<b.w){bool blank=true;for(int r=0;r<b.h;r++)if(b.values[r*b.w+col]>2)blank=false;if(!blank)break;col++;}
   if(first>begin&&col<b.w){ranges.Add(new[]{begin,first});begin=col;}
  }
  ranges.Add(new[]{begin,b.w});if(ranges.Count<2||ranges.Count>16)return null;
  var pieces=new List<Band>();Line anchor=null;
  foreach(var range in ranges){
   int width=range[1]-range[0];
   var piece=new Band{x=b.x+range[0]*b.k,y=b.y,w=width,h=b.h,k=b.k,bg=b.bg,values=new int[width*b.h]};
   for(int r=0;r<b.h;r++)Array.Copy(b.values,r*b.w+range[0],piece.values,r*width,width);
   pieces.Add(piece);if(width*b.k<27||anchor!=null)continue;
   var candidate=Solve(piece);
   if(candidate!=null&&candidate.error<1.5&&candidate.fontIndex>=0&&(anchor==null||candidate.error<anchor.error))anchor=candidate;
  }
  if(anchor==null)return null;
  var shapes=Shapes(anchor.fontIndex,anchor.fontSize,letters.Length);
  var parts=new List<Line>();
  foreach(var piece in pieces){
   Line best=null;int span=piece.w*piece.k,advance=anchor.step,k=piece.k;
   int least=Math.Max(1,(span-2*k-3)/advance),most=Math.Max(least,(span+2*k+advance-1)/advance);
   for(int count=least;count<=Math.Min(64,most);count++)for(int x=-k-2;x<=k+1;x++){
    if(x+(count-1)*advance>span-Math.Max(k,advance/2)||x+count*advance<span-2*k)continue;
    for(int y=anchor.dy-1;y<=anchor.dy+1;y++){
     var model=new Model{font=anchor.fontIndex,size=anchor.fontSize,advance=advance,x=x,y=y,n=count,b=piece,ink=anchor.ink,shapes=shapes};
     Line candidate;Fit(model,out candidate);
     if(candidate.error<2&&(best==null||candidate.error<best.error))best=candidate;
    }
   }
   if(best==null)return null;parts.Add(best);
  }
  var joined=JoinHangul(b,parts,true);
  // This route is only a space recovery path. A continuous line must be
  // accepted by the ordinary matcher instead.
  return joined!=null&&joined.text.IndexOf(' ')>=0?joined:null;
 }
 Line ExistingSpacedHangul(Band b){
  if(RecognitionScript!="ko"||b.k>6)return null;
  var ranges=new List<int[]>();int begin=0;
  for(int col=0;col<b.w;){
   bool empty=true;for(int r=0;r<b.h;r++)if(b.values[r*b.w+col]>2){empty=false;break;}
   if(!empty){col++;continue;}
   int first=col++;
   while(col<b.w){bool blank=true;for(int r=0;r<b.h;r++)if(b.values[r*b.w+col]>2){blank=false;break;}if(!blank)break;col++;}
   if(col-first>=1&&first>begin&&col<b.w){ranges.Add(new[]{begin,first});begin=col;}
  }
  ranges.Add(new[]{begin,b.w});if(ranges.Count<2||ranges.Count>8)return null;
  var parts=new List<Line>();
  foreach(var range in ranges){
   int width=range[1]-range[0];if(width*b.k<27)return null;
   var piece=new Band{x=b.x+range[0]*b.k,y=b.y,w=width,h=b.h,k=b.k,bg=b.bg,values=new int[width*b.h]};
   for(int r=0;r<b.h;r++)Array.Copy(b.values,r*b.w+range[0],piece.values,r*width,width);
   var line=Solve(piece);if(line==null||line.error>=2)return null;
   if(parts.Count>0&&line.step!=parts[0].step)return null;
   parts.Add(line);
  }
  return JoinHangul(b,parts,false);
 }
 Line JoinHangul(Band b,List<Line> parts,bool adjacent){
  var joined=new Line{x=parts[0].x,y=b.y,rows=b.h,bg=b.bg,grid=b.k,step=parts[0].step,fontIndex=parts[0].fontIndex,fontSize=parts[0].fontSize,model=parts[0].model};
  var offsets=new List<int>();double squares=0;int cells=0;
  for(int i=0;i<parts.Count;i++){
   var line=parts[i];
   if(i>0){
    int end=parts[i-1].x+parts[i-1].n*parts[i-1].step;
    int gap=line.x-end;
    if(gap<(adjacent?-1:2)||gap>joined.step*2)return null;
    if(gap>=2){offsets.Add(end-joined.x);joined.text+=" ";joined.raw+=" ";joined.options.Add(" ");}
    else if(!adjacent)return null;
   }
   for(int j=0;j<line.n;j++)offsets.Add(line.x+j*line.step-joined.x);
   joined.text+=line.text;joined.raw+=line.raw;joined.options.AddRange(line.options);
   int count=line.n;squares+=line.error*line.error*count;cells+=count;
  }
  var last=parts[parts.Count-1];offsets.Add(last.x+last.n*last.step-joined.x);
  joined.n=joined.text.Length;joined.offsets=offsets.ToArray();joined.error=Math.Sqrt(squares/Math.Max(1,cells));joined.dy=parts[0].dy;joined.ink=parts[0].ink;
#if !PORTABLE
  if(!VerifySpaced(b,joined))return null;
#endif
  joined.detail="Experimental spaced Hangul / 한글 띄어쓰기 실험"+Environment.NewLine;return joined;
 }
#if !PORTABLE
 bool VerifySpaced(Band b,Line line){
  int size=line.fontSize;if(size<1)return false;
  int width=b.w*b.k+80,height=b.h*b.k+64;
  using(var image=new Bitmap(width,height))
  using(var graphics=Graphics.FromImage(image))
  using(var font=new Font("Malgun Gothic",size,FontStyle.Regular,GraphicsUnit.Pixel)){
   graphics.Clear(System.Drawing.Color.White);
   TextRenderer.DrawText(graphics,line.text,font,new System.Drawing.Point(32+line.x-b.x,24+line.dy),System.Drawing.Color.Black,System.Drawing.Color.White,TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
   double error=0;for(int r=0;r<b.h;r++)for(int c=0;c<b.w;c++){
    int sum=0;for(int y=0;y<b.k;y++)for(int x=0;x<b.k;x++)sum+=255-image.GetPixel(32+c*b.k+x,24+r*b.k+y).G;
    double predicted=sum*line.ink/(255.0*b.k*b.k),delta=predicted-b.values[r*b.w+c];error+=delta*delta;
   }
   double rms=Math.Sqrt(error/b.values.Length);if(rms>2)return false;line.error=rms;return true;
  }
 }
#endif
 public List<Line> Run(Bitmap bitmap,int size=7){
#if PORTABLE
  PrepareScript();
#else
  ConfigureScript();RequireRecognitionFonts();
#endif
  var p=new Pixels(bitmap);int k=Grid(p);
#if PORTABLE
  if(k<3||k>8)return new List<Line>();
#else
  if(k==0)return new List<Line>();
  if(k<3||k>8)return new List<Line>{new Line{coarse=true,text="色块过大，无法可靠区分文字。"}};
  var legacy=RecognitionScript=="zh"&&k==7?Legacy(bitmap,7):new List<Line>();
  if(legacy.Count>0&&legacy.All(l=>!l.coarse&&l.error<3.6))return legacy;
#endif
  var bands=Bands(p,k);
  if(bands.Count==0||bands.Count>16)return new List<Line>();
  var found=new List<Line>();
  foreach(var band in bands){
   var l=Solve(band);
   if(l==null||l.error>=3)l=SpacedHangul(band);
   if(l!=null&&l.error<3)found.Add(l);
  }
  if(found.Count==0)return new List<Line>();
  if(found.Count!=bands.Count)foreach(var l in found)l.detail="Partial result / 部分行未识别"+Environment.NewLine+l.detail;
  return found;
 }
}
