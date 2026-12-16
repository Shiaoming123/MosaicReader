using System;
using System.Collections.Generic;
static class I18n {
 public static string Language=InitialLanguage();
 static string InitialLanguage(){
  var ui=System.Globalization.CultureInfo.CurrentUICulture;
  switch(ui.TwoLetterISOLanguageName){
   case "zh":return ui.Name=="zh-TW"||ui.Name=="zh-HK"||ui.Name=="zh-MO"||ui.Name.Contains("Hant")?"zh-TW":"zh-CN";
   case "ko":return "ko";
   case "ja":return "ja";
   default:return "en";
  }
 }
 public static readonly string[] Codes={"zh-CN","zh-TW","en","ja","ko"};
 public static readonly string[] Names={"简体中文","繁體中文","English","日本語","한국어"};
 public static string Name{get{return Names[Array.IndexOf(Codes,Language)];}}
 public static string FontName{get{return Language=="ja"?"Yu Gothic UI":Language=="ko"?"Malgun Gothic":Language=="zh-TW"?"Microsoft JhengHei UI":"Microsoft YaHei UI";}}
 static Dictionary<string,string[]> extra=new Dictionary<string,string[]>();
 static void Add(string key,string tw,string ja,string ko){extra[key]=new[]{tw,ja,ko};}
 static I18n(){Init();Add("缺少识别字体","缺少辨識字型","認識用フォントが見つかりません","인식용 글꼴이 없습니다");}

