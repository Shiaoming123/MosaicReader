using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Layout;
using Avalonia.Input;
using Avalonia.Automation;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Platform.Storage;
using SkiaSharp;

class ReaderWindow : Window {
 readonly Button open=new Button(), copy=new Button{IsEnabled=false};
 readonly ComboBox language=new ComboBox{MinWidth=132,MaxWidth=180};
 readonly ComboBox recognition=new ComboBox{MinWidth=172};
 readonly TextBlock scriptLabel=new TextBlock{VerticalAlignment=VerticalAlignment.Center};
 static readonly string[] recognitionCodes={"zh","tw","ja","ko","latin"};
 byte[] imageBytes;
 string original="";
 int script;
 static readonly string[] languageNames={"简体中文","繁體中文","English","日本語","한국어"};
 static int InitialLanguage(){
  string code=CultureInfo.CurrentUICulture.Name;
  if(code.StartsWith("zh",StringComparison.OrdinalIgnoreCase))
   return code.Contains("TW")||code.Contains("HK")||code.Contains("Hant")?1:0;
  return code.StartsWith("ja")?3:code.StartsWith("ko")?4:2;
 }
 int locale=InitialLanguage();
 object[] messageArgs=Array.Empty<object>();
 bool busy;

 readonly Image preview=new Image{Stretch=Stretch.Uniform};
 readonly TextBox result=new TextBox{AcceptsReturn=true,TextWrapping=TextWrapping.Wrap,FontSize=21,Padding=new Thickness(16)};
 readonly TextBlock status=new TextBlock{TextWrapping=TextWrapping.Wrap}, hint=new TextBlock{TextWrapping=TextWrapping.Wrap};
 readonly WrapPanel choices=new WrapPanel();
 readonly Lazy<Engine> engine=new Lazy<Engine>(()=>new Engine());
 List<Line> lines=new List<Line>();
 string T(string zh,string en){
 if(locale==0)return zh;if(locale==2)return en;
 return translations.TryGetValue(zh,out var values)?values[locale==1?0:locale==3?1:2]:en;
 }
 static readonly Dictionary<string,string[]> translations=new Dictionary<string,string[]>{
  {"MosaicReader · 离线文字识别",new[]{"MosaicReader · 離線文字辨識","MosaicReader · オフライン文字復元","MosaicReader · 오프라인 텍스트 복원"}},
  {"打开图片",new[]{"開啟圖片","画像を開く","이미지 열기"}},
  {"复制全文",new[]{"複製全文","全文コピー","전체 복사"}},
  {"识别结果",new[]{"辨識結果","推定結果","추정 텍스트"}},
  {"识别文字",new[]{"辨識文字","認識文字","인식 문자"}},
  {"重新识别将丢弃手动修改。继续吗？",new[]{"重新辨識將捨棄手動修改。要繼續嗎？","再認識すると編集内容が失われます。続けますか？","다시 인식하면 수정한 내용이 사라집니다. 계속할까요?"}},
  {"取消",new[]{"取消","キャンセル","취소"}},
  {"继续",new[]{"繼續","続ける","계속"}},
  {"界面语言",new[]{"介面語言","表示言語","표시 언어"}},
  {"切换界面语言 · Alt + L",new[]{"切換介面語言 · Alt + L","表示言語を切り替え · Alt + L","표시 언어 전환 · Alt + L"}},
  {"在要校正的字前放置光标，点击候选字替换，也可以直接编辑。界面语言不会改变识别字集。",new[]{"將游標放在要修正的字前，點選候選字替換，也可直接編輯。介面語言不會改變辨識字集。","修正する文字の前にカーソルを置き、候補を選ぶか直接編集してください。表示言語を変えても認識対象は変わりません。","수정할 글자 앞에 커서를 놓고 후보를 선택하거나 직접 편집하세요. 표시 언어를 바꿔도 인식 언어는 바뀌지 않습니다."}},
  {"仅在本机处理。请打开原尺寸、浅底深色的截图。",new[]{"僅在本機處理。請開啟原尺寸、淺底深字的截圖。","端末内で処理します。元サイズで、明るい背景に暗い文字のある画像を開いてください。","기기에서 처리합니다. 밝은 배경에 어두운 글자가 있는 원본 크기 이미지를 여세요."}},
  {"已复制全文。",new[]{"已複製全文。","全文をコピーしました。","전체 텍스트를 복사했습니다."}},
  {"无法写入剪贴板。",new[]{"無法寫入剪貼簿。","クリップボードに書き込めません。","클립보드에 쓸 수 없습니다."}},
  {"无法读取图片。",new[]{"無法讀取圖片。","画像を読み込めません。","이미지를 읽을 수 없습니다."}},
  {"请选择不超过 64 MiB 的图片。",new[]{"請選擇不超過 64 MiB 的圖片。","64 MiB 以下の画像を選択してください。","64 MiB 이하의 이미지를 선택하세요."}},
  {"请先将图片裁到 1600 万像素以内。",new[]{"請先將圖片裁至 1600 萬像素以內。","画像を 1600 万画素以内に切り抜いてください。","이미지를 1,600만 픽셀 이하로 잘라 주세요."}},
  {"正在匹配字形…",new[]{"正在比對字形…","文字を照合中…","글자 비교 중…"}},
  {"没有识别到文字。请使用原尺寸截图，裁掉无关区域后重试。",new[]{"未辨識到文字。請使用原尺寸截圖，裁掉無關區域後重試。","文字を復元できません。元サイズの画像で不要な範囲を切り抜き、再試行してください。","글자를 인식하지 못했습니다. 원본 크기로 불필요한 부분을 자른 후 다시 시도하세요."}},
  {"{0} 行 · 结果为推测，请核对。",new[]{"{0} 行 · 結果為推測，請核對。","{0} 行 · 結果は推定です。確認してください。","{0}줄 · 추정 결과이므로 확인하세요."}},
  {"部分行未识别。{0} 行 · 结果为推测，请核对。",new[]{"部分行未辨識。{0} 行 · 結果為推測，請核對。","一部の行を認識できません。{0} 行 · 推定結果を確認してください。","일부 줄 인식 실패. {0}줄 · 추정 결과를 확인하세요."}},
  {"网格太粗，无法可靠区分文字。",new[]{"網格太粗，無法可靠區分文字。","ブロックが粗すぎて文字を区別できません。","블록이 너무 커서 글자를 신뢰성 있게 구분할 수 없습니다."}},
  {"处理失败 · {0}",new[]{"處理失敗 · {0}","処理に失敗 · {0}","처리 실패 · {0}"}},
 };
 string messageZh="仅在本机处理。请打开原尺寸、浅底深色的截图。";
 string messageEn="Processed offline. Open an original-size screenshot with dark text on a light background.";

