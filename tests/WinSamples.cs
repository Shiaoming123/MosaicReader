using System;
using System.Drawing;
using System.Drawing.Text;
using System.Windows.Forms;
using System.IO;
using System.Text;
class WinSamples {
 static void Main(string[] args){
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
    for(int y=0;y<b.Height;y+=k)for(int x=0;x<b.Width;x+=k){
     int v=0;for(int u=0;u<k;u++)for(int t=0;t<k;t++)v+=b.GetPixel(x+t,y+u).G;
     v=(int)Math.Round(v/(double)(k*k));var c=Color.FromArgb(v,v,v);
     for(int u=0;u<k;u++)for(int t=0;t<k;t++)b.SetPixel(x+t,y+u,c);}
    a[0]=args[0]+i+".png";b.Save(a[0]);w.WriteLine(string.Join("\t",a));i++;
   }
  }}
 }
}
