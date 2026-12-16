using SkiaSharp;
partial class Engine {
 public SKBitmap Sample(string text){
  PrepareScript();
  int k=RecognitionScript=="zh"?5:3;
  using var bitmap=new SKBitmap(300,90);
  using var canvas=new SKCanvas(bitmap);
  using var paint=new SKPaint{Typeface=fonts[0],TextSize=20,IsAntialias=true,Color=new SKColor(36,36,36)};
  canvas.Clear(new SKColor(250,250,250));
  canvas.DrawText(text,42,42,paint);
  var result=new SKBitmap(bitmap.Width,bitmap.Height);
  for(int y=0;y<bitmap.Height;y+=k)for(int x=0;x<bitmap.Width;x+=k){
   int sum=0;
   for(int j=0;j<k;j++)for(int i=0;i<k;i++)sum+=bitmap.GetPixel(x+i,y+j).Green;
   byte v=(byte)((sum+k*k/2)/(k*k));
   for(int j=0;j<k;j++)for(int i=0;i<k;i++)result.SetPixel(x+i,y+j,new SKColor(v,v,v));
  }
  return result;
 }
}
