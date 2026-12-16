using System;
using System.Drawing;
using System.Drawing.Text;
using System.Windows.Forms;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
class WinSamples {
 [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
 [DllImport("gdi32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
 static extern uint GetGlyphIndicesW(IntPtr dc,string text,int n,ushort[] glyphs,uint flags);
 static void CheckFont(Graphics g,Font f,string name,string text){
  if(!string.Equals(f.FontFamily.GetName(1033),name,StringComparison.OrdinalIgnoreCase))
   throw new Exception("Substituted font: "+name+" -> "+f.Name);
  var hfont=f.ToHfont();var dc=g.GetHdc();var old=SelectObject(dc,hfont);
  try{
   var glyphs=new ushort[text.Length];
   if(old==IntPtr.Zero||GetGlyphIndicesW(dc,text,text.Length,glyphs,1)!=text.Length||
      Array.IndexOf(glyphs,ushort.MaxValue)>=0||Array.IndexOf(glyphs,(ushort)0)>=0)
    throw new Exception("Missing glyph in "+name+" for "+text);
  }finally{
   SelectObject(dc,old);g.ReleaseHdc(dc);DeleteObject(hfont);
  }
 }
 static void Pixelate(Bitmap b,int k){
  for(int y=0;y<b.Height;y+=k)for(int x=0;x<b.Width;x+=k){
   int v=0;for(int u=0;u<k;u++)for(int t=0;t<k;t++)v+=b.GetPixel(x+t,y+u).G;
   v=(int)Math.Round(v/(double)(k*k));var c=Color.FromArgb(v,v,v);
   for(int u=0;u<k;u++)for(int t=0;t<k;t++)b.SetPixel(x+t,y+u,c);}
 }
 static void Scripts(string source,string output,int foreground,int background){
  Directory.CreateDirectory(output);
  string stem=Path.GetFileNameWithoutExtension(source);
  var flags=TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix|TextFormatFlags.SingleLine;
  int id=0;
  foreach(string row in File.ReadAllLines(source,Encoding.UTF8)){
   if(row.Length==0||row.StartsWith("#"))continue;
   string[] a=row.Split('\t');id++;
   int size=int.Parse(a[3]),k=int.Parse(a[4]),x=int.Parse(a[5]),y=int.Parse(a[6]);
   if(k<3||k>8||size<15||size>26||x<0||x>=k||y<0||y>=k)throw new Exception("Bad geometry at "+id);
   using(var f=new Font(a[2],size,FontStyle.Regular,GraphicsUnit.Pixel)){
    var bounds=TextRenderer.MeasureText(a[7],f,Size.Empty,flags);
    using(var b=new Bitmap(((bounds.Width+x+k-1)/k+10)*k,((bounds.Height+y+k-1)/k+10)*k)){
     using(var g=Graphics.FromImage(b)){
      CheckFont(g,f,a[2],a[7]);
      var bg=Color.FromArgb(background,background,background);
      var fg=Color.FromArgb(foreground,foreground,foreground);
      g.Clear(bg);
      TextRenderer.DrawText(g,a[7],f,new Point(k*4+x,k*4+y),fg,bg,flags);
     }
     Pixelate(b,k);
     b.Save(Path.Combine(output,stem+"-"+id+".png"));
    }
   }
  }
  File.Copy(source,Path.Combine(output,stem+".rendered.tsv"),true);
  Console.WriteLine("TextRenderer: "+id+" fixtures, checked fonts and glyphs");
 }
 static void Main(string[] args){
  if(args.Length>0&&args[0]=="--scripts"){
   if(args.Length!=3&&args.Length!=5)throw new ArgumentException("--scripts manifest.tsv directory [foreground background]");
   Scripts(args[1],args[2],args.Length==5?byte.Parse(args[3]):32,args.Length==5?byte.Parse(args[4]):245);
   return;
  }
  using(var w=new StreamWriter(args[0]+".tsv",false,new UTF8Encoding(false))){
  int i=0;
  foreach(string row in File.ReadAllLines(args[1]+".tsv")){
   string[] a=row.Split('\t');int size=int.Parse(a[3]),k=int.Parse(a[4]);
   string font=a[2]=="msyh.ttc"?"Microsoft YaHei":a[2]=="simsun.ttc"?"SimSun":"SimHei";
   using(var f=new Font(font,size,FontStyle.Regular,GraphicsUnit.Pixel))
   using(var b=new Bitmap(72*k,15*k)){
    using(var g=Graphics.FromImage(b)){
     g.Clear(Color.FromArgb(244,244,244));g.TextRenderingHint=TextRenderingHint.ClearTypeGridFit;
     TextRenderer.DrawText(g,a[1],f,new Point(3*k+(i+1)%k,3*k+i%k),Color.FromArgb(28,28,28),Color.FromArgb(244,244,244),TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);}
    Pixelate(b,k);
    a[0]=args[0]+i+".png";b.Save(a[0]);w.WriteLine(string.Join("\t",a));i++;
   }
  }}
 }
}
