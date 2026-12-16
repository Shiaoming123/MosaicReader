using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Windows.Forms;
using System.Reflection;
using System.Diagnostics;
class NativeScripts {
 [STAThread]static void Main(string[] args){try{Run(args);}catch(Exception error){for(int i=0;error!=null&&i<5;i++,error=error.InnerException)Console.Error.WriteLine(error.GetType().FullName+" "+error.Message);Environment.ExitCode=1;}}
 static void Run(string[] args){
 Console.OutputEncoding=Encoding.UTF8;
 if(args.Length<2||args.Length>3)throw new ArgumentException("Usage: NativeScripts.exe assembly output [holdout|spaced|spaced-holdout|spaced-extra]");
 if(args.Length==3&&Array.IndexOf(new[]{"holdout","spaced","spaced-holdout","spaced-extra"},args[2])<0)throw new ArgumentException("Unknown test mode: "+args[2]);
 Directory.CreateDirectory(args[1]);
 var type=Assembly.LoadFrom(Path.GetFullPath(args[0])).GetType("Engine");
 var engine=Activator.CreateInstance(type);
 string[] langs={"tw","ja","ko","latin"};
 string[][] texts={
 new[]{"這封信不是我寫的","圖書館週末開放","請勿刪除最後一行","窗邊放著藍色雨傘"},
 new[]{"明日は公園に行こう","桜の花が咲いた","この手紙は私のもの","まだ扉を開けない"},
 new[]{"오늘은날씨가좋아요","도서관에서기다려","이편지는내것이아니다","문을열지마세요"},
 new[]{"Hello world 123","Meet me at 20:45","Order 4096 ready","My code is Z7x-924"}
 };
 if(args.Length>2&&args[2]=="holdout")texts=new[]{
 new[]{"這把傘並不是藍色","郵局明天暫停營業","她尚未收到通知","屋外下著安靜的雨"},
 new[]{"今日は図書館へ行く","この箱を開けないで","駅前に猫がいる","雨の日には本を読む"},
 new[]{"내일은학교에갑니다","그사람은여기에없다","아직편지를못받았다","오늘도책을읽습니다"},
 new[]{"Gate 17 closes at 18:20","Do not delete file 204","My ticket is B7X-418","Bring 9 blue maps"}
 };
 bool spaced=args.Length>2&&args[2].StartsWith("spaced");
 if(spaced)texts[2]=args[2]=="spaced-holdout"?new[]{"내일은 학교에 갑니다","여기에서 잠시만 기다려","우리는 오늘도 공부해요","아직은 문을 열지마세요"}:new[]{"오늘은 날씨가 좋아요","도서관에서 기다려","이 편지는 내 것이 아니다","문을 열지 마세요"};
 if(args.Length>2&&args[2]=="spaced-extra")texts[2]=new[]{"난 아직 안 갔다","그 문 좀 열어 줘","나도 이 책을 봤다","왜 그 말을 했니？","네 말은 다 들었다","난 그 답을 몰라。","이 문을 열지 마。","그 둘은 집에 갔다"};
 string[] fonts={"Microsoft JhengHei","MS Gothic","Malgun Gothic","Consolas"};
 int[] sizes={18,20,22,24},blocks={3,4,5,6};
 for(int lang=spaced?2:0;lang<(spaced?3:4);lang++)for(int i=0;i<texts[lang].Length;i++){
 string truth=texts[lang][i];int size=sizes[i%4],k=blocks[i%4];
 using(var b=new Bitmap(140*k,16*k))using(var f=new Font(fonts[lang],size,FontStyle.Regular,GraphicsUnit.Pixel)){
 if(!string.Equals(f.FontFamily.GetName(1033),fonts[lang],StringComparison.OrdinalIgnoreCase))throw new Exception("Fixture font substituted: "+fonts[lang]+" -> "+f.FontFamily.GetName(1033));
 using(var g=Graphics.FromImage(b)){g.Clear(Color.FromArgb(244,244,244));TextRenderer.DrawText(g,truth,f,new Point(k*3+1,k*3+2),Color.FromArgb(28,28,28),Color.FromArgb(244,244,244),TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix);}
 for(int y=0;y<b.Height;y+=k)for(int x=0;x<b.Width;x+=k){
 int sum=0;for(int yy=0;yy<k;yy++)for(int xx=0;xx<k;xx++)sum+=b.GetPixel(x+xx,y+yy).G;
 int v=(int)Math.Round(sum/(double)(k*k));for(int yy=0;yy<k;yy++)for(int xx=0;xx<k;xx++)b.SetPixel(x+xx,y+yy,Color.FromArgb(v,v,v));}
 string path=Path.Combine(args[1],langs[lang]+i+".png");b.Save(path);
 type.GetField("RecognitionScript").SetValue(engine,langs[lang]);
 var sw=Stopwatch.StartNew();string value="";
 foreach(var line in (System.Collections.IEnumerable)type.GetMethod("Run").Invoke(engine,new object[]{b,7})){Validate(line);value+=(string)line.GetType().GetField("text").GetValue(line);}
 bool required=!spaced||args[2]=="spaced"||args[2]=="spaced-holdout"||(args[2]=="spaced-extra"&&(i==0||i==2||i==3||i==4||i==7));
 if(required&&truth!=value)Environment.ExitCode=1;
 if(value!=""&&value!=truth)Environment.ExitCode=1;
 Console.WriteLine(langs[lang]+"\t"+truth+"\t"+value+"\t"+sw.ElapsedMilliseconds+"\t"+(truth==value));
 }}
 string regression=Path.Combine(args[1],"regression");
 if(!Directory.Exists(regression))regression=Path.Combine(args[1],"..","regression");
 using(var chinese=new Bitmap(Path.Combine(regression,"independent0.png"))){
  var clean=Activator.CreateInstance(type);string baseline=Read(type,clean,chinese);
  foreach(string script in new[]{"zh","ko","latin","zh"}){
   type.GetField("RecognitionScript").SetValue(engine,script);
   if(script=="zh"&&Read(type,engine,chinese)!=baseline)throw new Exception("Script roundtrip changed Chinese result");
   if(script!="zh"){
    string fixture=Path.Combine(args[1],script+"0.png");
    if(!File.Exists(fixture))fixture=Path.Combine(regression,"..",script+"0.png");
    if(!File.Exists(fixture))throw new FileNotFoundException("Generate ordinary fixtures before spaced tests",fixture);
    using(var other=new Bitmap(fixture))Read(type,engine,other);
   }
  }
  Console.WriteLine("zh -> ko -> latin -> zh matches a fresh engine");
 }
 MissingGlyphs(type);
 foreach(string lang in langs){
 type.GetField("RecognitionScript").SetValue(engine,lang);
 foreach(string name in new[]{"random.png","lossy.jpg","blank.png","covered.png"}){
 string path=Path.Combine(args[1],"regression",name);
 if(!File.Exists(path))path=Path.Combine(args[1],"..","regression",name);
 if(!File.Exists(path))throw new FileNotFoundException("Generate regression negative fixtures first",path);
 using(var b=new Bitmap(path)){
 int count=0;foreach(var line in (System.Collections.IEnumerable)type.GetMethod("Run").Invoke(engine,new object[]{b,7}))count++;
 if(count!=0)throw new Exception("Negative accepted: "+lang+" "+name);
 Console.WriteLine(lang+" negative "+name+" empty");
 }
 }
 }
 }
 static string Read(Type type,object engine,Bitmap bitmap){
  string text="";foreach(var line in (System.Collections.IEnumerable)type.GetMethod("Run").Invoke(engine,new object[]{bitmap,7})){Validate(line);text+=(string)line.GetType().GetField("text").GetValue(line);}return text;
 }
 static void Validate(object line){
  var type=line.GetType();string text=(string)type.GetField("text").GetValue(line),raw=(string)type.GetField("raw").GetValue(line);
  int count=(int)type.GetField("n").GetValue(line);
  var options=(System.Collections.Generic.List<string>)type.GetField("options").GetValue(line);
  if(text.Length!=count||raw.Length!=count||options.Count!=count||options.Exists(s=>s.Length<1||s.Length>10))throw new Exception("Invalid line or candidates");
  var offsets=(int[])type.GetField("offsets").GetValue(line);
  if(offsets!=null){if(offsets.Length!=count+1||offsets[0]!=0)throw new Exception("Invalid offsets length");for(int j=1;j<offsets.Length;j++)if(offsets[j]<=offsets[j-1])throw new Exception("Offsets do not increase");}
 }
 static void MissingGlyphs(Type type){
  var flags=BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance|BindingFlags.Static;
  string font=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Fonts),"consola.ttf");
  var faceType=type.GetNestedType("Face",flags);
  using(var face=(IDisposable)Activator.CreateInstance(faceType,new object[]{font,20})){
   var pixels=(int[])faceType.GetMethod("Render",flags).Invoke(face,new object[]{'͸',20});
   if(Array.Exists(pixels,p=>p!=0))throw new Exception("FreeType missing glyph produced a template");
  }
  var winType=type.GetNestedType("WindowsFace",flags);
  using(var face=(IDisposable)Activator.CreateInstance(winType,new object[]{0,20,"Consolas"})){
   var output=new int[1][];winType.GetMethod("Batch",flags).Invoke(face,new object[]{"͸",output});
   if(Array.Exists(output[0],p=>p!=0))throw new Exception("GDI missing glyph produced a template");
  }
   bool substituted=false;
  try{using(var unused=(IDisposable)Activator.CreateInstance(winType,new object[]{0,20,"MosaicReader Missing Test Family"})){}}
  catch(TargetInvocationException error){substituted=error.InnerException!=null&&error.InnerException.GetType().Name=="MissingRecognitionFontException";}
  if(!substituted)throw new Exception("Substituted GDI font was accepted");
  Console.WriteLine("Unassigned U+0378 excluded from FreeType and GDI templates; substituted font rejected");
 }

}
