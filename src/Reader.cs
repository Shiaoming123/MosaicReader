using System;
using System.IO;
using System.Text;
using System.Linq;
#if PORTABLE
using SkiaSharp;
#else
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Windows.Forms;
#endif
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading.Tasks;

class MissingRecognitionFontException:IOException {public MissingRecognitionFontException(string families):base(families){}}
class Line {
 public int grid=7,step=21; public string model="微软雅黑 21 px";
 public int x,y,n,bg,rows,dx,dy,ink; public bool coarse=false;
 public int[][] tiles,observed;
 public int[] offsets;
 public int fontIndex=-1,fontSize;
 public string text="",raw="",detail="";
 public double error;
 public List<string> options=new List<string>();
 public override string ToString(){return text+"\r\n像素首选  "+raw+"\r\n"+(coarse?"粗网格 · 字符分界不稳定":string.Format("起点 ({0},{1}) · 偏移 ({2},{3}) · 颜色差 {4} · 原始色块均方根误差 {5:F1}",x,y,dx%10,dy,ink,error))+"\r\n"+detail;}
}
class Pixels {
 public int w,h;public byte[] p;
#if PORTABLE
 public Pixels(SKBitmap b){
  w=b.Width;h=b.Height;p=new byte[checked(w*h)];
  var pixels=b.Pixels;
  for(int i=0;i<p.Length;i++)p[i]=pixels[i].Green;
 }
#else
 public Pixels(Bitmap b,int channel=1){w=b.Width;h=b.Height;var r=b.LockBits(new Rectangle(0,0,w,h),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
 try{p=new byte[w*h];var buf=new byte[w*4];for(int y=0;y<h;y++){Marshal.Copy(IntPtr.Add(r.Scan0,y*r.Stride),buf,0,buf.Length);for(int x=0;x<w;x++)p[y*w+x]=buf[4*x+channel];}}finally{b.UnlockBits(r);}}
#endif
 public int At(int x,int y){return x<0||y<0||x>=w||y>=h?255:p[y*w+x];}
 public int Phase(int step,bool vertical,out int count){
 int[] votes=new int[step];int len=vertical?h:w;
 for(int k=0;k<(vertical?w:h);k++){int last=0;
 for(int j=1;j<len;j++){int a=vertical?j*w+k:k*w+j;if(p[a]!=p[a-(vertical?w:1)]){if(j-last==step&&last>0)votes[j%step]++;last=j;}}}
 count=votes.Max();return Array.IndexOf(votes,count);}
#if !PORTABLE
 public List<Line> Detect(int block){
 var lines=new List<Line>();int cx,cy;int ox=Phase(block,false,out cx),oy=Phase(block,true,out cy);
 if(cx<14||cy<14)return lines;
 int cols=(w-ox)/block,rows=(h-oy)/block;
 int[,] v=new int[rows,cols];int[] bg=new int[rows],lo=new int[rows],hi=new int[rows];
 for(int j=0;j<rows;j++){
 int y=oy+j*block+block/2;var hist=new int[256];
 for(int i=0;i<cols;i++){
 int x=ox+i*block+block/2,a=At(x,y);v[j,i]=-1;
 int d=block/2-1;
 if(At(x-d,y)!=a||At(x+d,y)!=a||At(x,y-d)!=a||At(x,y+d)!=a)continue;
 v[j,i]=a;for(int t=-block/2;t<=block/2;t++)hist[At(x+t,y)]++;
 }
 int m=0;for(int a=175;a<256;a++)if(hist[a]>=m&&hist[a]>0){m=hist[a];bg[j]=a;}
 // Chat bubbles may occupy less than half of a screenshot.
 for(int a=225;a<255;a++)if(hist[a]>=block*2&&hist[a]>hist[bg[j]]/8&&hist[a]>hist[255]/20){if(bg[j]==255||hist[a]>hist[bg[j]])bg[j]=a;}
 lo[j]=cols;hi[j]=-1;int cnt=0;
 for(int i=0;i<cols;i++)if(v[j,i]>=0&&v[j,i]<bg[j]-8&&v[j,i]>bg[j]-180){
 if(i>0&&i<cols-1&&v[j,i-1]<0&&v[j,i+1]<0)continue;
 lo[j]=Math.Min(i,lo[j]);hi[j]=i;cnt++;}
 if(cnt<2||hi[j]-lo[j]<2)hi[j]=-1;
 }
 int stride=21/block;
 for(int j=0;j<rows;){
 if(hi[j]<0){j++;continue;}if(j>0 && hi[j-1]>=0 && j+1<rows && hi[j+1]>=0 && Enumerable.Range(lo[j],hi[j]-lo[j]+1).Count(c=>v[j,c]>=0&&v[j,c]<bg[j]-25)==0 && hi[j]-lo[j]<(hi[j+1]-lo[j+1])*.65){j++;continue;}
 int start=j,L=lo[j],R=hi[j],peak=0;
 while(j<rows&&hi[j]>=0&&j-start<stride+1){
 int max=0;for(int c=lo[j];c<=hi[j];c++)if(v[j,c]>=0)max=Math.Max(max,bg[j]-v[j,c]);
 if(j-start>=stride&&max<25&&j+1<rows&&hi[j+1]>=0&&hi[j]-lo[j]<0.7*(R-L))break;
 peak=Math.Max(peak,max);L=Math.Min(L,lo[j]);R=Math.Max(R,hi[j]);j++;}
 int hgt=j-start;if(hgt<stride-1||peak<36||R-L<stride)continue;
 int n=(R-L+1+stride/2)/stride;if(n<2||n>100)continue;
 var colors=new int[256];
 for(int pos=ox+L*block;pos<ox+(R+1)*block;pos++){
 int col=At(pos,oy+start*block-4);if(col>=200)colors[col]++;}
 int baseColor=colors.Max()>(R-L)*block*.55?Array.IndexOf(colors,colors.Max()):bg[start];
 var line=new Line{x=ox+L*block,y=oy+start*block,n=n,rows=hgt,bg=baseColor,tiles=new int[n][]};
 for(int i=0;i<n;i++){var t=line.tiles[i]=new int[stride*hgt];for(int a=0;a<hgt;a++)for(int b=0;b<stride;b++){
 int z=L+i*stride+b;int value=z>=cols?-1:v[start+a,z];t[a*stride+b]=value<0?0:Math.Max(0,line.bg-value);}}
 lines.Add(line);
 }
 return lines;
 }
#endif
}
partial class Engine{
 public string RecognitionScript="zh";
 public string letters;public int[] freq=new int[65536];Dictionary<int,int> pairs=new Dictionary<int,int>();
 public Engine(){
 using(var r=new BinaryReader(typeof(Engine).Assembly.GetManifestResourceStream("words.bin"))){
 while(r.BaseStream.Position<r.BaseStream.Length){int a=r.ReadUInt16(),b=r.ReadUInt16(),f=r.ReadInt32();if(b==0)freq[a]=f;else pairs[a*65536+b]=f;}}
 var sb=new StringBuilder("，。！？、：；“”（）《》…");
 var gb=Encoding.GetEncoding(936);for(int i=176;i<=247;i++)for(int j=161;j<=254;j++){
 char c=gb.GetString(new byte[]{(byte)i,(byte)j})[0];if(c>=0x4e00&&c<=0x9fff)sb.Append(c);}
 letters=new string(sb.ToString().Distinct().OrderByDescending(c=>freq[c]).ToArray());
#if !PORTABLE
 glyph=new byte[letters.Length][];var buffer=new byte[4096];
 using(var f=new Font("Microsoft YaHei",21,FontStyle.Regular,GraphicsUnit.Pixel))
 using(var b=new Bitmap(32,32)){
 using(var g=Graphics.FromImage(b)){g.Clear(Color.White);g.TextRenderingHint=TextRenderingHint.ClearTypeGridFit;
 for(int i=0;i<letters.Length;i++){g.Clear(Color.White);TextRenderer.DrawText(g,letters[i].ToString(),f,new Point(4,0),Color.Black,Color.White,TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);
 var bits=b.LockBits(new Rectangle(0,0,32,32),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
 try{var a=glyph[i]=new byte[2048];Marshal.Copy(bits.Scan0,buffer,0,4096);
 for(int x=0;x<1024;x++){a[x]=(byte)(255-buffer[4*x+2]);a[x+1024]=(byte)(255-buffer[4*x+1]);}}
 finally{b.UnlockBits(bits);}}}
 }
#endif
 }
#if !PORTABLE
 public byte[][] glyph;public int stride,block;
 public int[] Template(int i,int dx,int dy,int rows){
 int offset=dx>=10?0:1024;dx=dx>=10?dx-10:dx;int[] a=new int[(stride+2)*rows];var g=glyph[i];
 for(int y=4;y<27;y++){int r=y+dy;if(r<0||r>=block*rows)continue;int t=r/block*(stride+2);
 for(int x=3;x<26;x++){int c=(x-4+dx+block)/block;if(c>=0&&c<stride+2)a[t+c]+=g[offset+y*32+x];}}
 for(int j=0;j<a.Length;j++)a[j]=(a[j]+block*block/2)/(block*block);return a;}
 public class Choice {public int id;public double cost;public int[] a;public Choice prev;public double total;}
 static int Err(int[] t,int[] a,int k,int st,int bound){
 int sum=0;for(int j=0;j<t.Length;j++){int d=t[j]-((a[j+1+2*(j/st)]*k+128)>>8);sum+=d*d;if(sum>bound)break;}return sum;}
 // The engine serves one image at a time. Alignment workers own distinct keys.
 readonly Dictionary<int,int[][]> cached=new Dictionary<int,int[][]>();
 int[][] Templates(int dx,int dy,int rows,int count){
 int key=(((block*16+rows)*32+dx)*16+dy);
 int[][] bank;
 lock(cached){
 if(!cached.TryGetValue(key,out bank)){
 if(cached.Count>=96)cached.Clear();
 cached.Add(key,bank=new int[1800][]);}
 }
 if(bank.Length<count){Array.Resize(ref bank,count);lock(cached)cached[key]=bank;}
 if(bank[count-1]==null)for(int i=0;i<count;i++)if(bank[i]==null)bank[i]=Template(i,dx,dy,rows);
 return bank;}
 Choice[] Shortlist(int[] t,int[][] bank,int ink){
 // Stable top 70, retaining dictionary order for equal distances.
 var ids=new int[71];var scores=new int[71];int used=0;
 for(int j=0;j<bank.Length;j++){
 int bound=used<70?int.MaxValue:scores[69];
 int score=Err(t,bank[j],ink,stride,bound);if(score>=bound)continue;
 int k=used;while(k>0&&score<scores[k-1]){scores[k]=scores[k-1];ids[k]=ids[k-1];k--;}
 scores[k]=score;ids[k]=j;if(used<70)used++;}
 return Enumerable.Range(0,used).Select(k=>new Choice{id=ids[k],a=bank[ids[k]],cost=scores[k]}).ToArray();}
 public void Align(Line l){
 double best=double.MaxValue;var sample=l.tiles.Where(t=>t.Sum()>70).Take(14).ToArray();
 object gate=new object();
 Parallel.For(-6,2,new ParallelOptions{MaxDegreeOfParallelism=4},dy=>{
 if(dy+25>(l.rows*block+2)||dy+6< -1)return;
 foreach(int dx in new int[]{-1,0,1,2,3,10,11,12}){
 int limit=Math.Min(1800,letters.Length);
 var bank=Templates(dx,dy,l.rows,limit);
 for(int k=192;k<=240;k+=8){
 double score=0;foreach(var t in sample){int min=999999;for(int q=0;q<limit;q++){int e=Err(t,bank[q],k,stride,min);if(e<min)min=e;}score+=Math.Sqrt(min);}
 lock(gate){if(score<best||(score==best&&dy<l.dy)){best=score;l.dx=dx;l.dy=dy;l.ink=k;}}}
 }});
 }
#endif
 double Prior(int id){return Math.Log(1+freq[letters[id]]);}
 double Pair(int i,int j){int n;if(!pairs.TryGetValue(letters[i]*65536+letters[j],out n))return 0;return Math.Min(10,Math.Log(n+1)*.85);}
#if !PORTABLE
 public void Read(Line l){
 Align(l);var bank=Templates(l.dx,l.dy,l.rows,letters.Length);
 var lists=new List<Choice[]>();var detail=new StringBuilder();int st=stride+2;
 for(int i=0;i<l.n;i++){
 var top=Shortlist(l.tiles[i],bank,l.ink);
 l.options.Add(new string(top.Take(10).Select(c=>letters[c.id]).ToArray()));
 l.raw+=letters[top[0].id];lists.Add(top);}
 double scale=Math.Max(9,Math.Min(95,lists.Average(q=>q[0].cost)/(l.rows*stride)*2.2));
 for(int i=0;i<l.n;i++)foreach(var c in lists[i]){
 double local=c.cost/scale-Prior(c.id)*.53;c.total=local;
 if(i==0)continue;c.total=double.MaxValue;
 foreach(var prev in lists[i-1]){
 double s=prev.total+local-Pair(prev.id,c.id);
 for(int r=0;r<l.rows;r++){
 int b=r*st;
 double e=l.tiles[i][r*stride]-c.a[b+1]*l.ink/256.0,d=prev.a[b+st-1]*l.ink/256.0;
 double u=l.tiles[i-1][r*stride+stride-1]-prev.a[b+st-2]*l.ink/256.0,v=c.a[b]*l.ink/256.0;
 s+=(d*(d-2*e)+v*(v-2*u))/scale;}
 if(s<c.total){c.total=s;c.prev=prev;}
 }}
 var cur=lists.Last().OrderBy(c=>c.total).First();double err=0;
 for(int i=l.n-1;i>=0;i--){l.text=letters[cur.id]+l.text;cur=cur.prev;}
 for(int i=0;i<l.n;i++){var a=lists[i].First(c=>letters[c.id]==l.text[i]).a;
 for(int r=0;r<l.rows;r++)for(int j=0;j<stride;j++){
 int val=a[r*st+j+1];if(j==0&&i>0)val+=bank[letters.IndexOf(l.text[i-1])][r*st+st-1];if(j==stride-1&&i+1<l.n)val+=bank[letters.IndexOf(l.text[i+1])][r*st];
 err+=Math.Pow(l.observed[i][r*stride+j]-val*l.ink/256.0,2);}
 detail.AppendFormat("{0:D2}  {1}    {2}\r\n",i+1,l.text[i],new string(lists[i].Take(10).Select(c=>letters[c.id]).ToArray()));}
 l.detail+=detail.ToString();l.error=Math.Sqrt(err/(l.n*stride*l.rows));}
 List<Line> Legacy(Bitmap b,int size=7){
 var px=new Pixels(b);block=size;stride=21/block;
 var ls=px.Detect(block);
 if(ls.Count==0 && size==7){
 int u,v;px.Phase(11,false,out u);px.Phase(11,true,out v);
 if(u>=25&&v>=15)return new List<Line>{new Line{coarse=true,text="检测到约 11–12 像素的粗网格，无法可靠分字。",detail="请尝试保留原尺寸的更细网格截图。"}};
 }
 // A partial mosaic stroke can omit an entire bottom strip. Use a repeated,
 // fully sampled tile only when every other cell in the same image agrees.
 foreach(var l in ls)l.observed=l.tiles.Select(a=>(int[])a.Clone()).ToArray();
 foreach(var l in ls)foreach(var t in l.tiles){
 if(t.Length<12||t.Skip(t.Length-stride).Any(q=>q!=0)||t.Count(q=>q>0)<7)continue;
 var match=ls.Where(z=>z.rows==l.rows&&z.bg==l.bg).SelectMany(z=>z.observed).FirstOrDefault(z=>z.Skip(t.Length-stride).Any(q=>q>8)&&z.Take(t.Length-stride).SequenceEqual(t.Take(t.Length-stride)));
 if(match!=null){Array.Copy(match,t,t.Length);l.detail+="同图重复字形补全了缺失的底部色块。"+Environment.NewLine;}
 }
 foreach(var l in ls)Read(l);return ls;}
#endif
}
