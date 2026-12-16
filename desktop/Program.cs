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
  if(args.Length==2&&args[0]=="--check"){
   using var bitmap=SKBitmap.Decode(args[1])??throw new Exception("Cannot decode image");
   var lines=new Engine().Run(bitmap);
   foreach(var line in lines)Console.WriteLine(line.model+" "+line.text);
   return lines.Count==0?1:0;
  }
  return AppBuilder.Configure<App>().UsePlatformDetect().StartWithClassicDesktopLifetime(args);
 }
}
