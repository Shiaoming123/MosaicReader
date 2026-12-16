using System;
using System.Text;
using Avalonia;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Themes.Fluent;
using SkiaSharp;

class App : Application {
 public override void Initialize(){
  Styles.Add(new FluentTheme());
  RequestedThemeVariant=Avalonia.Styling.ThemeVariant.Light;
 }
 public override void OnFrameworkInitializationCompleted(){
  var desktop=(IClassicDesktopStyleApplicationLifetime)ApplicationLifetime;
  desktop.MainWindow=new ReaderWindow();
  if(Environment.GetEnvironmentVariable("MOSAIC_SMOKE_TEST")=="1")
   desktop.MainWindow.Opened+=delegate { Avalonia.Threading.Dispatcher.UIThread.Post(()=>desktop.Shutdown()); };
  base.OnFrameworkInitializationCompleted();
 }
 [STAThread]
 public static int Main(string[] args){
  Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
  if(args.Length==2&&(args[0]=="--test-sample"||args[0]=="--test-scripts")){
   var engine=new Engine();
   bool Check(string script,string text,string path){
    engine.RecognitionScript=script;
    using(var sample=engine.Sample(text))
    using(var png=sample.Encode(SKEncodedImageFormat.Png,100))
     System.IO.File.WriteAllBytes(path,png.ToArray());
    using var bitmap=SKBitmap.Decode(path)??throw new Exception("Cannot decode image");
    var lines=engine.Run(bitmap);
    Console.WriteLine(script+" expected "+text);
    foreach(var line in lines)Console.WriteLine(line.model+" "+line.text);
    return lines.Count==1&&lines[0].text==text;
   }
   if(args[0]=="--test-sample")return Check("zh","春天到了去看海",args[1])?0:1;
   bool ok=true;
   foreach(var (script,text) in new[]{("tw","圖書館週末開放"),("ja","明日は公園に行こう"),("ko","오늘은날씨가좋아요"),("latin","Hello world 123"),("zh","春天到了去看海")}){
    string file=script=="zh"?"sample.png":"sample-"+script+".png";
    ok&=Check(script,text,System.IO.Path.Combine(args[1],file));
   }
   return ok?0:1;
  }
  return AppBuilder.Configure<App>().UsePlatformDetect().StartWithClassicDesktopLifetime(args);
 }
}