 public ReaderWindow(){
  Width=1020;Height=680;MinWidth=920;MinHeight=500;
  FontFamily=new FontFamily("Inter, Segoe UI, Noto Sans CJK SC, Noto Sans CJK JP, Noto Sans CJK KR, sans-serif");
  language.ItemsSource=languageNames;language.SelectedIndex=locale;
  recognition.ItemsSource=new[]{"简体中文","繁體中文 β","日本語 β","한국어 β","English · mono β"};
  recognition.SelectedIndex=0;
  recognition.SelectionChanged+=async (_,_)=>{
   int next=recognition.SelectedIndex;
   if(busy||next<0||next==script)return;
   SetBusy(true);
   try{
    if(!await Confirm()){recognition.SelectedIndex=script;return;}
    script=next;
    if(imageBytes!=null)await Recognize();
   }catch(Exception ex){Say("处理失败 · {0}","Processing failed · {0}",ex.Message);}
   finally{SetBusy(false);}
  };
  var header=new Grid{Margin=new Thickness(0,0,0,18),ColumnDefinitions=new ColumnDefinitions("*,Auto")};
  var actions=new StackPanel{Orientation=Orientation.Horizontal,Spacing=8,Children={scriptLabel,recognition,open,copy,language}};
  Grid.SetColumn(actions,1);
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
  language.SelectionChanged+=(_,_)=>{
   if(language.SelectedIndex<0)return;
   locale=language.SelectedIndex;Translate();
  };
  KeyDown+=async (_,e)=>{
   if((e.KeyModifiers&KeyModifiers.Alt)!=0&&e.Key==Key.L){
    language.SelectedIndex=(locale+1)%languageNames.Length;e.Handled=true;
   }else if((e.KeyModifiers&(KeyModifiers.Control|KeyModifiers.Meta))!=0&&e.Key==Key.O&&!busy){
    e.Handled=true;await Choose();
   }
  };
  result.PropertyChanged+=(_,e)=>{
   if(e.Property==TextBox.CaretIndexProperty||e.Property==TextBox.TextProperty)UpdateChoices();
  };
  Closed+=(_,_)=>{(preview.Source as Bitmap)?.Dispose();};
  Translate();
 }

 void Translate(){
  Title=T("MosaicReader · 离线文字识别","MosaicReader · Offline text recovery");
  scriptLabel.Text=T("识别文字","Recognize");
  recognition.SetValue(AutomationProperties.NameProperty,scriptLabel.Text);
  open.Content=T("打开图片","Open image");
  copy.Content=T("复制全文","Copy text");
  ToolTip.SetTip(language,T("切换界面语言 · Alt + L","Interface language · Alt + L"));
  language.SetValue(AutomationProperties.NameProperty,T("界面语言","Interface language"));
  open.SetValue(AutomationProperties.NameProperty,T("打开图片","Open image"));
  result.Watermark=T("识别结果","Recovered text");
  hint.Text=T("在要校正的字前放置光标，点击候选字替换，也可以直接编辑。界面语言不会改变识别字集。","Place the cursor before a character and choose a replacement, or edit directly. Interface language does not change recognition coverage.");
  status.Text=string.Format(CultureInfo.CurrentCulture,T(messageZh,messageEn),messageArgs);
 }

