using System;
using System.Collections.Generic;
static class I18n {
 public static bool English=false;
 static readonly Dictionary<string,string> en=new Dictionary<string,string>{
 {"MosaicReader   ·   离线文字识别","MosaicReader   ·   Offline text recovery"},
 {"打开图片","Open image"},{"粘贴图片","Paste image"},{"使用说明","Help"},{"清空","Clear"},{"已清空","Cleared"},
 {"复制全文","Copy text"},{"撤销","Undo"},{"还原","Reset"},{"适应","Fit"},{"匹配详情","Details"},{"替换","Replace"},{"输入替换字","Replacement character"},
 {"正在准备本地字库…","Preparing local glyphs…"},
 {"仅在本机处理   ·   Ctrl + O 打开图片，Ctrl + V 粘贴图片","Processed locally   ·   Ctrl + O opens an image, Ctrl + V pastes"},
 {"离线版","Offline"},{"原图","Image"},{"识别结果","Text"},{"正在匹配字形…","Matching glyphs…"},{"暂时无法识别","Unable to recover text"},{"等待导入图片","Open an image to begin"},
 {"识别后，点击文字即可查看候选并校正。","Click any recovered character to inspect its candidates and make corrections."},
 {"候选字","Options"},{"第 {0} 行   /   第 {1} 字     ·     点击替换","Line {0} / character {1} · click to replace"},
 {"手动改字","Edit"},{"拖入截图或点击选择","Drop an image here or click to open"},{"也可使用 Ctrl + V 粘贴","You can also paste with Ctrl + V"},
 {"放弃本次手动修改？","Discard your manual edits?"},{"确认操作","Confirm"},
 {"请在输入框里填入一个字。","Enter one character in the input box."},
 {"已复制当前全文，保留识别时的换行。","Copied the current text, preserving line breaks."},
 {"剪贴板暂时不可用，请重试。","Clipboard is unavailable. Please try again."},
 {"初始推测与像素候选","Initial recovery and pixel candidates"},
 {"图片|*.png;*.bmp;*.jpg;*.jpeg|所有文件|*.*","Images|*.png;*.bmp;*.jpg;*.jpeg|All files|*.*"},
 {"剪贴板中没有图片。","There is no image on the clipboard."},{"剪贴板","Clipboard"},{"无法读取剪贴板。","Could not read the clipboard."},
 {"打开失败，请检查文件格式。","Could not open the file. Please check its format."},
 {"请先将图片裁到 1600 万像素以内。","Crop the image to at most 16 million pixels first."},
 {"剪贴板截图","Pasted screenshot"},{"正在分析图片…","Analyzing image…"},
 {"没有找到支持的网格。请使用原尺寸截图，裁掉无关区域后重试。","No supported grid was found. Use an original-size screenshot and crop unrelated areas before retrying."},
 {"检测到约 11–12 像素的粗网格，无法可靠分字。","A coarse grid of about 11–12 pixels was found. Character boundaries are unreliable."},
 {"分析失败","Analysis failed"}
 };
 const string zhHelp="实验性自动适配原尺寸 PNG、浅底深色横排中文，尝试微软雅黑、宋体、黑体，16–24 像素字号和 3–8 像素色块。估计参数会显示在状态栏。压缩、缩放、字体渲染及粗色块都可能导致误读。\n\n点字查看原图位置，左右键移动。点击候选字，或输入单字按回车替换。下划线表示已修改。滚轮缩放，拖动平移，双击恢复。匹配详情保留初始推测和原始候选。\n\nCtrl + O 打开    Ctrl + V 粘贴图片\nCtrl + Z 撤销    Ctrl + C 复制当前全文\n\n图片与识别内容只在内存处理，复制会写入系统剪贴板。仅处理有权查看的内容。";
 const string enHelp="Experimental automatic fitting for original-size PNG images with dark horizontal Chinese text on a light background. Tests Microsoft YaHei, SimSun and SimHei, 16–24 px text and 3–8 px mosaic blocks. Estimated parameters appear in the status bar. Compression, resizing, font rendering and coarse blocks may cause errors.\n\nClick a character to locate it in the image. Use arrow keys to move. Click a candidate or enter one character and press Enter to replace it. An underline marks edits. Scroll to zoom, drag to pan and double-click to fit. Details retain the initial recovery and pixel candidates.\n\nCtrl + O opens an image. Ctrl + V pastes an image.\nCtrl + Z undoes an edit. Ctrl + C copies current text.\n\nImages and results are processed in memory. Copy writes to the system clipboard. Only process content you are authorized to view.";
 public static string T(string value){
 if(value=="help")return English?enHelp:zhHelp;
 if(!English)return value;
 string result;if(en.TryGetValue(value,out result))return result;
 result=value.Replace("部分行未识别","Some lines missing").Replace("微软雅黑","Microsoft YaHei").Replace("宋体","SimSun").Replace("黑体","SimHei")
 .Replace("    ·    已修订","    ·    edited").Replace("    ·    小点表示像素首选不同","    ·    dot = different pixel-first choice")
 .Replace("   ·   误差较大，请核对","   ·   high error, please check").Replace("   ·   结果为推测","   ·   estimated text")
 .Replace(" 行   ·   "," lines   ·   ").Replace(" 字位   ·   "," chars   ·   ");
 if(result.StartsWith("第 ")){result=result.Replace("第 ","").Replace(" 行   /   "," / character ").Replace(" 字     ·     点击替换"," · click to replace");result="Line "+result;}
 return result;
 }
}
