using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Platform.Storage;
using SkiaSharp;

class ReaderWindow : Window {
 readonly Button open=new Button(), copy=new Button{IsEnabled=false}, language=new Button();
 readonly Image preview=new Image{Stretch=Stretch.Uniform};
 readonly TextBox result=new TextBox{AcceptsReturn=true,TextWrapping=TextWrapping.Wrap,FontSize=21,Padding=new Thickness(16)};
 readonly TextBlock status=new TextBlock{TextWrapping=TextWrapping.Wrap}, hint=new TextBlock{TextWrapping=TextWrapping.Wrap};
 readonly WrapPanel choices=new WrapPanel();
 readonly Lazy<Engine> engine=new Lazy<Engine>(()=>new Engine());
 List<Line> lines=new List<Line>();
 bool english=CultureInfo.CurrentUICulture.TwoLetterISOLanguageName!="zh";
 string T(string zh,string en)=>english?en:zh;
 string messageZh="仅在本机处理。请打开原尺寸、浅底深色的中文截图。";
 string messageEn="Processed offline. Open an original-size screenshot with dark Chinese text on a light background.";

 public ReaderWindow(){
  Width=1020;Height=680;MinWidth=720;MinHeight=440;
  var header=new DockPanel{Margin=new Thickness(0,0,0,18)};
  var actions=new StackPanel{Orientation=Orientation.Horizontal,Spacing=8,Children={open,copy,language}};
  DockPanel.SetDock(actions,Dock.Right);
  header.Children.Add(actions);
  header.Children.Add(new TextBlock{Text="MosaicReader",FontSize=24,FontWeight=FontWeight.SemiBold,VerticalAlignment=VerticalAlignment.Center});
  var panels=new Grid{ColumnDefinitions=new ColumnDefinitions("*,*")};
  panels.Children.Add(new Border{Background=Brushes.WhiteSmoke,Padding=new Thickness(10),Margin=new Thickness(0,0,10,0),Child=preview});
  Grid.SetColumn(result,1);
  panels.Children.Add(result);
  var footer=new StackPanel{Spacing=10,Margin=new Thickness(0,14,0,0),Children={hint,choices,status}};
  DockPanel.SetDock(header,Dock.Top);
  DockPanel.SetDock(footer,Dock.Bottom);
  Content=new DockPanel{Margin=new Thickness(24),Children={header,footer,panels}};
  open.Click+=async (_,_)=>await Choose();
  copy.Click+=async (_,_)=>{
   try{
    if(Clipboard==null)throw new InvalidOperationException();
    await Clipboard.SetTextAsync(result.Text??"");
    Say("已复制全文。","Text copied.");
   }catch(Exception){Say("无法写入剪贴板。","Could not write to the clipboard.");}
  };
  language.Click+=(_,_)=>{english=!english;Translate();};
  result.PropertyChanged+=(_,e)=>{
   if(e.Property==TextBox.CaretIndexProperty||e.Property==TextBox.TextProperty)UpdateChoices();
  };
  Closed+=(_,_)=>{(preview.Source as Bitmap)?.Dispose();};
  Translate();
 }

 void Translate(){
  Title=T("MosaicReader · 离线文字识别","MosaicReader · Offline text recovery");
  open.Content=T("打开图片","Open image");
  copy.Content=T("复制全文","Copy text");
  language.Content=T("English","中文");
  result.Watermark=T("识别结果","Recovered text");
  hint.Text=T("在要校正的字前放置光标，点击候选字替换。也可以直接编辑。","Place the cursor before a character and choose a replacement, or edit the text directly.");
  status.Text=T(messageZh,messageEn);
 }

 void Say(string zh,string en){
  messageZh=zh;messageEn=en;status.Text=T(zh,en);
 }

 void UpdateChoices(){
  choices.Children.Clear();
  string text=result.Text??"";
  copy.IsEnabled=text.Length>0;
  int pos=result.CaretIndex;
  if(pos>=text.Length||pos<0)return;
  var rows=text.Split('\n');
  int offset=0;
  for(int i=0;i<lines.Count&&i<rows.Length;i++){
   int col=pos-offset;
   if(col<rows[i].Length){
    if(rows[i].Length!=lines[i].options.Count)return;
    foreach(char c in lines[i].options[col]){
     var button=new Button{Content=c.ToString(),FontSize=18,Margin=new Thickness(0,0,6,0)};
     button.Click+=(_,_)=>{
      result.SelectionStart=pos;result.SelectionEnd=pos+1;
      result.SelectedText=c.ToString();
      result.Focus();result.CaretIndex=pos+1;
     };
     choices.Children.Add(button);
    }
    return;
   }
   if(col==rows[i].Length)return;
   offset+=rows[i].Length+1;
  }
 }

 async Task Choose(){
  open.IsEnabled=false;
  try{
   var files=await StorageProvider.OpenFilePickerAsync(new FilePickerOpenOptions{
    Title=T("打开图片","Open image"),FileTypeFilter=new[]{FilePickerFileTypes.ImageAll}});
   if(files.Count==0)return;
   using var file=files[0];
   using var stream=await file.OpenReadAsync();
   using var data=new MemoryStream();
   await stream.CopyToAsync(data);
   if(!IsVisible)return;
   var bytes=data.ToArray();
   var info=SKBitmap.DecodeBounds(bytes);
   if(info.Width<=0||info.Height<=0){Say("无法读取图片。","Cannot decode image.");return;}
   if((long)info.Width*info.Height>16000000){
    Say("请先将图片裁到 1600 万像素以内。","Crop the image to at most 16 million pixels.");return;
   }
   data.Position=0;
   var previous=preview.Source as Bitmap;
   preview.Source=new Bitmap(data);
   previous?.Dispose();
   lines.Clear();result.Text="";result.IsReadOnly=true;
   Say("正在匹配字形…","Matching glyphs…");
   lines=await Task.Run(()=>{
    using var bitmap=SKBitmap.Decode(bytes)??throw new InvalidDataException();
    return engine.Value.Run(bitmap);
   });
   result.Text=string.Join("\n",lines.Select(l=>l.text));
   result.CaretIndex=0;UpdateChoices();
   if(lines.Count==0)Say("没有识别到文字。请使用原尺寸截图，裁掉无关区域后重试。","No text recovered. Try cropping the original screenshot without resizing.");
   else{
    bool partial=lines.Any(l=>l.detail.StartsWith("Partial result"));
    Say((partial?"部分行未识别。":"")+lines.Count+" 行 · 结果为推测，请核对。",
        (partial?"Some lines missing. ":"")+"Lines recovered: "+lines.Count+". Verify estimated text.");
   }
  }catch(Exception ex){Say("处理失败 · "+ex.Message,"Processing failed · "+ex.Message);}
  finally{open.IsEnabled=true;result.IsReadOnly=false;}
 }
}