 void Say(string zh,string en,params object[] args){
  messageZh=zh;messageEn=en;messageArgs=args;
  status.Text=string.Format(CultureInfo.CurrentCulture,T(zh,en),args);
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
   int col=pos-offset;if(col<0)return;
   if(col<rows[i].Length){
    if(rows[i].Length!=lines[i].options.Count||col>=lines[i].options.Count)return;
    foreach(char c in lines[i].options[col]){
     var button=new Button{Content=c.ToString(),FontSize=18,Margin=new Thickness(0,0,6,0)};
     button.Click+=(_,_)=>{
      if(result.IsReadOnly||pos>=(result.Text??"").Length)return;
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

 void SetBusy(bool value){
  busy=value;open.IsEnabled=recognition.IsEnabled=!value;result.IsReadOnly=value;
 }

 async Task<bool> Confirm(){
  if((result.Text??"")==original)return true;
  var cancel=new Button{Content=T("取消","Cancel"),IsCancel=true};
  var proceed=new Button{Content=T("继续","Continue")};
  var dialog=new Window{Title="MosaicReader",SizeToContent=SizeToContent.WidthAndHeight,CanResize=false,
   WindowStartupLocation=WindowStartupLocation.CenterOwner,
   Content=new StackPanel{Margin=new Thickness(24),Spacing=20,Children={
    new TextBlock{Text=T("重新识别将丢弃手动修改。继续吗？","Running recognition again will discard your edits. Continue?")},
    new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Right,Spacing=8,Children={cancel,proceed}}
   }}};
  cancel.Click+=(_,_)=>dialog.Close(false);
  proceed.Click+=(_,_)=>dialog.Close(true);
  return await dialog.ShowDialog<bool>(this);
 }

 async Task Choose(){
  if(busy)return;SetBusy(true);
  try{
   var files=await StorageProvider.OpenFilePickerAsync(new FilePickerOpenOptions{
    Title=T("打开图片","Open image"),FileTypeFilter=new[]{FilePickerFileTypes.ImageAll}});
   if(files.Count==0)return;
   using var file=files[0];
   using var stream=await file.OpenReadAsync();
   using var data=new MemoryStream();
   const int limit=64*1024*1024;
   var buffer=new byte[65536];
   int read;
   while((read=await stream.ReadAsync(buffer,0,buffer.Length))!=0){
    if(!IsVisible)return;
    if(data.Length+read>limit){
     Say("请选择不超过 64 MiB 的图片。","Choose an image up to 64 MiB.");return;
    }
    data.Write(buffer,0,read);
   }
   if(!IsVisible)return;
   var bytes=data.ToArray();
   var info=SKBitmap.DecodeBounds(bytes);
   if(info.Width<=0||info.Height<=0){Say("无法读取图片。","Cannot decode image.");return;}
   if((long)info.Width*info.Height>16000000){
    Say("请先将图片裁到 1600 万像素以内。","Crop the image to at most 16 million pixels.");return;
   }
   if(!await Confirm())return;
   data.Position=0;
   var previous=preview.Source as Bitmap;
   preview.Source=new Bitmap(data);
   previous?.Dispose();
   imageBytes=bytes;
   await Recognize();
  }catch(Exception ex){Say("处理失败 · {0}","Processing failed · {0}",ex.Message);}
  finally{SetBusy(false);}
 }

 async Task Recognize(){
   string chosenScript=recognitionCodes[script];
   lines.Clear();original="";result.Text="";
   Say("正在匹配字形…","Matching glyphs…");
   lines=await Task.Run(()=>{
    using var bitmap=SKBitmap.Decode(imageBytes)??throw new InvalidDataException();
    engine.Value.RecognitionScript=chosenScript;
    return engine.Value.Run(bitmap);
   });
   if(!IsVisible)return;
   if(lines.Any(l=>l.coarse)){
    lines.Clear();Say("网格太粗，无法可靠区分文字。","Blocks are too coarse to separate characters reliably.");return;
   }
   result.Text=original=string.Join("\n",lines.Select(l=>l.text));
   result.CaretIndex=0;UpdateChoices();
   if(lines.Count==0)Say("没有识别到文字。请使用原尺寸截图，裁掉无关区域后重试。","No text recovered. Try cropping the original screenshot without resizing.");
   else{
    bool partial=lines.Any(l=>l.detail.StartsWith("Partial result"));
    if(partial)Say("部分行未识别。{0} 行 · 结果为推测，请核对。","Some lines missing. {0} lines · Verify estimated text.",lines.Count);
    else Say("{0} 行 · 结果为推测，请核对。","{0} lines · Verify estimated text.",lines.Count);
   }

 }
}