 static readonly Dictionary<string,string> en=new Dictionary<string,string>{
 {"缺少识别字体","Recognition font is missing"},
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
 const string zhHelp="实验性自动适配原尺寸 PNG、浅底深色横排中文，尝试微软雅黑、宋体、黑体，16–24 像素字号和 3–8 像素色块。估计参数会显示在状态栏。压缩、缩放、字体渲染及粗色块都可能导致误读。\n\n点字查看原图位置，左右键移动。点击候选字，或输入单字按回车替换。下划线表示已修改。滚轮缩放，拖动平移，双击恢复。匹配详情保留初始推测和原始候选。\n\nCtrl + O 打开    Ctrl + V 粘贴图片\nCtrl + Z 撤销    Ctrl + C 复制当前全文\n\n图片与识别内容只在内存处理，复制会写入系统剪贴板。仅处理有权查看的内容。界面语言不会改变识别字集，目前以简体中文识别为主。";
 const string enHelp="Experimental automatic fitting for original-size PNG images with dark horizontal Chinese text on a light background. Tests Microsoft YaHei, SimSun and SimHei, 16–24 px text and 3–8 px mosaic blocks. Estimated parameters appear in the status bar. Compression, resizing, font rendering and coarse blocks may cause errors.\n\nClick a character to locate it in the image. Use arrow keys to move. Click a candidate or enter one character and press Enter to replace it. An underline marks edits. Scroll to zoom, drag to pan and double-click to fit. Details retain the initial recovery and pixel candidates.\n\nCtrl + O opens an image. Ctrl + V pastes an image.\nCtrl + Z undoes an edit. Ctrl + C copies current text.\n\nImages and results are processed in memory. Copy writes to the system clipboard. Only process content you are authorized to view. Interface language does not change recognition coverage, which currently focuses on Simplified Chinese.";
 public static string T(string value){
 if(value=="help")return HelpText;
 if(Language=="zh-CN")return value;
 if(Language!="en"){
 string[] found;if(extra.TryGetValue(value,out found))return found[Language=="zh-TW"?0:Language=="ja"?1:2];
 string translated=value;
 foreach(var item in extra)if(item.Key.Length>1)translated=translated.Replace(item.Key,item.Value[Language=="zh-TW"?0:Language=="ja"?1:2]);
 return translated;
 }
 string result;if(en.TryGetValue(value,out result))return result;

 result=value.Replace("缺少识别字体","Recognition font is missing").Replace("部分行未识别","Some lines missing").Replace("微软雅黑","Microsoft YaHei").Replace("宋体","SimSun").Replace("黑体","SimHei")
 .Replace("    ·    已修订","    ·    edited").Replace("    ·    小点表示像素首选不同","    ·    dot = different pixel-first choice")
 .Replace("   ·   误差较大，请核对","   ·   high error, please check").Replace("   ·   结果为推测","   ·   estimated text")
 .Replace(" 行   ·   "," lines   ·   ").Replace(" 字位   ·   "," chars   ·   ");
 if(result.StartsWith("1 lines   ·   "))result="1 line   ·   "+result.Substring("1 lines   ·   ".Length);
 result=result.Replace("   ·   1 lines   ·   ","   ·   1 line   ·   ");
 if(result.StartsWith("第 ")){result=result.Replace("第 ","").Replace(" 行   /   "," / character ").Replace(" 字     ·     点击替换"," · click to replace");result="Line "+result;}
 return result;
 }
 public static string Detail(string value){
 var rows=value.Replace(((char)13).ToString(),"").Split((char)10); for(int i=1;i<rows.Length;i++){
 if(rows[i].StartsWith("像素首选"))rows[i]=T("像素首选")+rows[i].Substring(4);
 else if(rows[i].Length>1&&char.IsDigit(rows[i][0])&&char.IsDigit(rows[i][1]))continue;
 else {if(rows[i].StartsWith("Partial result /"))rows[i]=T("部分行未识别");else rows[i]=T(rows[i]);if(Language=="en")foreach(var a in new[]{new[]{"起点","Origin"},new[]{"偏移","Offset"},new[]{"颜色差","Color difference"},new[]{"原始色块均方根误差","Original-block RMS error"},new[]{"同图重复字形补全了缺失的底部色块。","Missing bottom blocks were filled from a matching glyph in this image."}})rows[i]=rows[i].Replace(a[0],a[1]);}
 }return string.Join(Environment.NewLine,rows);
 }
 public static string HelpText{get{
 if(Language=="zh-CN")return zhHelp;
 if(Language=="en")return enHelp;
 if(Language=="zh-TW")return "實驗性自動適配淺底深色、橫排中文的原尺寸 PNG。會嘗試微軟雅黑、宋體、黑體、16–24 像素字號與 3–8 像素色塊。狀態列顯示估計參數。壓縮、縮放與字體渲染可能造成誤讀。\n\n點選文字定位原圖，左右方向鍵移動。點選候選字，或輸入單字後按 Enter 替換。底線表示手動修改。滾輪縮放，拖曳平移，連按兩下恢復。詳細資料保留初始推測與候選。\n\nCtrl + O 開啟圖片  ·  Ctrl + V 貼上圖片\nCtrl + Z 復原修改  ·  Ctrl + C 複製全文\n\n介面語言不會改變辨識字集。目前以簡體中文辨識為主。圖片與結果僅在記憶體處理。複製會寫入系統剪貼簿。請僅處理有權檢視的內容。";
 if(Language=="ja")return "明るい背景と暗い横書き中国語を含む、元のサイズの PNG 向けの実験的な自動調整です。Microsoft YaHei、SimSun、SimHei、16～24 px の文字、3～8 px のブロックを探索します。推定値はステータス欄に表示されます。圧縮、拡大縮小、フォント描画により誤読することがあります。\n\n文字をクリックすると元画像の位置を表示します。左右キーで移動できます。候補をクリックするか、1 文字を入力して Enter で置換します。下線は手動修正です。ホイールで拡大、ドラッグで移動、ダブルクリックで全体表示します。詳細には最初の推定と候補を残します。\n\nCtrl + O 画像を開く  ·  Ctrl + V 画像を貼り付け\nCtrl + Z 元に戻す  ·  Ctrl + C 全文をコピー\n\n表示言語を変えても認識対象は変わりません。現在は主に簡体字中国語に対応しています。画像と結果はメモリ内で処理します。コピーはシステムのクリップボードを使用します。閲覧する権限のある内容のみ処理してください。";
 return "밝은 배경의 어두운 가로쓰기 중국어가 포함된 원본 크기 PNG를 위한 실험적 자동 맞춤입니다. Microsoft YaHei, SimSun, SimHei, 16–24 px 글자와 3–8 px 블록을 탐색합니다. 추정값은 상태 표시줄에 나옵니다. 압축, 크기 변경, 글꼴 렌더링에 따라 오독할 수 있습니다.\n\n글자를 클릭하면 원본 위치를 표시합니다. 좌우 키로 이동합니다. 후보를 클릭하거나 한 글자를 입력하고 Enter로 바꿉니다. 밑줄은 직접 수정한 글자입니다. 휠로 확대하고, 드래그로 이동하고, 두 번 클릭하면 전체를 표시합니다. 상세 정보에는 초기 추정과 후보가 남습니다.\n\nCtrl + O 이미지 열기  ·  Ctrl + V 이미지 붙여넣기\nCtrl + Z 실행 취소  ·  Ctrl + C 전체 복사\n\n표시 언어를 바꿔도 인식 언어는 바뀌지 않습니다. 현재 주로 중국어 간체를 인식합니다. 이미지와 결과는 메모리에서 처리합니다. 복사는 시스템 클립보드를 사용합니다. 열람 권한이 있는 내용만 처리하세요.";
 }}
 static void Init(){
 en["色块过大，无法可靠区分文字。"]="Blocks are too coarse to distinguish characters reliably.";
 Add("色块过大，无法可靠区分文字。","色塊過大，無法可靠區分文字。","ブロックが粗すぎて文字を区別できません。","블록이 너무 커서 글자를 구분하기 어렵습니다.");
 en["像素首选"]="Pixel-first choice";en["粗网格 · 字符分界不稳定"]="Coarse grid · unstable character boundaries";

 Add("MosaicReader   ·   离线文字识别","MosaicReader   ·   離線文字辨識","MosaicReader   ·   オフライン文字復元","MosaicReader   ·   오프라인 텍스트 복원");
 Add("打开图片","開啟圖片","画像を開く","이미지 열기");
 Add("粘贴图片","貼上圖片","画像を貼付","붙여넣기");
 Add("使用说明","使用說明","使い方","사용 안내");
 Add("清空","清空","クリア","비우기");
 Add("已清空","已清空","クリアしました","비웠습니다");
 Add("复制全文","複製全文","全文コピー","전체 복사");
 Add("撤销","復原","元に戻す","되돌리기");
 Add("还原","重設","リセット","초기화");
 Add("适应","符合視窗","全体表示","전체 보기");
 Add("匹配详情","詳細資料","詳細","상세 정보");
 Add("替换","替換","置換","바꾸기");
 Add("输入替换字","輸入替換字","置換する文字","바꿀 글자");
 Add("正在准备本地字库…","正在準備本機字庫…","ローカル文字を準備中…","로컬 글꼴 준비 중…");
 Add("仅在本机处理   ·   Ctrl + O 打开图片，Ctrl + V 粘贴图片","僅在本機處理   ·   Ctrl + O 開啟，Ctrl + V 貼上","端末内で処理   ·   Ctrl + O 開く、Ctrl + V 貼付","이 기기에서 처리   ·   Ctrl + O 열기, Ctrl + V 붙여넣기");
 Add("离线版","離線版","オフライン","오프라인");
 Add("原图","原圖","元画像","원본");
 Add("识别结果","辨識結果","推定結果","인식 결과");
 Add("正在匹配字形…","正在比對字形…","文字を照合中…","글자 비교 중…");
 Add("暂时无法识别","目前無法辨識","復元できません","인식할 수 없습니다");
 Add("等待导入图片","等待匯入圖片","画像を開いて開始","이미지를 열어 시작하세요");
 Add("识别后，点击文字即可查看候选并校正。","辨識後點選文字，即可檢視候選並修正。","結果の文字をクリックすると候補を確認して修正できます。","인식한 글자를 클릭하면 후보를 확인하고 수정할 수 있습니다.");
 Add("候选字","候選字","候補","후보");
 Add("第 {0} 行   /   第 {1} 字     ·     点击替换","第 {0} 行 / 第 {1} 字 · 點選替換","{0} 行 / {1} 文字目 · クリックで置換","{0}행 / {1}번째 글자 · 클릭하여 바꾸기");
 Add("手动改字","手動改字","文字を修正","직접 수정");
 Add("拖入截图或点击选择","拖入截圖或點選圖片","画像をドロップ、またはクリック","이미지를 놓거나 클릭하세요");
 Add("也可使用 Ctrl + V 粘贴","也可使用 Ctrl + V 貼上","Ctrl + V でも貼り付けできます","Ctrl + V로 붙여넣을 수도 있습니다");
 Add("放弃本次手动修改？","捨棄這次手動修改？","手動の修正を破棄しますか？","직접 수정한 내용을 버릴까요?");
 Add("确认操作","確認操作","確認","확인");
 Add("请在输入框里填入一个字。","請在輸入框填入一個字。","入力欄に 1 文字を入力してください。","입력란에 한 글자를 입력하세요.");
 Add("已复制当前全文，保留识别时的换行。","已複製目前全文並保留換行。","改行を保って現在の全文をコピーしました。","줄바꿈을 유지하여 현재 텍스트를 복사했습니다.");
 Add("剪贴板暂时不可用，请重试。","剪貼簿暫時無法使用，請重試。","クリップボードを使用できません。再試行してください。","클립보드를 사용할 수 없습니다. 다시 시도하세요.");
 Add("初始推测与像素候选","初始推測與像素候選","初期推定と画素候補","초기 추정과 픽셀 후보");
 Add("图片|*.png;*.bmp;*.jpg;*.jpeg|所有文件|*.*","圖片|*.png;*.bmp;*.jpg;*.jpeg|所有檔案|*.*","画像|*.png;*.bmp;*.jpg;*.jpeg|すべてのファイル|*.*","이미지|*.png;*.bmp;*.jpg;*.jpeg|모든 파일|*.*");
 Add("剪贴板中没有图片。","剪貼簿沒有圖片。","クリップボードに画像がありません。","클립보드에 이미지가 없습니다.");
 Add("剪贴板截图","剪貼簿截圖","貼付画像","붙여넣은 이미지");
 Add("剪贴板","剪貼簿","クリップボード","클립보드");
 Add("无法读取剪贴板。","無法讀取剪貼簿。","クリップボードを読み取れません。","클립보드를 읽을 수 없습니다.");
 Add("打开失败，请检查文件格式。","開啟失敗，請檢查檔案格式。","ファイルを開けません。形式を確認してください。","파일을 열 수 없습니다. 형식을 확인하세요.");
 Add("请先将图片裁到 1600 万像素以内。","請先將圖片裁至 1600 萬像素以內。","画像を 1600 万画素以内に切り抜いてください。","이미지를 1,600만 픽셀 이하로 잘라 주세요.");
 Add("正在分析图片…","正在分析圖片…","画像を解析中…","이미지 분석 중…");
 Add("没有找到支持的网格。请使用原尺寸截图，裁掉无关区域后重试。","找不到支援的網格。請使用原尺寸截圖，裁掉無關區域後重試。","対応する格子が見つかりません。元サイズの画像で、不要な領域を切り抜いて再試行してください。","지원되는 격자를 찾지 못했습니다. 원본 크기로 불필요한 영역을 자른 후 다시 시도하세요.");
 Add("检测到约 11–12 像素的粗网格，无法可靠分字。","偵測到約 11–12 像素的粗網格，無法可靠分字。","約 11～12 px の粗い格子です。文字の境界を推定できません。","약 11–12 px의 큰 격자입니다. 글자 경계를 신뢰성 있게 구분할 수 없습니다.");
 Add("分析失败","分析失敗","解析に失敗","분석 실패");
 Add("部分行未识别","部分行未辨識","一部の行を復元できません","일부 줄 인식 실패");
 Add("微软雅黑","微軟雅黑","Microsoft YaHei","Microsoft YaHei");
 Add("宋体","宋體","SimSun","SimSun");
 Add("黑体","黑體","SimHei","SimHei");
 Add(" 行   ·   "," 行   ·   "," 行   ·   ","줄   ·   ");
 Add(" 字位   ·   "," 字位   ·   "," 文字   ·   ","글자   ·   ");
 Add("    ·    已修订","    ·    已修訂","    ·    修正済み","    ·    수정됨");
 Add("    ·    小点表示像素首选不同","    ·    小點表示像素首選不同","    ·    点は画素の第一候補と異なる文字","    ·    점은 픽셀 우선 후보와 다름");
 Add("   ·   误差较大，请核对","   ·   誤差較大，請核對","   ·   誤差が大きいため確認してください","   ·   오차가 큽니다. 확인하세요");
 Add("   ·   结果为推测","   ·   結果為推測","   ·   結果は推定です","   ·   결과는 추정입니다");
 Add("像素首选","像素首選","画素の第一候補","픽셀 우선 후보");
 Add("粗网格 · 字符分界不稳定","粗網格 · 字元邊界不穩定","粗い格子 · 文字境界が不安定","큰 격자 · 글자 경계 불안정");
 Add("起点","起點","開始位置","시작점");
 Add("偏移","偏移","オフセット","오프셋");
 Add("颜色差","色差","色差","색 차이");
 Add("原始色块均方根误差","原始色塊均方根誤差","元のブロックの二乗平均平方根誤差","원본 블록 제곱평균제곱근 오차");
 Add("同图重复字形补全了缺失的底部色块。","已用同圖重複字形補齊缺少的底部色塊。","同じ画像内の同一字形から下端の欠損ブロックを補完しました。","같은 이미지의 동일한 글자로 누락된 하단 블록을 보완했습니다.");
 }
}
